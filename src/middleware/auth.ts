import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { Role, User } from "../models/User";
import { HttpError, isObjectId } from "../utils/http";

export const TOKEN_COOKIE = "gb_token";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: Role;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

function readToken(req: Request) {
  const cookie = req.cookies?.[TOKEN_COOKIE];
  if (cookie) return String(cookie);
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();
  return null;
}

export const DEACTIVATED_MESSAGE = "Your account has been deactivated. Please contact GreenBasket support.";

// Checks the JWT the website issued after Better Auth confirmed the login. The role and active
// flag are read fresh from the database, so a deactivation applies on the very next request.
export async function verifyJWT(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) throw new HttpError(401, "Unauthorized: please log in first.");

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.jwtSecret(), { algorithms: ["HS256"], issuer: "greenbasket" }) as jwt.JwtPayload;
  } catch {
    throw new HttpError(401, "Unauthorized: your session has expired. Please log in again.");
  }

  if (!isObjectId(payload.sub)) throw new HttpError(401, "Unauthorized: invalid token.");
  const user = await User.findById(payload.sub).lean();
  if (!user) throw new HttpError(401, "Unauthorized: this account no longer exists.");
  if (user.isActive === false) throw new HttpError(403, DEACTIVATED_MESSAGE);

  req.user = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    image: user.image,
    role: (["admin", "manager"].includes(user.role) ? user.role : "customer") as Role,
  };
  next();
}

// Same as verifyJWT, but visitors without a token simply continue as guests
export async function optionalJWT(req: Request, res: Response, next: NextFunction) {
  if (!readToken(req)) return next();
  try {
    await verifyJWT(req, res, () => undefined);
  } catch {
    req.user = undefined;
  }
  next();
}

// Use after verifyJWT. Rejects users whose role is not in the list.
export function verifyRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new HttpError(401, "Unauthorized: please log in first.");
    if (!roles.includes(req.user.role)) throw new HttpError(403, "Forbidden: your account cannot do this.");
    next();
  };
}

export const verifyAdmin = verifyRole("admin");
export const verifyManager = verifyRole("manager");
export const verifyCustomer = verifyRole("customer");
