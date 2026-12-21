import { Router } from "express";
import { Types } from "mongoose";
import { verifyCustomer, verifyJWT } from "../middleware/auth";
import { Order } from "../models/Order";
import { Product } from "../models/Product";
import { Review } from "../models/Review";
import { HttpError, cleanText, requireObjectId } from "../utils/http";

const router = Router();
router.use(verifyJWT, verifyCustomer);

// IDs of products this customer has already reviewed
router.get("/mine", async (req, res) => {
  const reviews = await Review.find({ customerId: req.user!.id }).select("productId rating").lean();
  res.json(reviews.map((r) => ({ productId: String(r.productId), rating: r.rating })));
});

// Whether this customer may review a product (received it, not reviewed yet)
router.get("/eligible/:productId", async (req, res) => {
  const productId = requireObjectId(req.params.productId, "product ID");
  const [delivered, reviewed] = await Promise.all([
    Order.exists({ customerId: req.user!.id, status: "delivered", "items.productId": productId }),
    Review.exists({ productId, customerId: req.user!.id }),
  ]);
  res.json({ canReview: !!delivered && !reviewed, delivered: !!delivered, reviewed: !!reviewed });
});

// Only customers who received the product in a delivered order may review it, once
router.post("/", async (req, res) => {
  const productId = requireObjectId(req.body?.productId, "product ID");
  const rating = Math.round(Number(req.body?.rating));
  if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, "Please choose a rating from 1 to 5 stars.");
  const comment = cleanText(req.body?.comment, 600);

  const order = await Order.findOne({ customerId: req.user!.id, status: "delivered", "items.productId": productId }).select("_id").lean();
  if (!order) throw new HttpError(403, "You can review a product after it has been delivered to you.");
  if (await Review.exists({ productId, customerId: req.user!.id })) throw new HttpError(409, "You have already reviewed this product.");

  const review = await Review.create({ productId, customerId: req.user!.id, orderId: order._id, name: req.user!.name, image: req.user!.image ?? null, rating, comment });
  const [agg] = await Review.aggregate([{ $match: { productId: new Types.ObjectId(productId) } }, { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } }]);
  await Product.updateOne({ _id: productId }, { $set: { ratingAvg: Math.round((agg?.avg ?? 0) * 10) / 10, ratingCount: agg?.count ?? 0 } });
  res.status(201).json(review);
});

export default router;
