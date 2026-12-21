import { Router } from "express";
import { Types } from "mongoose";
import { verifyJWT, verifyManager } from "../middleware/auth";
import { Order, ORDER_STATUSES, OrderStatus } from "../models/Order";
import { Product } from "../models/Product";
import { Store } from "../models/Store";
import { Wishlist } from "../models/Wishlist";
import { Cart } from "../models/Cart";
import { allowedNext, changeStatus } from "../services/orders";
import { storeOfManager } from "../services/stores";
import { CATEGORY_KEYS, LOW_STOCK } from "../utils/catalog";
import { HttpError, cleanText, escapeRegex, pageParams, paged, requireObjectId } from "../utils/http";

// Everything here is limited to the signed-in manager's own store
const router = Router();
router.use(verifyJWT, verifyManager);

const TINTS = ["#DDF3DC", "#FFE3D3", "#DCEBFA", "#F7E7C6", "#E8E0FA", "#FFF2B8"];

function readStore(body: Record<string, unknown>) {
  const logo = cleanText(body.logo, 500);
  if (logo && !/^https?:\/\/\S+$/i.test(logo)) throw new HttpError(400, "Logo must be an image URL.");
  return {
    name: cleanText(body.name, 60),
    area: cleanText(body.area, 60),
    address: cleanText(body.address, 200),
    phone: cleanText(body.phone, 20),
    description: cleanText(body.description, 400),
    logo,
  };
}

// ----- My store ------------------------------------------------------------------------------
router.get("/store", async (req, res) => {
  res.json(await storeOfManager(req.user!.id, { required: false }));
});

router.post("/store", async (req, res) => {
  if (await Store.exists({ managerId: req.user!.id })) throw new HttpError(409, "You already have a store.");
  const data = readStore(req.body ?? {});
  const count = await Store.countDocuments();
  const store = await Store.create({ ...data, managerId: req.user!.id, tint: TINTS[count % TINTS.length] });
  res.status(201).json(store);
});

router.patch("/store", async (req, res) => {
  const store = await Store.findOneAndUpdate({ managerId: req.user!.id }, { $set: readStore(req.body ?? {}) }, { new: true, runValidators: true }).lean();
  if (!store) throw new HttpError(404, "Set up your store first.");
  await Order.updateMany({ storeId: store._id, status: { $nin: ["delivered", "cancelled"] } }, { $set: { storeName: store.name } });
  res.json(store);
});

// ----- Products ------------------------------------------------------------------------------
function readProduct(body: Record<string, unknown>) {
  const image = cleanText(body.image, 500);
  // Uploaded images are full URLs; the catalogue's own photos live under /shelf on the website
  if (!/^https?:\/\/\S+$/i.test(image) && !/^\/shelf\/[\w-]+\.webp$/.test(image)) throw new HttpError(400, "Please upload a product image.");
  const category = String(body.category ?? "");
  if (!CATEGORY_KEYS.includes(category)) throw new HttpError(400, "Please choose a grocery category.");
  const price = Number(body.price);
  const discountPrice = body.discountPrice === "" || body.discountPrice == null ? 0 : Number(body.discountPrice);
  const stock = Number(body.stock);
  if (!Number.isFinite(price) || price < 1) throw new HttpError(400, "Price must be at least ৳1.");
  if (!Number.isFinite(discountPrice) || discountPrice < 0) throw new HttpError(400, "Discounted price is not valid.");
  if (discountPrice && discountPrice >= price) throw new HttpError(400, "Discounted price must be lower than the regular price.");
  if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, "Stock must be a whole number (0 or more).");
  const name = cleanText(body.name, 80);
  const description = cleanText(body.description, 1200);
  const unit = cleanText(body.unit, 30);
  if (name.length < 2) throw new HttpError(400, "Please enter the product name.");
  if (description.length < 10) throw new HttpError(400, "Please write a short description (at least 10 characters).");
  if (!unit) throw new HttpError(400, "Please set the unit, e.g. 1 kg or 12 pcs.");
  return { name, description, category, unit, price, discountPrice, stock, image };
}

router.get("/products", async (req, res) => {
  const store = await storeOfManager(req.user!.id);
  const { page, limit, skip } = pageParams(req.query, 10, 50);
  const filter: Record<string, unknown> = { storeId: store!._id };
  const q = cleanText(req.query.search, 60);
  if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };
  if (typeof req.query.category === "string" && CATEGORY_KEYS.includes(req.query.category)) filter.category = req.query.category;
  if (req.query.stock === "out") filter.stock = 0;
  if (req.query.stock === "low") filter.stock = { $gt: 0, $lte: LOW_STOCK };
  if (req.query.stock === "available") filter.stock = { $gt: 0 };
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json(paged(items, total, page, limit));
});

router.get("/products/:id", async (req, res) => {
  const store = await storeOfManager(req.user!.id);
  const product = await Product.findOne({ _id: requireObjectId(req.params.id, "product ID"), storeId: store!._id }).lean();
  if (!product) throw new HttpError(404, "Product not found in your store.");
  res.json(product);
});

router.post("/products", async (req, res) => {
  const store = await storeOfManager(req.user!.id);
  const product = await Product.create({ ...readProduct(req.body ?? {}), storeId: store!._id, managerId: req.user!.id });
  res.status(201).json(product);
});

router.patch("/products/:id", async (req, res) => {
  const store = await storeOfManager(req.user!.id);
  const id = requireObjectId(req.params.id, "product ID");
  const product = await Product.findOne({ _id: id, storeId: store!._id });
  if (!product) throw new HttpError(404, "Product not found in your store.");
  product.set(readProduct(req.body ?? {}));
  await product.save();
  res.json(product);
});

