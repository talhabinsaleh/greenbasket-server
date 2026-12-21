import { Router } from "express";
import mongoose from "mongoose";
import { verifyAdmin, verifyJWT } from "../middleware/auth";
import { Order, ORDER_STATUSES } from "../models/Order";
import { Product } from "../models/Product";
import { Store } from "../models/Store";
import { Transaction } from "../models/Transaction";
import { User } from "../models/User";
import { HttpError, cleanText, escapeRegex, pageParams, paged, requireObjectId } from "../utils/http";

const router = Router();
router.use(verifyJWT, verifyAdmin);

// ----- Overview: every number comes from a MongoDB aggregation -------------------------------
router.get("/stats", async (_req, res) => {
  const since = new Date(Date.now() - 13 * 86400000);
  since.setHours(0, 0, 0, 0);
  const [[users], [orders], [payments], totalStores, totalProducts] = await Promise.all([
    User.aggregate([{ $facet: { byRole: [{ $group: { _id: "$role", count: { $sum: 1 } } }], recent: [{ $sort: { createdAt: -1 } }, { $limit: 5 }, { $project: { name: 1, email: 1, image: 1, role: 1, createdAt: 1 } }] } }]),
    Order.aggregate([
      {
        $facet: {
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          byStore: [
            { $match: { paymentStatus: "paid" } },
            { $group: { _id: "$storeId", name: { $first: "$storeName" }, revenue: { $sum: "$total" }, orders: { $sum: 1 } } },
            { $sort: { revenue: -1 } },
            { $limit: 6 },
          ],
          byCategory: [
            { $match: { status: { $ne: "cancelled" } } },
            { $unwind: "$items" },
            { $group: { _id: "$items.category", value: { $sum: { $multiply: ["$items.unitPrice", "$items.quantity"] } } } },
            { $sort: { value: -1 } },
          ],
          recent: [{ $sort: { createdAt: -1 } }, { $limit: 6 }, { $project: { orderNumber: 1, storeName: 1, total: 1, status: 1, paymentStatus: 1, createdAt: 1, "delivery.name": 1 } }],
        },
      },
    ]),
    Transaction.aggregate([
      {
        $facet: {
          revenue: [{ $match: { status: "paid" } }, { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }],
          byMethod: [{ $match: { status: "paid" } }, { $group: { _id: "$method", total: { $sum: "$amount" } } }],
          daily: [
            { $match: { status: "paid", paidAt: { $gte: since } } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt", timezone: "Asia/Dhaka" } }, revenue: { $sum: "$amount" }, payments: { $sum: 1 } } },
            { $sort: { _id: 1 } },
          ],
        },
      },
    ]),
    Store.countDocuments(),
    Product.countDocuments(),
  ]);
  const role = (r: string) => users.byRole.find((x: { _id: string }) => x._id === r)?.count ?? 0;
  const status = (s: string) => orders.byStatus.find((x: { _id: string }) => x._id === s)?.count ?? 0;
  res.json({
    totalCustomers: role("customer"),
    totalManagers: role("manager"),
    totalStores,
    totalProducts,
    totalOrders: orders.byStatus.reduce((s: number, x: { count: number }) => s + x.count, 0),
    pendingOrders: status("pending"),
    deliveredOrders: status("delivered"),
    totalRevenue: payments.revenue[0]?.total ?? 0,
    paidTransactions: payments.revenue[0]?.count ?? 0,
    byStatus: ORDER_STATUSES.map((s) => ({ status: s, count: status(s) })),
    byStore: orders.byStore,
    byCategory: orders.byCategory,
    byMethod: payments.byMethod,
    daily: payments.daily,
    recentOrders: orders.recent,
    recentUsers: users.recent,
  });
});

// ----- Store managers ------------------------------------------------------------------------
router.get("/managers", async (req, res) => {
  const { page, limit, skip } = pageParams(req.query, 10, 50);
  const match: Record<string, unknown> = { role: "manager" };
  const q = cleanText(req.query.search, 60);
  if (q) match.$or = [{ name: { $regex: escapeRegex(q), $options: "i" } }, { email: { $regex: escapeRegex(q), $options: "i" } }];
  if (req.query.status === "active") match.isActive = { $ne: false };
  if (req.query.status === "inactive") match.isActive = false;
  const [result] = await User.aggregate([
    { $match: match },
    { $sort: { createdAt: -1 } },
    {
      $facet: {
        items: [
          { $skip: skip },
          { $limit: limit },
          { $lookup: { from: "stores", localField: "_id", foreignField: "managerId", as: "store", pipeline: [{ $project: { name: 1, area: 1, logo: 1, tint: 1 } }] } },
          { $unwind: { path: "$store", preserveNullAndEmptyArrays: true } },
          { $lookup: { from: "products", localField: "store._id", foreignField: "storeId", as: "p", pipeline: [{ $project: { _id: 1 } }] } },
          { $lookup: { from: "orders", localField: "store._id", foreignField: "storeId", as: "o", pipeline: [{ $project: { total: 1, paymentStatus: 1 } }] } },
          {
            $project: {
              name: 1, email: 1, image: 1, phone: 1, createdAt: 1, store: 1,
              isActive: { $ne: ["$isActive", false] },
              productCount: { $size: "$p" },
              orderCount: { $size: "$o" },
              sales: { $sum: { $map: { input: { $filter: { input: "$o", cond: { $eq: ["$$this.paymentStatus", "paid"] } } }, in: "$$this.total" } } },
            },
          },
        ],
        total: [{ $count: "n" }],
      },
    },
  ]);
  res.json(paged(result.items, result.total[0]?.n ?? 0, page, limit));
});

// Activate or deactivate a manager. A deactivated manager is signed out everywhere and
// their store (with its products) is hidden from the shop until they are activated again.
router.patch("/managers/:id/status", async (req, res) => {
  const id = requireObjectId(req.params.id, "manager ID");
  if (typeof req.body?.isActive !== "boolean") throw new HttpError(400, "Send isActive as true or false.");
  const isActive: boolean = req.body.isActive;
  const user = await User.findOneAndUpdate({ _id: id, role: "manager" }, { $set: { isActive, updatedAt: new Date() } }, { new: true }).lean();
  if (!user) throw new HttpError(404, "Store manager not found.");
  await Store.updateOne({ managerId: id }, { $set: { isActive } });
  if (!isActive) await mongoose.connection.collection("session").deleteMany({ userId: new mongoose.Types.ObjectId(id) });
  res.json({ _id: user._id, isActive });
});

// ----- Transactions --------------------------------------------------------------------------
router.get("/transactions", async (req, res) => {
  const { page, limit, skip } = pageParams(req.query, 10, 50);
  const filter: Record<string, unknown> = {};
  if (typeof req.query.status === "string" && ["paid", "unpaid", "failed", "cancelled", "refunded"].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.method === "stripe" || req.query.method === "cod") filter.method = req.query.method;
  const q = cleanText(req.query.search, 40);
  if (q) filter.$or = ["tranId", "orderNumber", "customerName", "customerEmail"].map((f) => ({ [f]: { $regex: escapeRegex(q), $options: "i" } }));
  const [items, total, summary] = await Promise.all([
    Transaction.find(filter).select("-checkout").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Transaction.countDocuments(filter),
    Transaction.aggregate([{ $group: { _id: "$status", count: { $sum: 1 }, amount: { $sum: "$amount" } } }]),
  ]);
  res.json({ ...paged(items, total, page, limit), summary });
});

export default router;
