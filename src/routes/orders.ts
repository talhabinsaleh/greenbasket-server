import { Request, Router } from "express";
import { Types } from "mongoose";
import { env, siteUrl } from "../config/env";
import { getStripe } from "../config/stripe";
import { verifyCustomer, verifyJWT } from "../middleware/auth";
import { nextOrderNumber } from "../models/Counter";
import { Order, ORDER_STATUSES } from "../models/Order";
import { Transaction } from "../models/Transaction";
import { priceCart } from "../services/pricing";
import { changeStatus, Delivery, newTranId, placeOrder, snapshotFrom } from "../services/orders";
import { HttpError, cleanText, pageParams, paged, requireObjectId } from "../utils/http";

const router = Router();
router.use(verifyJWT, verifyCustomer);

function readDelivery(body: Record<string, unknown> | undefined): Delivery {
  const d = (body?.delivery ?? {}) as Record<string, unknown>;
  const delivery = { name: cleanText(d.name, 60), phone: cleanText(d.phone, 20), address: cleanText(d.address, 240), note: cleanText(d.note, 200) };
  if (delivery.name.length < 2) throw new HttpError(400, "Please enter the customer name for delivery.");
  if (!/^(\+?88)?01[3-9]\d{8}$/.test(delivery.phone.replace(/[\s-]/g, ""))) throw new HttpError(400, "Please enter a valid Bangladeshi mobile number (01XXXXXXXXX).");
  if (delivery.address.length < 8) throw new HttpError(400, "Please enter the full delivery address.");
  return delivery;
}

// Where Stripe sends the customer back to. It must reach this API directly.
function apiBase(req: Request) {
  return env.serverUrl || `${req.protocol}://${req.get("host")}`;
}

// Places the order. Cash on Delivery creates it straight away; card payments go to Stripe first
// and the order is created in the /api/payments/success callback once the payment is confirmed.
router.post("/checkout", async (req, res) => {
  const delivery = readDelivery(req.body);
  const paymentMethod = req.body?.paymentMethod === "stripe" ? "stripe" : req.body?.paymentMethod === "cod" ? "cod" : null;
  if (!paymentMethod) throw new HttpError(400, "Please choose a payment method.");
  const couponCode = cleanText(req.body?.couponCode, 20) || undefined;

  const priced = await priceCart(req.user!.id, couponCode);
  if (!priced.items.length || !priced.store) throw new HttpError(400, "Your basket is empty.");
  if (!priced.store.isActive) throw new HttpError(409, `${priced.store.name} is not taking orders right now.`);
  const problem = priced.items.find((i) => i.problem);
  if (problem) throw new HttpError(409, `${problem.name}: ${problem.problem}. Please update your basket.`);
  if (couponCode && priced.couponError) throw new HttpError(422, priced.couponError);

  const orderNumber = await nextOrderNumber();
  const tranId = newTranId();
  const snapshot = snapshotFrom(priced, { orderNumber, customerId: req.user!.id, delivery, paymentMethod });
  const base = {
    tranId,
    orderNumber,
    customerId: req.user!.id,
    customerName: req.user!.name,
    customerEmail: req.user!.email,
    storeId: priced.store._id,
    storeName: priced.store.name,
    amount: priced.total,
    currency: env.currency.toUpperCase(),
    method: paymentMethod as "cod" | "stripe",
  };

  if (paymentMethod === "cod") {
    const order = await placeOrder(snapshot, { paid: false, tranId });
    await Transaction.create({ ...base, orderId: order._id, status: "unpaid" });
    res.status(201).json({ orderNumber, tranId, redirect: `/payment/success?tran_id=${tranId}` });
    return;
  }

  const tx = await Transaction.create({ ...base, status: "unpaid", checkout: snapshot });
  const callback = `${apiBase(req)}/api/payments`;
  let session;
  try {
    session = await getStripe().checkout.sessions.create({
      mode: "payment",
      adaptive_pricing: { enabled: false },
      allowed_payment_method_types: ["card"],
      customer_email: req.user!.email,
      client_reference_id: tranId,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: env.currency,
            unit_amount: Math.round(priced.total * 100),
            product_data: {
              name: `GreenBasket order ${orderNumber}`,
              description: `${priced.totalQuantity} item(s) from ${priced.store.name} · incl. ৳${priced.deliveryCharge} delivery, ৳${priced.discount} discount`,
            },
          },
        },
      ],
      metadata: { tranId, orderNumber, customerId: req.user!.id },
      payment_intent_data: { metadata: { tranId, orderNumber } },
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      success_url: `${callback}/success?tran_id=${tranId}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${callback}/cancel?tran_id=${tranId}`,
    });
  } catch (err) {
    await Transaction.updateOne({ _id: tx._id }, { $set: { status: "failed" } });
    console.error("Stripe checkout failed", err);
    throw new HttpError(502, "The payment gateway is not responding. Please try again or choose Cash on Delivery.");
  }
  await Transaction.updateOne({ _id: tx._id }, { $set: { stripeSessionId: session.id } });
  res.status(201).json({ orderNumber, tranId, url: session.url, siteUrl: siteUrl() });
});

