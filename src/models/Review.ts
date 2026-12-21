import { InferSchemaType, Schema, Types, model } from "mongoose";

const reviewSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", required: true },
    customerId: { type: Types.ObjectId, ref: "User", required: true },
    orderId: { type: Types.ObjectId, ref: "Order", required: true },
    name: { type: String, required: true },
    image: { type: String, default: null },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 600, default: "" },
  },
  { timestamps: true, versionKey: false },
);

reviewSchema.index({ productId: 1, customerId: 1 }, { unique: true });
reviewSchema.index({ productId: 1, createdAt: -1 });

export type ReviewDoc = InferSchemaType<typeof reviewSchema>;
export const Review = model("Review", reviewSchema);
