import { InferSchemaType, Schema, Types, model } from "mongoose";

// Every Store Manager runs exactly one store. Products and orders point at it.
const storeSchema = new Schema(
  {
    name: { type: String, required: [true, "Store name is required."], trim: true, maxlength: 60 },
    managerId: { type: Types.ObjectId, ref: "User", required: true },
    area: { type: String, required: [true, "Area is required."], trim: true, maxlength: 60 },
    address: { type: String, trim: true, maxlength: 200, default: "" },
    phone: { type: String, trim: true, maxlength: 20, default: "" },
    description: { type: String, trim: true, maxlength: 400, default: "" },
    logo: { type: String, default: "" },
    tint: { type: String, default: "#DDF3DC" },
    // Follows the manager's account: a deactivated manager's store disappears from the shop
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

storeSchema.index({ managerId: 1 }, { unique: true });
storeSchema.index({ isActive: 1 });

export type StoreDoc = InferSchemaType<typeof storeSchema>;
export const Store = model("Store", storeSchema);
