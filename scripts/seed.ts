/**
 * Fills the database with GreenBasket demo data: an admin, 4 store managers with their stores,
 * 6 customers, 88 products, past orders with payments, reviews, coupons and a wishlist.
 *
 *   npm run seed            replaces all demo data (accounts ending in @greenbasket.demo are recreated)
 *
 * Passwords come from SEED_ADMIN_PASSWORD, SEED_MANAGER_PASSWORD and SEED_CUSTOMER_PASSWORD.
 * Accounts are written in Better Auth's own format (scrypt "salt:key"), so they can log in at once.
 */
import { randomBytes, scrypt } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { connectDB } from "../src/config/db";
import { Cart } from "../src/models/Cart";
import { Counter } from "../src/models/Counter";
import { Coupon } from "../src/models/Coupon";
import { Order } from "../src/models/Order";
import { Product } from "../src/models/Product";
import { Review } from "../src/models/Review";
import { Store } from "../src/models/Store";
import { Transaction } from "../src/models/Transaction";
import { User } from "../src/models/User";
import { Wishlist } from "../src/models/Wishlist";
import { DELIVERY_CHARGE, FREE_DELIVERY_FROM } from "../src/utils/catalog";
import { CUSTOMERS, PRODUCTS, REVIEW_LINES, STORES } from "./data";

const DEMO = /@greenbasket\.demo$/i;

