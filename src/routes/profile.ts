import { Router } from "express";
import { verifyJWT } from "../middleware/auth";
import { User } from "../models/User";
import { HttpError, cleanText } from "../utils/http";

const router = Router();
router.use(verifyJWT);

const PROFILE_FIELDS = "name email image role phone address createdAt";

router.get("/", async (req, res) => {
  res.json(await User.findById(req.user!.id).select(PROFILE_FIELDS).lean());
});

// Email and role cannot be changed here
router.patch("/", async (req, res) => {
  const name = cleanText(req.body?.name, 60);
  const image = cleanText(req.body?.image, 500);
  const phone = cleanText(req.body?.phone, 20);
  const address = cleanText(req.body?.address, 200);
  if (name.length < 2) throw new HttpError(400, "Please enter your full name.");
  if (image && !/^https?:\/\/\S+$/i.test(image)) throw new HttpError(400, "Photo URL must start with http:// or https://.");
  if (phone && !/^\+?[0-9 -]{7,16}$/.test(phone)) throw new HttpError(400, "Please enter a valid phone number.");
  const user = await User.findByIdAndUpdate(
    req.user!.id,
    { $set: { name, image: image || null, phone, address, updatedAt: new Date() } },
    { new: true },
  )
    .select(PROFILE_FIELDS)
    .lean();
  res.json(user);
});

export default router;
