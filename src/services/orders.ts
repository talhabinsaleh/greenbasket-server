import crypto from "node:crypto";
import { Cart } from "../models/Cart";
import { Coupon } from "../models/Coupon";
import { Order, OrderStatus } from "../models/Order";
import { Transaction } from "../models/Transaction";
import { getStripe } from "../config/stripe";
import { PricedCart, returnStock, takeStock } from "./pricing";
import { HttpError } from "../utils/http";

export interface Delivery {
  name: string;
  phone: string;
  address: string;
  note: string;
}

// Everything needed to create an order, saved on the transaction while the customer pays
export interface CheckoutSnapshot {
  orderNumber: string;
  customerId: string;
  store: { _id: string; name: string; managerId: string };
  items: { productId: string; name: string; image: string; unit: string; category: string; price: number; unitPrice: number; quantity: number }[];
  subtotal: number;
  productDiscount: number;
  couponCode: string | null;
  couponDiscount: number;
  discount: number;
  deliveryCharge: number;
  total: number;
  delivery: Delivery;
  paymentMethod: "cod" | "stripe";
}

export function newTranId() {
  return `TXN${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function snapshotFrom(priced: PricedCart, extra: { orderNumber: string; customerId: string; delivery: Delivery; paymentMethod: "cod" | "stripe" }): CheckoutSnapshot {
  if (!priced.store) throw new HttpError(400, "Your basket is empty.");
  return {
    ...extra,
    store: { _id: priced.store._id, name: priced.store.name, managerId: priced.store.managerId },
    items: priced.items.map(({ productId, name, image, unit, category, price, unitPrice, quantity }) => ({ productId, name, image, unit, category, price, unitPrice, quantity })),
    subtotal: priced.subtotal,
    productDiscount: priced.productDiscount,
    couponCode: priced.couponCode,
    couponDiscount: priced.couponDiscount,
    discount: priced.discount,
    deliveryCharge: priced.deliveryCharge,
    total: priced.total,
  };
}

// Creates the order the store manager receives, takes the stock, uses the coupon and empties the basket
export async function placeOrder(s: CheckoutSnapshot, payment: { paid: boolean; tranId: string }) {
  const existing = await Order.findOne({ orderNumber: s.orderNumber }).lean();
  if (existing) return existing;

  if (!(await takeStock(s.items))) {
    throw new HttpError(409, "Some items sold out while you were checking out. Please review your basket.");
  }
  const order = await Order.create({
    orderNumber: s.orderNumber,
    customerId: s.customerId,
    storeId: s.store._id,
    managerId: s.store.managerId,
    storeName: s.store.name,
    items: s.items,
    subtotal: s.subtotal,
    productDiscount: s.productDiscount,
    couponCode: s.couponCode,
    couponDiscount: s.couponDiscount,
    discount: s.discount,
    deliveryCharge: s.deliveryCharge,
    total: s.total,
    delivery: s.delivery,
    paymentMethod: s.paymentMethod,
    paymentStatus: payment.paid ? "paid" : "unpaid",
    status: "pending",
    statusHistory: [{ status: "pending", at: new Date(), by: "customer" }],
    transactionId: payment.tranId,
  });
  if (s.couponCode) await Coupon.updateOne({ code: s.couponCode }, { $inc: { usedCount: 1 } });
  await Cart.updateOne({ userId: s.customerId }, { $set: { items: [], storeId: null } });
  return order.toObject();
}

// Who may move an order to which status
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["ready", "cancelled"],
  ready: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function allowedNext(status: OrderStatus) {
  return NEXT[status];
}

// Changes an order's status. Cancelling returns the stock and refunds a card payment;
// delivering a cash-on-delivery order records the cash as paid.
export async function changeStatus(orderId: string, to: OrderStatus, by: "customer" | "manager", reason = "") {
  const order = await Order.findById(orderId);
  if (!order) throw new HttpError(404, "Order not found.");
  const from = order.status as OrderStatus;
  if (!NEXT[from].includes(to)) {
    throw new HttpError(409, `An order that is ${from.replace(/_/g, " ")} cannot be moved to ${to.replace(/_/g, " ")}.`);
  }

  // Claim the change first, so two clicks can't both refund or both return stock
  const claimed = await Order.updateOne(
    { _id: order._id, status: from },
    { $set: { status: to, ...(to === "cancelled" ? { cancelReason: reason } : {}) }, $push: { statusHistory: { status: to, at: new Date(), by } } },
  );
  if (!claimed.modifiedCount) throw new HttpError(409, "This order was just updated. Please refresh.");

  if (to === "cancelled") {
    await returnStock(order.items.map((i) => ({ productId: i.productId, quantity: i.quantity ?? 0 })));
    if (order.paymentStatus === "paid" && order.paymentMethod === "stripe") {
      const tx = await Transaction.findOne({ tranId: order.transactionId });
      if (tx?.paymentIntentId) {
        try {
          await getStripe().refunds.create({ payment_intent: tx.paymentIntentId, metadata: { orderNumber: order.orderNumber } });
        } catch (err) {
          console.error("Stripe refund failed", err);
        }
      }
      await Transaction.updateOne({ tranId: order.transactionId }, { $set: { status: "refunded" } });
      await Order.updateOne({ _id: order._id }, { $set: { paymentStatus: "refunded" } });
    } else {
      await Transaction.updateOne({ tranId: order.transactionId, status: "unpaid" }, { $set: { status: "cancelled" } });
    }
  }

  if (to === "delivered" && order.paymentMethod === "cod" && order.paymentStatus === "unpaid") {
    const now = new Date();
    await Order.updateOne({ _id: order._id }, { $set: { paymentStatus: "paid" } });
    await Transaction.updateOne({ tranId: order.transactionId }, { $set: { status: "paid", paidAt: now } });
  }

  return Order.findById(order._id).lean();
}
