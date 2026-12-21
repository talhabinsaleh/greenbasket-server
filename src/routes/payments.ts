import { Router } from "express";
import type Stripe from "stripe";
import { siteUrl } from "../config/env";
import { getStripe } from "../config/stripe";
import { verifyCustomer, verifyJWT } from "../middleware/auth";
import { Order } from "../models/Order";
import { Transaction } from "../models/Transaction";
import { CheckoutSnapshot, placeOrder } from "../services/orders";
import { HttpError } from "../utils/http";

const router = Router();

const TRAN = /^TXN[A-Z0-9]{6,24}$/;
const goTo = (path: string, tranId: string, extra = "") => `${siteUrl()}${path}?tran_id=${encodeURIComponent(tranId)}${extra}`;

// ---------------------------------------------------------------------------------------------
// Payment gateway callbacks. Stripe sends the customer here; we check the payment with Stripe
// itself (never trusting the URL), update MongoDB, then send the customer to the website.
// ---------------------------------------------------------------------------------------------
router.get("/success", async (req, res) => {
  const tranId = String(req.query.tran_id ?? "");
  const sessionId = String(req.query.session_id ?? "");
  if (!TRAN.test(tranId) || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    res.redirect(303, `${siteUrl()}/payment/fail?reason=invalid`);
    return;
  }

  const tx = await Transaction.findOne({ tranId });
  if (!tx || tx.stripeSessionId !== sessionId) {
    res.redirect(303, goTo("/payment/fail", tranId, "&reason=unknown"));
    return;
  }
  if (tx.status === "paid") {
    res.redirect(303, goTo("/payment/success", tranId));
    return;
  }

  let session: Stripe.Checkout.Session;
  try {
    session = await getStripe().checkout.sessions.retrieve(sessionId);
  } catch {
    res.redirect(303, goTo("/payment/fail", tranId, "&reason=gateway"));
    return;
  }
  if (session.metadata?.tranId !== tranId || session.payment_status !== "paid") {
    await Transaction.updateOne({ _id: tx._id, status: "unpaid" }, { $set: { status: "failed" } });
    res.redirect(303, goTo("/payment/fail", tranId, "&reason=unpaid"));
    return;
  }

  // Only one request may turn this payment into an order
  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
  const claimed = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: { $in: ["unpaid", "failed", "cancelled"] } },
    { $set: { status: "paid", paidAt: new Date(), paymentIntentId } },
    { new: true },
  );
  if (claimed) {
    try {
      const order = await placeOrder(claimed.checkout as CheckoutSnapshot, { paid: true, tranId });
      await Transaction.updateOne({ _id: tx._id }, { $set: { orderId: order._id } });
    } catch (err) {
      // Paid, but the stock ran out in the meantime: give the money back
      console.error("Order after payment failed", err);
      if (paymentIntentId) await getStripe().refunds.create({ payment_intent: paymentIntentId }).catch(() => null);
      await Transaction.updateOne({ _id: tx._id }, { $set: { status: "refunded" } });
      res.redirect(303, goTo("/payment/fail", tranId, "&reason=stock"));
      return;
    }
  }
  res.redirect(303, goTo("/payment/success", tranId));
});

router.get("/fail", async (req, res) => {
  const tranId = String(req.query.tran_id ?? "");
  if (TRAN.test(tranId)) await Transaction.updateOne({ tranId, status: "unpaid" }, { $set: { status: "failed" } });
  res.redirect(303, goTo("/payment/fail", tranId));
});

router.get("/cancel", async (req, res) => {
  const tranId = String(req.query.tran_id ?? "");
  if (TRAN.test(tranId)) {
    const tx = await Transaction.findOneAndUpdate({ tranId, status: "unpaid" }, { $set: { status: "cancelled" } });
    if (tx?.stripeSessionId) await getStripe().checkout.sessions.expire(tx.stripeSessionId).catch(() => null);
  }
  res.redirect(303, goTo("/payment/cancel", tranId));
});

// The result pages read the outcome here
router.get("/result/:tranId", verifyJWT, verifyCustomer, async (req, res) => {
  const tranId = String(req.params.tranId);
  if (!TRAN.test(tranId)) throw new HttpError(400, "Invalid transaction ID.");
  const tx = await Transaction.findOne({ tranId, customerId: req.user!.id }).select("-checkout").lean();
  if (!tx) throw new HttpError(404, "Payment not found.");
  const order = await Order.findOne({ orderNumber: tx.orderNumber }).lean();
  res.json({ transaction: tx, order });
});

export default router;