router.delete("/products/:id", async (req, res) => {
  const store = await storeOfManager(req.user!.id);
  const id = requireObjectId(req.params.id, "product ID");
  const result = await Product.deleteOne({ _id: id, storeId: store!._id });
  if (!result.deletedCount) throw new HttpError(404, "Product not found in your store.");
  // Take it out of baskets and wishlists too
  await Promise.all([Cart.updateMany({}, { $pull: { items: { productId: new Types.ObjectId(id) } } }), Wishlist.deleteMany({ productId: id })]);
  res.json({ ok: true });
});

// ----- Orders --------------------------------------------------------------------------------
router.get("/orders", async (req, res) => {
  const store = await storeOfManager(req.user!.id);
  const { page, limit, skip } = pageParams(req.query, 10, 50);
  const filter: Record<string, unknown> = { storeId: store!._id };
  if (typeof req.query.status === "string" && (ORDER_STATUSES as readonly string[]).includes(req.query.status)) filter.status = req.query.status;
  const q = cleanText(req.query.search, 40);
  if (q) filter.$or = [{ orderNumber: { $regex: escapeRegex(q), $options: "i" } }, { "delivery.name": { $regex: escapeRegex(q), $options: "i" } }];
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("customerId", "name email image").lean(),
    Order.countDocuments(filter),
  ]);
  res.json(paged(items.map((o) => ({ ...o, next: allowedNext(o.status as OrderStatus) })), total, page, limit));
});

router.patch("/orders/:id/status", async (req, res) => {
  const store = await storeOfManager(req.user!.id);
  const id = requireObjectId(req.params.id, "order ID");
  const status = String(req.body?.status ?? "") as OrderStatus;
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) throw new HttpError(400, "Unknown order status.");
  if (!(await Order.exists({ _id: id, storeId: store!._id }))) throw new HttpError(404, "Order not found in your store.");
  const order = await changeStatus(id, status, "manager", status === "cancelled" ? cleanText(req.body?.reason, 200) || "Cancelled by the store" : "");
  res.json({ ...order, next: allowedNext(order!.status as OrderStatus) });
});

// ----- Overview (MongoDB aggregation) --------------------------------------------------------
router.get("/stats", async (req, res) => {
  const store = await storeOfManager(req.user!.id, { required: false });
  if (!store) {
    res.json({ store: null });
    return;
  }
  const since = new Date(Date.now() - 13 * 86400000);
  since.setHours(0, 0, 0, 0);
  const [[products], [orders]] = await Promise.all([
    Product.aggregate([
      { $match: { storeId: store._id } },
      {
        $facet: {
          counts: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                available: { $sum: { $cond: [{ $gt: ["$stock", 0] }, 1, 0] } },
                low: { $sum: { $cond: [{ $and: [{ $gt: ["$stock", 0] }, { $lte: ["$stock", LOW_STOCK] }] }, 1, 0] } },
                out: { $sum: { $cond: [{ $lte: ["$stock", 0] }, 1, 0] } },
              },
            },
          ],
          lowList: [{ $match: { stock: { $lte: LOW_STOCK } } }, { $sort: { stock: 1 } }, { $limit: 5 }, { $project: { name: 1, image: 1, stock: 1, unit: 1 } }],
          byCategory: [{ $group: { _id: "$category", count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        },
      },
    ]),
    Order.aggregate([
      { $match: { storeId: store._id } },
      {
        $facet: {
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          sales: [{ $match: { paymentStatus: "paid" } }, { $group: { _id: null, total: { $sum: "$total" } } }],
          daily: [
            { $match: { createdAt: { $gte: since }, status: { $ne: "cancelled" } } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Dhaka" } }, sales: { $sum: "$total" }, orders: { $sum: 1 } } },
            { $sort: { _id: 1 } },
          ],
          top: [
            { $match: { status: { $ne: "cancelled" } } },
            { $unwind: "$items" },
            { $group: { _id: "$items.productId", name: { $first: "$items.name" }, image: { $first: "$items.image" }, qty: { $sum: "$items.quantity" }, revenue: { $sum: { $multiply: ["$items.unitPrice", "$items.quantity"] } } } },
            { $sort: { qty: -1 } },
            { $limit: 5 },
          ],
          recent: [{ $sort: { createdAt: -1 } }, { $limit: 5 }, { $project: { orderNumber: 1, total: 1, status: 1, paymentStatus: 1, createdAt: 1, "delivery.name": 1 } }],
        },
      },
    ]),
  ]);
  const c = products.counts[0] ?? { total: 0, available: 0, low: 0, out: 0 };
  const count = (s: string) => orders.byStatus.find((x: { _id: string }) => x._id === s)?.count ?? 0;
  res.json({
    store,
    totalProducts: c.total,
    availableProducts: c.available,
    lowStockProducts: c.low,
    outOfStockProducts: c.out,
    totalOrders: orders.byStatus.reduce((s: number, x: { count: number }) => s + x.count, 0),
    pendingOrders: count("pending"),
    completedOrders: count("delivered"),
    totalSales: orders.sales[0]?.total ?? 0,
    byStatus: ORDER_STATUSES.map((s) => ({ status: s, count: count(s) })),
    daily: orders.daily,
    top: orders.top,
    recent: orders.recent,
    lowList: products.lowList,
    byCategory: products.byCategory,
  });
});

export default router;
