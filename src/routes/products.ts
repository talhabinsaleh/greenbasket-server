import { Router } from "express";
import { Types } from "mongoose";
import { Product } from "../models/Product";
import { Review } from "../models/Review";
import { Store } from "../models/Store";
import { productPipeline, readFilters, withStore } from "../services/productQuery";
import { activeStoreIds } from "../services/stores";
import { CATEGORIES } from "../utils/catalog";
import { HttpError, pageParams, paged, requireObjectId } from "../utils/http";

const router = Router();

// Shop page: search, filters, sorting and pagination in one aggregation
router.get("/", async (req, res) => {
  const filters = readFilters(req.query);
  const { page, limit, skip } = pageParams(req.query, 12, 48);
  const [result] = await Product.aggregate([
    ...productPipeline(await activeStoreIds(), filters),
    { $facet: { items: [{ $skip: skip }, { $limit: limit }, ...withStore], total: [{ $count: "n" }] } },
  ]);
  res.json(paged(result.items, result.total[0]?.n ?? 0, page, limit));
});

// Home page: products customers like most (best sellers, then best rated)
router.get("/featured", async (_req, res) => {
  const items = await Product.aggregate([
    ...productPipeline(await activeStoreIds(), { sort: "popular", inStock: true }),
    { $limit: 8 },
    ...withStore,
  ]);
  res.json(items);
});

// Home page: products with an active discount, biggest saving first
router.get("/offers", async (_req, res) => {
  const items = await Product.aggregate([
    ...productPipeline(await activeStoreIds(), { sort: "discount", onSale: true, inStock: true }),
    { $limit: 6 },
    ...withStore,
  ]);
  res.json(items);
});

// Category ("aisle") counts and price range, for the home page and the shop filters
router.get("/meta", async (_req, res) => {
  const storeIds = await activeStoreIds();
  const [facets] = await Product.aggregate([
    { $match: { storeId: { $in: storeIds } } },
    {
      $facet: {
        categories: [{ $group: { _id: "$category", count: { $sum: 1 }, image: { $first: "$image" } } }],
        price: [{ $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" } } }],
        totals: [{ $group: { _id: null, products: { $sum: 1 }, onSale: { $sum: { $cond: [{ $gt: ["$discountPrice", 0] }, 1, 0] } } } }],
      },
    },
  ]);
  const counts = new Map<string, { count: number; image: string }>(facets.categories.map((c: { _id: string; count: number; image: string }) => [c._id, c]));
  res.json({
    categories: CATEGORIES.map((c) => ({ ...c, count: counts.get(c.key)?.count ?? 0, image: counts.get(c.key)?.image ?? null })),
    price: { min: Math.floor(facets.price[0]?.min ?? 0), max: Math.ceil(facets.price[0]?.max ?? 0) },
    products: facets.totals[0]?.products ?? 0,
    onSale: facets.totals[0]?.onSale ?? 0,
    stores: storeIds.length,
  });
});

// Quick suggestions for the search box
router.get("/suggest", async (req, res) => {
  const q = String(req.query.q ?? "").trim().slice(0, 40);
  if (q.length < 2) return res.json([]);
  const items = await Product.aggregate([
    ...productPipeline(await activeStoreIds(), { search: q, sort: "popular" }),
    { $limit: 6 },
    { $project: { name: 1, image: 1, unit: 1, category: 1, effectivePrice: 1 } },
  ]);
  res.json(items);
});

router.get("/:id", async (req, res) => {
  const id = requireObjectId(req.params.id, "product ID");
  const [product] = await Product.aggregate([
    ...productPipeline(await activeStoreIds(), {}),
    { $match: { _id: new Types.ObjectId(id) } },
    { $lookup: { from: "stores", localField: "storeId", foreignField: "_id", as: "store", pipeline: [{ $project: { managerId: 0, isActive: 0 } }] } },
    { $unwind: "$store" },
    { $project: { managerId: 0 } },
  ]);
  if (!product) throw new HttpError(404, "This product is not available any more.");

  const [related, reviews] = await Promise.all([
    Product.aggregate([
      ...productPipeline(await activeStoreIds(), { categories: [product.category], sort: "popular" }),
      { $match: { _id: { $ne: product._id } } },
      { $limit: 4 },
      ...withStore,
    ]),
    Review.find({ productId: id }).sort({ createdAt: -1 }).limit(20).select("name image rating comment createdAt").lean(),
  ]);
  const storeProducts = await Product.countDocuments({ storeId: product.storeId });
  res.json({ product: { ...product, store: { ...product.store, productCount: storeProducts } }, related, reviews });
});

export default router;

// Partner stores with how many products each has
export const storesRouter = Router();
storesRouter.get("/", async (_req, res) => {
  const stores = await Store.aggregate([
    { $match: { isActive: true } },
    { $lookup: { from: "products", localField: "_id", foreignField: "storeId", as: "p", pipeline: [{ $project: { _id: 1 } }] } },
    { $addFields: { productCount: { $size: "$p" } } },
    { $project: { p: 0, managerId: 0 } },
    { $sort: { productCount: -1, createdAt: 1 } },
  ]);
  res.json(stores);
});