// Customer overview: counts by status, recent orders and monthly spend (one aggregation)
router.get("/stats", async (req, res) => {
  const customerId = new Types.ObjectId(req.user!.id);
  const since = new Date();
  since.setMonth(since.getMonth() - 5, 1);
  since.setHours(0, 0, 0, 0);
  const [facets] = await Order.aggregate([
    { $match: { customerId } },
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        spent: [{ $match: { paymentStatus: "paid" } }, { $group: { _id: null, total: { $sum: "$total" }, saved: { $sum: "$discount" } } }],
        recent: [{ $sort: { createdAt: -1 } }, { $limit: 5 }, { $project: { orderNumber: 1, storeName: 1, total: 1, status: 1, paymentStatus: 1, createdAt: 1, itemCount: { $sum: "$items.quantity" }, image: { $first: "$items.image" } } }],
        monthly: [
          { $match: { createdAt: { $gte: since }, status: { $ne: "cancelled" } } },
          { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "Asia/Dhaka" } }, total: { $sum: "$total" }, orders: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
        categories: [
          { $match: { status: { $ne: "cancelled" } } },
          { $unwind: "$items" },
          { $group: { _id: "$items.category", value: { $sum: { $multiply: ["$items.unitPrice", "$items.quantity"] } } } },
          { $sort: { value: -1 } },
        ],
      },
    },
  ]);
  const count = (s: string) => facets.byStatus.find((x: { _id: string }) => x._id === s)?.count ?? 0;
  const total = facets.byStatus.reduce((s: number, x: { count: number }) => s + x.count, 0);
  res.json({
    totalOrders: total,
    pendingOrders: count("pending") + count("confirmed") + count("ready") + count("out_for_delivery"),
    completedOrders: count("delivered"),
    cancelledOrders: count("cancelled"),
    totalSpent: facets.spent[0]?.total ?? 0,
    totalSaved: facets.spent[0]?.saved ?? 0,
    byStatus: ORDER_STATUSES.map((s) => ({ status: s, count: count(s) })),
    recent: facets.recent,
    monthly: facets.monthly,
    categories: facets.categories,
  });
});

router.get("/", async (req, res) => {
  const { page, limit, skip } = pageParams(req.query, 8, 30);
  const filter: Record<string, unknown> = { customerId: req.user!.id };
  if (typeof req.query.status === "string" && (ORDER_STATUSES as readonly string[]).includes(req.query.status)) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  res.json(paged(items, total, page, limit));
});

router.get("/:id", async (req, res) => {
  const id = requireObjectId(req.params.id, "order ID");
  const order = await Order.findOne({ _id: id, customerId: req.user!.id }).lean();
  if (!order) throw new HttpError(404, "Order not found.");
  res.json(order);
});

// Customers can cancel until the store has packed the order
router.patch("/:id/cancel", async (req, res) => {
  const id = requireObjectId(req.params.id, "order ID");
  const order = await Order.findOne({ _id: id, customerId: req.user!.id }).select("status").lean();
  if (!order) throw new HttpError(404, "Order not found.");
  if (!["pending", "confirmed"].includes(order.status)) throw new HttpError(409, "This order is already being delivered and can no longer be cancelled.");
  const updated = await changeStatus(id, "cancelled", "customer", cleanText(req.body?.reason, 200) || "Cancelled by customer");
  res.json(updated);
});

export default router;
