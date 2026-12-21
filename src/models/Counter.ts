import { Schema, model } from "mongoose";

const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });
export const Counter = model("Counter", counterSchema);

// Readable, increasing order numbers such as GB-10042
export async function nextOrderNumber() {
  const doc = await Counter.findOneAndUpdate({ _id: "order" }, { $inc: { seq: 1 } }, { upsert: true, new: true }).lean();
  return `GB-${10000 + (doc?.seq ?? 1)}`;
}