function need(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (see .env).`);
  return v;
}

// Same as Better Auth's hashPassword (scrypt N=16384 r=16 p=1, 64-byte key)
function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return new Promise<string>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 }, (err, key) =>
      err ? reject(err) : resolve(`${salt}:${key.toString("hex")}`),
    ),
  );
}

// Small deterministic random generator, so every seed produces the same story
let state = 20261222;
const rand = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const avatar = (seed: string) => `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}&backgroundColor=ddf3dc,ffe3d3,dcebfa,f7e7c6,e8e0fa`;

async function createUser(name: string, email: string, role: "admin" | "manager" | "customer", password: string, extra: Record<string, unknown> = {}) {
  const _id = new Types.ObjectId();
  const now = new Date(Date.now() - between(35, 60) * 86400000);
  await User.collection.insertOne({ _id, name, email, emailVerified: true, image: avatar(name), role, isActive: true, phone: "", address: "", createdAt: now, updatedAt: now, ...extra });
  await mongoose.connection.collection("account").insertOne({
    _id: new Types.ObjectId(),
    accountId: String(_id),
    providerId: "credential",
    userId: _id,
    password: await hashPassword(password),
    createdAt: now,
    updatedAt: now,
  });
  return _id;
}

async function main() {
  const adminPassword = need("SEED_ADMIN_PASSWORD");
  const managerPassword = need("SEED_MANAGER_PASSWORD");
  const customerPassword = need("SEED_CUSTOMER_PASSWORD");
  await connectDB();
  const db = mongoose.connection;

  // ---- Clear demo data ----------------------------------------------------------------------
  const demoUsers = await User.find({ email: DEMO }).select("_id").lean();
  const demoIds = demoUsers.map((u) => u._id);
  await Promise.all([
    db.collection("account").deleteMany({ userId: { $in: demoIds } }),
    db.collection("session").deleteMany({ userId: { $in: demoIds } }),
    User.deleteMany({ _id: { $in: demoIds } }),
    Store.deleteMany({}),
    Product.deleteMany({}),
    Order.deleteMany({}),
    Transaction.deleteMany({}),
    Review.deleteMany({}),
    Cart.deleteMany({}),
    Wishlist.deleteMany({}),
    Coupon.deleteMany({}),
    Counter.deleteMany({}),
  ]);
  await Promise.all([User, Store, Product, Order, Transaction, Review, Cart, Wishlist, Coupon].map((m) => m.syncIndexes()));

  // ---- People and stores --------------------------------------------------------------------
  await createUser("Talha Admin", "admin@greenbasket.demo", "admin", adminPassword, { phone: "01700-000111", address: "GreenBasket HQ, Banani, Dhaka" });
  const storeIds: Record<string, Types.ObjectId> = {};
  const managerOf: Record<string, Types.ObjectId> = {};
  for (const [i, s] of STORES.entries()) {
    const managerId = await createUser(s.manager.name, s.manager.email, "manager", managerPassword, { phone: s.phone, address: s.address });
    const store = await Store.create({ name: s.name, managerId, area: s.area, address: s.address, phone: s.phone, description: s.description, tint: s.tint, logo: "", isActive: true });
    await Store.collection.updateOne({ _id: store._id }, { $set: { createdAt: new Date(Date.now() - (50 - i) * 86400000) } });
    storeIds[s.key] = store._id;
    managerOf[s.key] = managerId;
  }
  const customers: { _id: Types.ObjectId; name: string; email: string; phone: string; address: string }[] = [];
  for (const c of CUSTOMERS) {
    const _id = await createUser(c.name, c.email, "customer", customerPassword, { phone: c.phone, address: c.address });
    customers.push({ _id, ...c });
  }

  // ---- Products -----------------------------------------------------------------------------
  const products = await Product.insertMany(
    PRODUCTS.map((p, i) => ({
      name: p.name,
      description: p.description,
      category: p.category,
      unit: p.unit,
      price: p.price,
      discountPrice: p.discountPrice ?? 0,
      stock: p.stock,
      image: `/products/${p.img}.webp`,
      storeId: storeIds[p.store],
      managerId: managerOf[p.store],
      createdAt: new Date(Date.now() - (PRODUCTS.length - i) * 3600000 * 9),
    })),
  );
  const byStore = new Map<string, typeof products>();
  for (const p of products) byStore.set(String(p.storeId), [...(byStore.get(String(p.storeId)) ?? []), p]);

  // ---- Coupons ------------------------------------------------------------------------------
  const days = (n: number) => new Date(Date.now() + n * 86400000);
  await Coupon.insertMany([
    { code: "FRESH10", description: "10% off fresh groceries (max ৳150)", type: "percent", value: 10, minOrder: 500, maxDiscount: 150, expiresAt: days(60), usageLimit: 500 },
    { code: "WELCOME50", description: "৳50 off your first basket", type: "flat", value: 50, minOrder: 400, expiresAt: days(90), usageLimit: 200 },
    { code: "BIGBASKET", description: "15% off monthly bazar over ৳2000 (max ৳400)", type: "percent", value: 15, minOrder: 2000, maxDiscount: 400, expiresAt: days(30), usageLimit: 100 },
    { code: "EID2026", description: "Eid special, already ended", type: "flat", value: 150, minOrder: 1000, expiresAt: days(-20), usageLimit: 300, usedCount: 41 },
  ]);

  // ---- Past orders, payments and reviews ---------------------------------------------------
  const flow = ["pending", "confirmed", "ready", "out_for_delivery", "delivered"];
  const plan: string[] = [
    ...Array(30).fill("delivered"),
    ...Array(6).fill("cancelled"),
    ...Array(7).fill("pending"),
    ...Array(4).fill("confirmed"),
    ...Array(3).fill("ready"),
    ...Array(4).fill("out_for_delivery"),
  ];
  const orders = [];
  const transactions = [];
  const soldCount = new Map<string, number>();
  let seq = 0;

  for (let i = 0; i < plan.length; i++) {
    const status = plan[i];
    // The demo customer gets every 5th order so their dashboard has a full history
    const customer = i % 5 === 0 ? customers[0] : pick(customers.slice(1));
    // The demo manager's store (Shobuj Haat) gets the largest share
    const storeKey = rand() < 0.4 ? "shobuj" : pick(STORES).key;
    const storeId = storeIds[storeKey];
    const storeName = STORES.find((s) => s.key === storeKey)!.name;
    const pool = byStore.get(String(storeId))!.filter((p) => p.stock > 0);
    const chosen = [...pool].sort(() => rand() - 0.5).slice(0, between(2, 5));
    const items = chosen.map((p) => {
      const unitPrice = p.discountPrice > 0 ? p.discountPrice : p.price;
      return { productId: p._id, name: p.name, image: p.image, unit: p.unit, category: p.category, price: p.price, unitPrice, quantity: between(1, 3) };
    });
    const subtotal = items.reduce((s, x) => s + x.price * x.quantity, 0);
    const productDiscount = items.reduce((s, x) => s + (x.price - x.unitPrice) * x.quantity, 0);
    const after = subtotal - productDiscount;
    const couponCode = after >= 500 && rand() < 0.25 ? "FRESH10" : null;
    const couponDiscount = couponCode ? Math.min(150, Math.round(after * 0.1)) : 0;
    const deliveryCharge = after >= FREE_DELIVERY_FROM ? 0 : DELIVERY_CHARGE;
    const total = after - couponDiscount + deliveryCharge;

    // Older orders are finished, the newest are still moving
    const ageDays = status === "delivered" || status === "cancelled" ? between(2, 29) : between(0, 2);
    const createdAt = new Date(Date.now() - ageDays * 86400000 - between(1, 600) * 60000);
    const method = rand() < 0.6 ? "stripe" : "cod";
    const steps = status === "cancelled" ? ["pending", "cancelled"] : flow.slice(0, flow.indexOf(status) + 1);
    const statusHistory = steps.map((s, k) => ({ status: s, at: new Date(createdAt.getTime() + k * 47 * 60000), by: k === 0 ? "customer" : s === "cancelled" && rand() < 0.5 ? "customer" : "manager" }));
    const paid = method === "stripe" || status === "delivered";
    const paymentStatus = status === "cancelled" ? (method === "stripe" ? "refunded" : "unpaid") : paid ? "paid" : "unpaid";
    const orderNumber = `GB-${10001 + seq++}`;
    const tranId = `TXN${createdAt.getTime().toString(36).toUpperCase()}${randomBytes(3).toString("hex").toUpperCase()}`;
    const orderId = new Types.ObjectId();
    const updatedAt = statusHistory[statusHistory.length - 1].at;

    orders.push({
      _id: orderId, orderNumber, customerId: customer._id, storeId, managerId: managerOf[storeKey], storeName, items,
      subtotal, productDiscount, couponCode, couponDiscount, discount: productDiscount + couponDiscount, deliveryCharge, total,
      delivery: { name: customer.name, phone: customer.phone, address: customer.address, note: rand() < 0.3 ? "Please call before coming up." : "" },
      paymentMethod: method, paymentStatus, status, statusHistory, transactionId: tranId,
      cancelReason: status === "cancelled" ? pick(["Ordered by mistake", "Changed my mind", "Item not needed any more", "Store could not deliver today"]) : "",
      reviewed: [], createdAt, updatedAt,
    });
    transactions.push({
      _id: new Types.ObjectId(), tranId, orderNumber, orderId, customerId: customer._id, customerName: customer.name, customerEmail: customer.email,
      storeId, storeName, amount: total, currency: "BDT", method,
      status: status === "cancelled" ? (method === "stripe" ? "refunded" : "cancelled") : paid ? "paid" : "unpaid",
      stripeSessionId: method === "stripe" ? `cs_test_seed${randomBytes(8).toString("hex")}` : null,
      paymentIntentId: null,
      paidAt: paid && status !== "cancelled" ? (method === "stripe" ? new Date(createdAt.getTime() + 60000) : updatedAt) : method === "stripe" ? new Date(createdAt.getTime() + 60000) : null,
      checkout: null, createdAt, updatedAt,
    });
    if (status !== "cancelled") for (const it of items) soldCount.set(String(it.productId), (soldCount.get(String(it.productId)) ?? 0) + it.quantity);
  }

  // A few card payments that were abandoned or declined (no order was created for them)
  for (const [k, status] of (["cancelled", "failed", "cancelled", "failed"] as const).entries()) {
    const customer = customers[(k % 5) + 1];
    const createdAt = new Date(Date.now() - between(1, 20) * 86400000);
    transactions.push({
      _id: new Types.ObjectId(), tranId: `TXN${createdAt.getTime().toString(36).toUpperCase()}${randomBytes(3).toString("hex").toUpperCase()}`,
      orderNumber: `GB-${10001 + seq++}`, orderId: null, customerId: customer._id, customerName: customer.name, customerEmail: customer.email,
      storeId: storeIds.meghna, storeName: "Meghna Dairy & Fish", amount: between(4, 18) * 100 + 60, currency: "BDT", method: "stripe", status,
      stripeSessionId: `cs_test_seed${randomBytes(8).toString("hex")}`, paymentIntentId: null, paidAt: null, checkout: null, createdAt, updatedAt: createdAt,
    });
  }

  await Order.collection.insertMany(orders);
  await Transaction.collection.insertMany(transactions);
  await Counter.create({ _id: "order", seq });

  // Reviews from customers who received the product (the demo customer's are left for you to write)
  const reviews = [];
  const seen = new Set<string>();
  for (const o of orders.filter((x) => x.status === "delivered" && String(x.customerId) !== String(customers[0]._id))) {
    for (const it of o.items.slice(0, 2)) {
      const key = `${o.customerId}:${it.productId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const line = pick(REVIEW_LINES);
      const c = customers.find((x) => String(x._id) === String(o.customerId))!;
      reviews.push({ productId: it.productId, customerId: o.customerId, orderId: o._id, name: c.name, image: avatar(c.name), rating: line.rating, comment: line.comment, createdAt: new Date(o.updatedAt.getTime() + 86400000), updatedAt: new Date() });
    }
  }
  if (reviews.length) await Review.collection.insertMany(reviews);
  const ratings = await Review.aggregate([{ $group: { _id: "$productId", avg: { $avg: "$rating" }, count: { $sum: 1 } } }]);
  await Product.bulkWrite([
    ...ratings.map((r) => ({ updateOne: { filter: { _id: r._id }, update: { $set: { ratingAvg: Math.round(r.avg * 10) / 10, ratingCount: r.count } } } })),
    ...[...soldCount].map(([id, n]) => ({ updateOne: { filter: { _id: new Types.ObjectId(id) }, update: { $set: { soldCount: n } } } })),
  ]);
  await Coupon.updateOne({ code: "FRESH10" }, { $set: { usedCount: orders.filter((o) => o.couponCode).length } });

  // A saved wishlist for the demo customer
  const wish = products.filter((p) => ["Medjool Dates", "Salmon Fillet", "Sundarbans Honey", "Hass Avocado"].includes(p.name));
  await Wishlist.insertMany(wish.map((p) => ({ userId: customers[0]._id, productId: p._id })));

  console.log(`Seeded ${STORES.length} stores, ${products.length} products, ${customers.length} customers, ${orders.length} orders, ${transactions.length} transactions, ${reviews.length} reviews.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
