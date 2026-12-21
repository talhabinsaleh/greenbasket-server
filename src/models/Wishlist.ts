import { Schema, Types, model } from "mongoose";

const wishlistSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    productId: { type: Types.ObjectId, ref: "Product", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

wishlistSchema.index({ userId: 1, productId: 1 }, { unique: true });
export const Wishlist = model("Wishlist", wishlistSchema);
