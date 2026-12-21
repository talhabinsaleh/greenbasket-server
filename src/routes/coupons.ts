import { Router } from "express";
import { verifyAdmin, verifyCustomer, verifyJWT } from "../middleware/auth";
import { Coupon } from "../models/Coupon";
import { checkCoupon } from "../services/pricing";
import { HttpError, cleanText, requireObjectId } from "../utils/http";

// Customers check a code at checkout. The amount is always recalculated when the order is placed.
export const couponCheck = Router();
couponCheck.post("/validate", verifyJWT, verifyCustomer, async (req, res) => {
  const code = cleanText(req.body?.code, 20);
  if (!code) throw new HttpError(400, "Please enter a coupon code.");
  const amount = Number(req.body?.amount) || 0;
  res.json(await checkCoupon(code, amount));
});

// Admin: create, edit, pause and delete coupons
const router = Router();
router.use(verifyJWT, verifyAdmin);

function readCoupon(body: Record<string, unknown>) {
  const expiresAt = new Date(String(body.expiresAt ?? ""));
  if (Number.isNaN(expiresAt.getTime())) throw new HttpError(400, "Please choose a valid expiry date.");
  return {
    code: cleanText(body.code, 16).toUpperCase(),
    description: cleanText(body.description, 120),
    type: (body.type === "flat" ? "flat" : "percent") as "flat" | "percent",
    value: Number(body.value),
    minOrder: Number(body.minOrder) || 0,
    maxDiscount: Number(body.maxDiscount) || 0,
    expiresAt,
    usageLimit: Math.floor(Number(body.usageLimit)),
    isActive: body.isActive !== false,
  };
}

router.get("/", async (_req, res) => {
  res.json(await Coupon.find().sort({ createdAt: -1 }).lean());
});

router.post("/", async (req, res) => {
  const data = readCoupon(req.body ?? {});
  if (await Coupon.exists({ code: data.code })) throw new HttpError(409, `A coupon called ${data.code} already exists.`);
  res.status(201).json(await Coupon.create(data));
});

router.patch("/:id", async (req, res) => {
  const id = requireObjectId(req.params.id, "coupon ID");
  const coupon = await Coupon.findById(id);
  if (!coupon) throw new HttpError(404, "Coupon not found.");
  if (typeof req.body?.isActive === "boolean" && Object.keys(req.body).length === 1) {
    coupon.isActive = req.body.isActive;
  } else {
    const data = readCoupon(req.body ?? {});
    if (data.code !== coupon.code && (await Coupon.exists({ code: data.code }))) throw new HttpError(409, `A coupon called ${data.code} already exists.`);
    coupon.set(data);
  }
  await coupon.save();
  res.json(coupon);
});

router.delete("/:id", async (req, res) => {
  const id = requireObjectId(req.params.id, "coupon ID");
  const result = await Coupon.deleteOne({ _id: id });
  if (!result.deletedCount) throw new HttpError(404, "Coupon not found.");
  res.json({ ok: true });
});

export default router;
