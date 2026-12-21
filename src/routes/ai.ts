import { GoogleGenAI, Type } from "@google/genai";
import { Router } from "express";
import { Types } from "mongoose";
import { env } from "../config/env";
import { optionalJWT } from "../middleware/auth";
import { Product } from "../models/Product";
import { productPipeline, withStore } from "../services/productQuery";
import { activeStoreIds } from "../services/stores";
import { CATEGORIES, DELIVERY_CHARGE, FREE_DELIVERY_FROM } from "../utils/catalog";
import { HttpError } from "../utils/http";
import { rateLimit } from "../utils/rateLimit";

const router = Router();
let client: GoogleGenAI | null = null;

const SYSTEM_PROMPT = `You are "Basil", the friendly grocery shopping assistant of GreenBasket, an online grocery marketplace in Dhaka, Bangladesh.
Prices are in Bangladeshi Taka (৳). Delivery costs ৳${DELIVERY_CHARGE} and is free for baskets of ৳${FREE_DELIVERY_FROM} or more. Payment: Cash on Delivery or card (Stripe).
One order is prepared by one store, so a basket holds products from one store at a time.

You help customers with:
- suggesting products from the CATALOGUE below for what they need,
- alternatives when something is out of stock (stock 0) or not sold here,
- weekly shopping lists for a household (ask household size only if it really matters; otherwise assume 3-4 people),
- meal-based grocery lists (e.g. for khichuri, biryani, a breakfast, a salad),
- explaining units and quantities (kg, g, litre, dozen, pcs, how much to buy per person),
- general grocery questions (storage, freshness, seasonality, nutrition basics, budgeting).

Rules:
- Only recommend products that are in the CATALOGUE, using their exact names and prices. Never invent products, prices, stores or discounts.
- If something is not in the catalogue, say so plainly and suggest the closest catalogue alternative.
- Mention when a recommended item is out of stock and offer an in-stock alternative.
- Keep replies short and scannable: a one-line answer, then up to 8 bullet points ("- "), plain text only (no markdown headings, tables or bold).
- Put the IDs of the catalogue products you recommend (max 6, in-stock first) in productIds.
- Don't state basket totals or say delivery is free unless you have added up the exact prices; if you give a total, show the sum. A basket comes from one store at a time, so prefer items from the same store when building a list.
- Politely decline topics unrelated to groceries, cooking or shopping on GreenBasket.`;

// A compact catalogue for the model: one line per product
async function catalogue() {
  const items = await Product.aggregate([
    ...productPipeline(await activeStoreIds(), { sort: "popular" }),
    { $limit: 150 },
    ...withStore,
    { $project: { name: 1, unit: 1, price: 1, effectivePrice: 1, stock: 1, category: 1, "store.name": 1 } },
  ]);
  const label = (k: string) => CATEGORIES.find((c) => c.key === k)?.label ?? k;
  return items
    .map((p) => `${p._id} | ${p.name} | ${p.unit} | ৳${p.effectivePrice}${p.effectivePrice < p.price ? ` (was ৳${p.price})` : ""} | ${label(p.category)} | stock ${p.stock} | ${p.store.name}`)
    .join("\n");
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function readMessages(body: unknown): ChatMessage[] {
  const raw = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(raw) || !raw.length) throw new HttpError(400, "Please type a question.");
  const messages = raw
    .slice(-10)
    .map((m) => ({ role: m?.role === "assistant" ? "assistant" : "user", content: String(m?.content ?? "").trim().slice(0, 800) }) as ChatMessage)
    .filter((m) => m.content);
  if (!messages.length || messages[messages.length - 1].role !== "user") throw new HttpError(400, "Please type a question.");
  return messages;
}

const limiter = rateLimit({ windowMs: 60 * 60_000, max: 40, message: "You've reached the assistant's hourly limit. Please try again a little later." });

router.post("/chat", optionalJWT, limiter, async (req, res) => {
  const messages = readMessages(req.body);
  if (!env.geminiKey) throw new HttpError(503, "The AI assistant is not configured yet. Please try again later.");
  client ??= new GoogleGenAI({ apiKey: env.geminiKey });

  const who = req.user ? `The customer's name is ${req.user.name.split(" ")[0]}.` : "The visitor is not logged in.";
  const systemInstruction = `${SYSTEM_PROMPT}\n\n${who}\n\nCATALOGUE (id | name | unit | price | category | stock | store):\n${await catalogue()}`;
  const ask = (model: string) =>
    client!.models.generateContent({
      model,
      contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      config: {
        systemInstruction,
        temperature: 0.5,
        maxOutputTokens: 1200,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING, description: "The answer shown to the customer" },
            productIds: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Catalogue IDs of recommended products" },
          },
          required: ["reply", "productIds"],
        },
        ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    });

  // Gemini sometimes answers 503 "high demand": try again, then use the fallback model
  const models = [env.geminiModel, env.geminiModel, env.geminiFallbackModel].filter(Boolean);
  let text = "";
  for (let attempt = 0; attempt < models.length; attempt++) {
    try {
      text = (await ask(models[attempt])).text ?? "";
      break;
    } catch (err) {
      const status = (err as { status?: number }).status;
      console.error("Gemini error", models[attempt], status, (err as Error).message);
      const busy = status === 503 || status === 500 || status === 504;
      if (busy && attempt < models.length - 1) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      if (status === 429) throw new HttpError(429, "Basil is getting a lot of questions right now (usage limit reached). Please try again in a minute.");
      if (status === 400 || status === 403) throw new HttpError(503, "The AI assistant is temporarily unavailable.");
      throw new HttpError(502, "Basil couldn't answer just now. Please try again.");
    }
  }

  let parsed: { reply?: string; productIds?: string[] } = {};
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { reply: text, productIds: [] };
  }
  const ids = (parsed.productIds ?? []).filter((id) => /^[a-f\d]{24}$/i.test(id)).slice(0, 6);
  const products = ids.length
    ? await Product.aggregate([...productPipeline(await activeStoreIds(), {}), { $match: { _id: { $in: ids.map((id) => new Types.ObjectId(id)) } } }, ...withStore])
    : [];
  products.sort((a, b) => ids.indexOf(String(a._id)) - ids.indexOf(String(b._id)));
  res.json({ reply: (parsed.reply ?? "").trim() || "Sorry, I didn't catch that. Could you ask again?", products });
});

export default router;
