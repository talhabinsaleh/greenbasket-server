import type { PipelineStage, Types } from "mongoose";
import { CATEGORY_KEYS } from "../utils/catalog";
import { escapeRegex } from "../utils/http";

const SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  "price-asc": { effectivePrice: 1, _id: 1 },
  "price-desc": { effectivePrice: -1, _id: -1 },
  discount: { discountPercent: -1, createdAt: -1 },
  rating: { ratingAvg: -1, ratingCount: -1, _id: 1 },
  popular: { soldCount: -1, ratingCount: -1, _id: 1 },
  name: { name: 1, _id: 1 },
};

export interface ProductFilters {
  search?: string;
  categories?: string[];
  storeId?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  onSale?: boolean;
  minRating?: number;
  sort?: string;
}

export function readFilters(query: Record<string, unknown>): ProductFilters {
  const num = (v: unknown) => (v === undefined || v === "" ? undefined : Number.isFinite(Number(v)) ? Number(v) : undefined);
  const categories = String(query.category ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter((c) => CATEGORY_KEYS.includes(c));
  return {
    search: typeof query.search === "string" ? query.search.trim().slice(0, 60) : undefined,
    categories,
    storeId: typeof query.store === "string" && /^[a-f\d]{24}$/i.test(query.store) ? query.store : undefined,
    minPrice: num(query.minPrice),
    maxPrice: num(query.maxPrice),
    inStock: query.inStock === "1" || query.inStock === "true",
    onSale: query.onSale === "1" || query.onSale === "true",
    minRating: num(query.minRating),
    sort: typeof query.sort === "string" && SORTS[query.sort] ? query.sort : "newest",
  };
}

// The shared product search used by the shop page, home sections and the AI assistant.
// Effective price (after discount) and discount % are computed so they can be filtered and sorted.
export function productPipeline(storeIds: Types.ObjectId[], f: ProductFilters): PipelineStage[] {
  const match: Record<string, unknown> = { storeId: { $in: storeIds } };
  if (f.storeId) match.storeId = { $in: storeIds.filter((id) => String(id) === f.storeId) };
  if (f.categories?.length) match.category = { $in: f.categories };
  if (f.inStock) match.stock = { $gt: 0 };
  if (f.onSale) match.discountPrice = { $gt: 0 };
  if (f.minRating) match.ratingAvg = { $gte: f.minRating };
  if (f.search) {
    const words = f.search.split(/\s+/).filter(Boolean).slice(0, 5).map(escapeRegex);
    // Every word must appear in the name, category or description
    match.$and = words.map((w) => ({ $or: [{ name: { $regex: w, $options: "i" } }, { category: { $regex: w, $options: "i" } }, { description: { $regex: w, $options: "i" } }] }));
  }

  const priceMatch: Record<string, number> = {};
  if (f.minPrice !== undefined) priceMatch.$gte = f.minPrice;
  if (f.maxPrice !== undefined) priceMatch.$lte = f.maxPrice;

  return [
    { $match: match },
    {
      $addFields: {
        effectivePrice: { $cond: [{ $and: [{ $gt: ["$discountPrice", 0] }, { $lt: ["$discountPrice", "$price"] }] }, "$discountPrice", "$price"] },
      },
    },
    {
      $addFields: {
        discountPercent: { $round: [{ $multiply: [{ $divide: [{ $subtract: ["$price", "$effectivePrice"] }, "$price"] }, 100] }, 0] },
      },
    },
    ...(Object.keys(priceMatch).length ? [{ $match: { effectivePrice: priceMatch } } as PipelineStage] : []),
    { $sort: SORTS[f.sort ?? "newest"] },
  ];
}

// Adds the store's public details to each product
export const withStore: PipelineStage.FacetPipelineStage[] = [
  { $lookup: { from: "stores", localField: "storeId", foreignField: "_id", as: "store", pipeline: [{ $project: { name: 1, area: 1, logo: 1, tint: 1 } }] } },
  { $unwind: "$store" },
  { $project: { managerId: 0 } },
];
