import { InferSchemaType, Schema, model } from "mongoose";

const couponSchema = new Schema(
  {
    code: { type: String, required: [true, "Coupon code is required."], uppercase: true, trim: true, match: [/^[A-Z0-9]{3,16}$/, "Use 3–16 letters or numbers for the code."] },
    description: { type: String, trim: true, maxlength: 120, default: "" },
    type: { type: String, enum: ["percent", "flat"], required: true },
    value: { type: Number, required: true, min: [1, "Value must be at least 1."] },
    minOrder: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: 0, min: 0 }, // 0 = no cap (percent coupons)
    expiresAt: { type: Date, required: [true, "Expiry date is required."] },
    usageLimit: { type: Number, required: true, min: [1, "Usage limit must be at least 1."] },
    usedCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

couponSchema.index({ code: 1 }, { unique: true });
couponSchema.pre("validate", function () {
  if (this.type === "percent" && this.value > 90) this.invalidate("value", "A percent coupon can be at most 90%.");
});

export type CouponDoc = InferSchemaType<typeof couponSchema>;
export const Coupon = model("Coupon", couponSchema);
