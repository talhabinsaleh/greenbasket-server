import dotenv from "dotenv";

// Local runs read .env.local first, then .env. On Vercel the values come from the project settings.
dotenv.config({ path: [".env.local", ".env"], quiet: true });

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Add it to your environment variables.`);
  return value;
}

const trim = (url: string) => url.trim().replace(/\/$/, "");

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: () => required("MONGODB_URI"),
  dbName: process.env.DB_NAME || "greenbasket",
  jwtSecret: () => required("JWT_SECRET"),
  clientUrls: (process.env.CLIENT_URL || "http://localhost:3000").split(",").map(trim).filter(Boolean),
  serverUrl: process.env.SERVER_URL ? trim(process.env.SERVER_URL) : "",
  stripeSecretKey: () => required("STRIPE_SECRET_KEY"),
  currency: (process.env.STRIPE_CURRENCY || "bdt").toLowerCase(),
  geminiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  geminiFallbackModel: process.env.GEMINI_FALLBACK_MODEL || "gemini-3.1-flash-lite",
  imgbbKey: process.env.IMGBB_API_KEY,
};

// The first CLIENT_URL is the public website. Customers are sent back there after paying.
export const siteUrl = () => env.clientUrls[0];
