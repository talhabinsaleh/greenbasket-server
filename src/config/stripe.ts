import Stripe from "stripe";
import { env } from "./env";

let client: Stripe | null = null;

// Created on first use, so the API still starts when payments are not configured yet
export function getStripe() {
  client ??= new Stripe(env.stripeSecretKey());
  return client;
}
