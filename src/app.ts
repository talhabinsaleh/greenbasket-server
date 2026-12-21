import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { connectDB } from "./config/db";
import { env } from "./config/env";
import admin from "./routes/admin";
import ai from "./routes/ai";
import cart from "./routes/cart";
import adminCoupons, { couponCheck } from "./routes/coupons";
import manager from "./routes/manager";
import orders from "./routes/orders";
import payments from "./routes/payments";
import products, { storesRouter } from "./routes/products";
import profile from "./routes/profile";
import reviews from "./routes/reviews";
import upload from "./routes/upload";
import wishlist from "./routes/wishlist";
import { errorHandler, notFound } from "./utils/http";

const app = express();
app.set("trust proxy", true);
app.disable("x-powered-by");

app.use(cors({ origin: env.clientUrls, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/", (_req, res) => {
  res.json({ name: "GreenBasket API", status: "running" });
});

// Every API route needs the database, so wait for the shared connection first
app.use("/api", async (_req, _res, next) => {
  await connectDB();
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/products", products);
app.use("/api/stores", storesRouter);
app.use("/api/cart", cart);
app.use("/api/wishlist", wishlist);
app.use("/api/orders", orders);
app.use("/api/payments", payments);
app.use("/api/coupons", couponCheck);
app.use("/api/reviews", reviews);
app.use("/api/profile", profile);
app.use("/api/upload", upload);
app.use("/api/ai", ai);
app.use("/api/manager", manager);
app.use("/api/admin/coupons", adminCoupons);
app.use("/api/admin", admin);

app.use(notFound);
app.use(errorHandler);

export default app;
