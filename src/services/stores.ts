import { Types } from "mongoose";
import { Store } from "../models/Store";
import { HttpError } from "../utils/http";

// Products are only shown while their store (and so its manager) is active
export async function activeStoreIds() {
  const stores = await Store.find({ isActive: true }).select("_id").lean();
  return stores.map((s) => s._id as Types.ObjectId);
}

// The store a manager runs. Managers only ever touch data that belongs to it.
export async function storeOfManager(managerId: string, { required = true } = {}) {
  const store = await Store.findOne({ managerId }).lean();
  if (!store && required) throw new HttpError(409, "Set up your store first (Dashboard → My Store).");
  return store;
}
