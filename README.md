# GreenBasket — Smart Grocery Marketplace (API)

REST API for GreenBasket, an online grocery marketplace for Dhaka with three roles: Admin, Store Manager and Customer. Built with Express 5, TypeScript and MongoDB (Mongoose), deployed on Vercel.

- **Live API:** https://greenbasket-talha-server.vercel.app/api/health
- **Live site:** https://greenbasket-talha.vercel.app
- **Website repo:** https://github.com/talhabinsaleh/greenbasket-client

## Features

- **JWT auth with roles.** The website (Better Auth) mints an HTTP-only JWT cookie; `verifyJWT` reloads the user on every request, and `verifyAdmin` / `verifyManager` / `verifyCustomer` guard each route. Deactivated managers are blocked immediately.
- **Products:** search, multi-category, price range, in-stock, on-sale, rating and store filters, 7 sort orders and pagination in one MongoDB aggregation (`$facet`); featured, offers, catalogue meta and search suggestions.
- **Cart & pricing:** single-store baskets, stock checks, product discounts, coupons (expiry, minimum order, usage limit, max discount) and delivery charge (৳60, free from ৳1,500), all calculated on the server.
- **Checkout & payments:** Cash on Delivery or Stripe Checkout. Stripe redirects to `/api/payments/success`, `/fail` or `/cancel`; the API verifies the session with Stripe, stores the transaction ID, Paid/Unpaid status and payment time, creates the order, updates stock and clears the cart. Cancelling a paid order refunds it through Stripe.
- **Orders:** status flow Pending → Confirmed → Ready for Delivery → Out for Delivery → Delivered (or Cancelled) with history; managers only see and update their own store's orders.
- **Dashboards (MongoDB aggregation):** admin stats (customers, managers, stores, products, orders, revenue from successful payments, daily revenue, by status/store/aisle/method), manager stats (stock levels, orders, sales, best sellers, low stock), customer stats (orders by status, monthly spend, aisles).
- **Admin:** activate/deactivate store managers (hides their store and signs them out), transactions with filters, coupon CRUD.
- **Reviews** only from customers with a delivered order; **wishlist**; **profile**; **ImgBB image upload**.
- **Basil AI assistant:** Gemini with a grocery system prompt, the live catalogue in context, structured JSON output (reply + product IDs), rate limiting and usage-limit errors.

## npm packages

`express`, `mongoose`, `jsonwebtoken`, `cookie-parser`, `cors`, `dotenv`, `stripe`, `@google/genai`, `multer`; dev: `typescript`, `tsx`, `@types/*`.

## Run locally

```bash
cp .env.example .env   # fill in the values
npm install
npm run seed           # demo stores, 88 products, users, orders, coupons, reviews
npm run dev            # http://localhost:5000
```

Demo logins are listed in the [website README](https://github.com/talhabinsaleh/greenbasket-client#demo-accounts).
