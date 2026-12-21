import { Router } from "express";
import { verifyCustomer, verifyJWT } from "../middleware/auth";
import { Cart } from "../models/Cart";
import { Product } from "../models/Product";
import { Store } from "../models/Store";
import { priceCart } from "../services/pricing";
import { HttpError, requireObjectId } from "../utils/http";

const router = Router();
router.use(verifyJWT, verifyCustomer);

const MAX_QTY = 50;

// The basket with live prices, stock problems and totals
router.get("/", async (req, res) => {
  const coupon = typeof req.query.coupon === "string" ? req.query.coupon : undefined;
  res.json(await priceCart(req.user!.id, coupon));
});

// Just the item count, for the navbar badge
router.get("/count", async (req, res) => {
  const cart = await Cart.findOne({ userId: req.user!.id }).select("items.quantity").lean();
  res.json({ count: cart?.items.reduce((s, i) => s + i.quantity, 0) ?? 0 });
});

// Adds a product. A basket holds one store's products; `replace: true` starts a new basket
// when the customer confirms switching stores.
router.post("/items", async (req, res) => {
  const productId = requireObjectId(req.body?.productId, "product ID");
  const quantity = Math.max(1, Math.min(MAX_QTY, Math.floor(Number(req.body?.quantity) || 1)));
  const product = await Product.findById(productId).select("storeId stock name").lean();
  if (!product) throw new HttpError(404, "This product is not available any more.");
  const store = await Store.findById(product.storeId).select("isActive name").lean();
  if (!store?.isActive) throw new HttpError(404, "This store is not taking orders right now.");
  if (product.stock <= 0) throw new HttpError(409, `${product.name} is out of stock.`);

  let cart = await Cart.findOne({ userId: req.user!.id });
  if (!cart) cart = new Cart({ userId: req.user!.id, items: [] });

  if (cart.items.length && cart.storeId && String(cart.storeId) !== String(product.storeId)) {
    if (req.body?.replace !== true) {
      const current = await Store.findById(cart.storeId).select("name").lean();
      res.status(409).json({
        code: "OTHER_STORE",
        message: `Your basket has items from ${current?.name ?? "another store"}. Start a new basket from ${store.name}?`,
        currentStore: current?.name ?? null,
        newStore: store.name,
      });
      return;
    }
    cart.items.splice(0, cart.items.length);
  }

  cart.storeId = product.storeId;
  const line = cart.items.find((i) => String(i.productId) === productId);
  const wanted = (line?.quantity ?? 0) + quantity;
  if (wanted > product.stock) throw new HttpError(409, `Only ${product.stock} of ${product.name} left in stock.`);
  if (wanted > MAX_QTY) throw new HttpError(409, `You can add up to ${MAX_QTY} of one product.`);
  if (line) line.quantity = wanted;
  else cart.items.push({ productId: product._id, quantity });
  await cart.save();

  res.status(201).json({ count: cart.items.reduce((s, i) => s + i.quantity, 0), message: `${product.name} added to your basket.` });
});

// Sets the quantity of a line (the + and − buttons)
router.patch("/items/:productId", async (req, res) => {
  const productId = requireObjectId(req.params.productId, "product ID");
  const quantity = Math.floor(Number(req.body?.quantity));
  if (!Number.isFinite(quantity) || quantity < 1 || quantity > MAX_QTY) throw new HttpError(400, `Quantity must be between 1 and ${MAX_QTY}.`);
  const product = await Product.findById(productId).select("stock name").lean();
  if (product && quantity > product.stock) throw new HttpError(409, `Only ${product.stock} of ${product.name} left in stock.`);
  const result = await Cart.updateOne({ userId: req.user!.id, "items.productId": productId }, { $set: { "items.$.quantity": quantity } });
  if (!result.matchedCount) throw new HttpError(404, "This product is not in your basket.");
  res.json(await priceCart(req.user!.id, req.query.coupon as string | undefined));
});

router.delete("/items/:productId", async (req, res) => {
  const productId = requireObjectId(req.params.productId, "product ID");
  await Cart.updateOne({ userId: req.user!.id }, { $pull: { items: { productId } } });
  await Cart.updateOne({ userId: req.user!.id, items: { $size: 0 } }, { $set: { storeId: null } });
  res.json(await priceCart(req.user!.id, req.query.coupon as string | undefined));
});

router.delete("/", async (req, res) => {
  await Cart.updateOne({ userId: req.user!.id }, { $set: { items: [], storeId: null } });
  res.json({ ok: true });
});

export default router;
