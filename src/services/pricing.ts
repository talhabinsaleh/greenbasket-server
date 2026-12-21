import { Types } from "mongoose";
import { Cart } from "../models/Cart";
import { Coupon } from "../models/Coupon";
import { Product, sellingPrice } from "../models/Product";
import { Store } from "../models/Store";
import { DELIVERY_CHARGE, FREE_DELIVERY_FROM } from "../utils/catalog";
import { HttpError } from "../utils/http";

const money = (n: number) => Math.round(n * 100) / 100;

export interface CouponCheck {
  code: string;
  discount: number;
  message: string;
}

// Checks a coupon against an order amount and works out its discount. Always done on the server.
export async function checkCoupon(rawCode: string, amount: number): Promise<CouponCheck> {
  const code = rawCode.trim().toUpperCase();
  const coupon = await Coupon.findOne({ code }).lean();
  if (!coupon || !coupon.isActive) throw new HttpError(404, "This coupon code is not valid.");
  if (coupon.expiresAt.getTime() < Date.now()) throw new HttpError(410, "This coupon has expired.");
  if (coupon.usedCount >= coupon.usageLimit) throw new HttpError(410, "This coupon has reached its usage limit.");
  if (amount < coupon.minOrder) throw new HttpError(422, `This coupon needs an order of at least ৳${coupon.minOrder}.`);

  let discount = coupon.type === "percent" ? (amount * coupon.value) / 100 : coupon.value;
  if (coupon.type === "percent" && coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  discount = money(Math.min(discount, amount));
  const message = coupon.type === "percent" ? `${coupon.value}% off applied` : `৳${coupon.value} off applied`;
  return { code, discount, message };
}

// Reads the customer's basket with live product data and computes every amount.
// Used for the cart page, the checkout quote and when the order is actually placed.
export async function priceCart(userId: string, couponCode?: string) {
  const cart = await Cart.findOne({ userId }).lean();
  const ids = cart?.items.map((i) => i.productId) ?? [];
  const products = await Product.find({ _id: { $in: ids } }).lean();
  const store = cart?.storeId ? await Store.findById(cart.storeId).select("name area logo managerId isActive tint").lean() : null;
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = (cart?.items ?? [])
    .map((item) => {
      const p = byId.get(String(item.productId));
      if (!p) return null;
      const unitPrice = sellingPrice(p);
      return {
        productId: String(p._id),
        name: p.name,
        image: p.image,
        unit: p.unit,
        category: p.category,
        price: p.price,
        unitPrice,
        quantity: item.quantity,
        stock: p.stock,
        lineTotal: money(unitPrice * item.quantity),
        problem: p.stock <= 0 ? "Out of stock" : item.quantity > p.stock ? `Only ${p.stock} left` : null,
      };
    })
    .filter((l): l is NonNullable<typeof l> => l !== null);

  const subtotal = money(lines.reduce((s, l) => s + l.price * l.quantity, 0));
  const productDiscount = money(lines.reduce((s, l) => s + (l.price - l.unitPrice) * l.quantity, 0));
  const afterProducts = money(subtotal - productDiscount);

  let coupon: CouponCheck | null = null;
  let couponError: string | null = null;
  if (couponCode && lines.length) {
    try {
      coupon = await checkCoupon(couponCode, afterProducts);
    } catch (err) {
      couponError = (err as Error).message;
    }
  }
  const couponDiscount = coupon?.discount ?? 0;
  const afterDiscounts = money(afterProducts - couponDiscount);
  const deliveryCharge = !lines.length || afterProducts >= FREE_DELIVERY_FROM ? 0 : DELIVERY_CHARGE;

  return {
    store: store ? { _id: String(store._id), name: store.name, area: store.area, logo: store.logo, tint: store.tint, isActive: store.isActive, managerId: String(store.managerId) } : null,
    items: lines,
    totalQuantity: lines.reduce((s, l) => s + l.quantity, 0),
    subtotal,
    productDiscount,
    couponCode: coupon?.code ?? null,
    couponDiscount,
    couponMessage: coupon?.message ?? null,
    couponError,
    discount: money(productDiscount + couponDiscount),
    deliveryCharge,
    freeDeliveryFrom: FREE_DELIVERY_FROM,
    total: money(afterDiscounts + deliveryCharge),
  };
}

export type PricedCart = Awaited<ReturnType<typeof priceCart>>;

// Stock is reserved when an order is created and returned when it is cancelled
export async function takeStock(items: { productId: string | Types.ObjectId; quantity: number }[]) {
  const done: typeof items = [];
  for (const item of items) {
    const res = await Product.updateOne(
      { _id: item.productId, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity, soldCount: item.quantity } },
    );
    if (res.modifiedCount !== 1) {
      await returnStock(done);
      return false;
    }
    done.push(item);
  }
  return true;
}

export async function returnStock(items: { productId: string | Types.ObjectId; quantity: number }[]) {
  await Promise.all(
    items.map((i) => Product.updateOne({ _id: i.productId }, { $inc: { stock: i.quantity, soldCount: -i.quantity } })),
  );
}
