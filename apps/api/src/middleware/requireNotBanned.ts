import type { NextFunction, Response } from "express";
import { features } from "../config/env.js";
import { findUserRoleById } from "../db/users.js";
import type { AuthenticatedRequest } from "./requireAuth.js";

export async function requireNotBanned(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!features.banEnforcement() || !req.user) {
    next();
    return;
  }

  const role = await findUserRoleById(req.user.id);
  if (role === "banned") {
    res.status(403).json({
      error: "Your account is suspended.",
      code: "ACCOUNT_BANNED",
    });
    return;
  }
  next();
}
