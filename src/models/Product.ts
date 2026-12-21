import { InferSchemaType, Schema, Types, model } from "mongoose";
import { CATEGORY_KEYS } from "../utils/catalog";

const productSchema = new Schema(
  {
    name: { type: String, required: [true, "Product name is required."], trim: true, maxlength: 80 },
    description: { type: String, required: [true, "Description is required."], trim: true, maxlength: 1200 },
    category: { type: String, required: true, enum: { values: CATEGORY_KEYS, message: "Please choose a valid category." } },
    unit: { type: String, required: [true, "Unit is required."], trim: true, maxlength: 30 },
    price: { type: Number, required: true, min: [1, "Price must be at least ৳1."] },
    // 0 means the product is not on offer
    discountPrice: { type: Number, default: 0, min: 0 },
    stock: { type: Number, required: true, min: [0, "Stock cannot be negative."], default: 0 },
    image: { type: String, required: [true, "Product image is required."] },
    storeId: { type: Types.ObjectId, ref: "Store", required: true },
    managerId: { type: Types.ObjectId, ref: "User", required: true },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

productSchema.index({ name: "text", description: "text", category: "text" });
productSchema.index({ storeId: 1, createdAt: -1 });
productSchema.index({ category: 1, price: 1 });

productSchema.pre("validate", function () {
  if (this.discountPrice && this.discountPrice >= this.price) {
    this.invalidate("discountPrice", "Discounted price must be lower than the regular price.");
  }
});

export type ProductDoc = InferSchemaType<typeof productSchema>;
export const Product = model("Product", productSchema);

// Price the customer actually pays for one unit
export function sellingPrice(p: { price: number; discountPrice?: number | null }) {
  return p.discountPrice && p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price;
}
