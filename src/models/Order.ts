import { InferSchemaType, Schema, Types, model } from "mongoose";

export const ORDER_STATUSES = ["pending", "confirmed", "ready", "out_for_delivery", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true },
    customerId: { type: Types.ObjectId, ref: "User", required: true },
    storeId: { type: Types.ObjectId, ref: "Store", required: true },
    managerId: { type: Types.ObjectId, ref: "User", required: true },
    storeName: { type: String, required: true },
    items: [
      {
        _id: false,
        productId: { type: Types.ObjectId, ref: "Product", required: true },
        name: String,
        image: String,
        unit: String,
        category: String,
        price: Number, // regular price
        unitPrice: Number, // price paid per unit
        quantity: Number,
      },
    ],
    subtotal: { type: Number, required: true }, // at regular prices
    productDiscount: { type: Number, default: 0 },
    couponCode: { type: String, default: null },
    couponDiscount: { type: Number, default: 0 },
    discount: { type: Number, default: 0 }, // productDiscount + couponDiscount
    deliveryCharge: { type: Number, default: 0 },
    total: { type: Number, required: true },
    delivery: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      note: { type: String, default: "" },
    },
    paymentMethod: { type: String, enum: ["cod", "stripe"], required: true },
    paymentStatus: { type: String, enum: ["paid", "unpaid", "refunded"], default: "unpaid" },
    status: { type: String, enum: ORDER_STATUSES, default: "pending" },
    statusHistory: [{ _id: false, status: String, at: { type: Date, default: Date.now }, by: String }],
    transactionId: { type: String, default: null },
    cancelReason: { type: String, default: "" },
    reviewed: [{ type: Types.ObjectId, ref: "Product" }],
  },
  { timestamps: true, versionKey: false },
);

orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ storeId: 1, createdAt: -1 });
orderSchema.index({ status: 1 });

export type OrderDoc = InferSchemaType<typeof orderSchema>;
export const Order = model("Order", orderSchema);
