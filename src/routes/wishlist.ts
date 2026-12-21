import { Router } from "express";
import { Types } from "mongoose";
import { verifyCustomer, verifyJWT } from "../middleware/auth";
import { Product } from "../models/Product";
import { Wishlist } from "../models/Wishlist";
import { productPipeline, withStore } from "../services/productQuery";
import { activeStoreIds } from "../services/stores";
import { HttpError, requireObjectId } from "../utils/http";

const router = Router();
router.use(verifyJWT, verifyCustomer);

router.get("/", async (req, res) => {
  const saved = await Wishlist.find({ userId: req.user!.id }).sort({ createdAt: -1 }).lean();
  const order = new Map(saved.map((s, i) => [String(s.productId), i]));
  const items = await Product.aggregate([
    ...productPipeline(await activeStoreIds(), {}),
    { $match: { _id: { $in: saved.map((s) => s.productId as Types.ObjectId) } } },
    ...withStore,
  ]);
  items.sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0));
  res.json(items);
});

// Only the IDs, so product cards can show a filled heart
router.get("/ids", async (req, res) => {
  const saved = await Wishlist.find({ userId: req.user!.id }).select("productId").lean();
  res.json(saved.map((s) => String(s.productId)));
});

router.post("/:productId", async (req, res) => {
  const productId = requireObjectId(req.params.productId, "product ID");
  if (!(await Product.exists({ _id: productId }))) throw new HttpError(404, "Product not found.");
  await Wishlist.updateOne({ userId: req.user!.id, productId }, { $setOnInsert: { userId: req.user!.id, productId } }, { upsert: true });
  res.status(201).json({ saved: true });
});

router.delete("/:productId", async (req, res) => {
  const productId = requireObjectId(req.params.productId, "product ID");
  await Wishlist.deleteOne({ userId: req.user!.id, productId });
  res.json({ saved: false });
});

export default router;
