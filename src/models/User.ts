import { InferSchemaType, Schema, model } from "mongoose";

export type Role = "admin" | "manager" | "customer";

// Better Auth (in the Next.js app) creates and signs people in to this collection.
// The API reads it to check roles and adds the profile fields below.
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String, default: null },
    role: { type: String, enum: ["admin", "manager", "customer"], default: "customer" },
    isActive: { type: Boolean, default: true },
    phone: { type: String, default: "" },
    address: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: "users", versionKey: false },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, createdAt: -1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model("User", userSchema);
