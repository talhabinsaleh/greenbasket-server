import { InferSchemaType, Schema, Types, model } from "mongoose";

// One basket per customer. A basket holds products from one store, because that store's
// manager prepares and delivers the whole order.
const cartSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    storeId: { type: Types.ObjectId, ref: "Store", default: null },
    items: [
      {
        _id: false,
        productId: { type: Types.ObjectId, ref: "Product", required: true },
        quantity: { type: Number, required: true, min: 1, max: 50 },
      },
    ],
  },
  { timestamps: true, versionKey: false },
);

cartSchema.index({ userId: 1 }, { unique: true });

export type CartDoc = InferSchemaType<typeof cartSchema>;
export const Cart = model("Cart", cartSchema);
