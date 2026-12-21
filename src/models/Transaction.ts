import { InferSchemaType, Schema, Types, model } from "mongoose";

// One row per payment attempt. For Stripe it is created before the customer is sent to Stripe
// and holds the checkout snapshot; the order is only created once the payment succeeds.
const transactionSchema = new Schema(
  {
    tranId: { type: String, required: true },
    orderNumber: { type: String, required: true },
    orderId: { type: Types.ObjectId, ref: "Order", default: null },
    customerId: { type: Types.ObjectId, ref: "User", required: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    storeId: { type: Types.ObjectId, ref: "Store", required: true },
    storeName: { type: String, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "BDT" },
    method: { type: String, enum: ["stripe", "cod"], required: true },
    status: { type: String, enum: ["paid", "unpaid", "failed", "cancelled", "refunded"], default: "unpaid" },
    stripeSessionId: { type: String, default: null },
    paymentIntentId: { type: String, default: null },
    paidAt: { type: Date, default: null },
    // Everything needed to create the order after Stripe confirms the payment
    checkout: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true, versionKey: false },
);

transactionSchema.index({ tranId: 1 }, { unique: true });
transactionSchema.index({ status: 1, createdAt: -1 });
transactionSchema.index({ customerId: 1, createdAt: -1 });

export type TransactionDoc = InferSchemaType<typeof transactionSchema>;
export const Transaction = model("Transaction", transactionSchema);
