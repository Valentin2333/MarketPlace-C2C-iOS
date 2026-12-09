import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import {
  findPublicUserById,
  updateOwnProfile,
  updateUserRole,
  deleteUser,
} from "../db/users.js";
import { createUserReport } from "../db/userReports.js";
import { blockUser, listBlockedUsers, unblockUser } from "../db/blocks.js";
import { broadcastToAdmins } from "../ws/server.js";
import { listUserFileKeys, removeUploadedFiles } from "../db/uploadedFiles.js";
import { deleteObjects } from "../storage/deleteObjects.js";
import {
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/requireAuth.js";
import { requireNotBanned } from "../middleware/requireNotBanned.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { validateUuidParams } from "../http/errors.js";
import { features } from "../config/env.js";
import { userBlockingActive } from "../config/featureGates.js";
import { revokeAllRefreshTokensForUser } from "../auth/refreshTokens.js";
import {
  decryptAppleCredential,
  revokeAppleRefreshToken,
} from "../auth/apple.js";
import { appleSchemaReady, findAppleCredential } from "../db/apple.js";

const router = Router();

validateUuidParams(router, { id: "User not found" });

function paramId(req: Request): string {
  const { id } = req.params;
  return Array.isArray(id) ? id[0] : id;
}

router.patch(
  "/me",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const { name, city, avatarUrl } = req.body ?? {};

    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      res.status(400).json({ error: "Name must be a non-empty string" });
      return;
    }
    if (city !== undefined && city !== null && typeof city !== "string") {
      res.status(400).json({ error: "City must be a string or null" });
      return;
    }
    if (avatarUrl !== undefined && typeof avatarUrl !== "string") {
      res.status(400).json({ error: "avatarUrl must be a string" });
      return;
    }

    const user = await updateOwnProfile(req.user!.id, {
      name: typeof name === "string" ? name.trim() : undefined,
      city:
        city !== undefined ? (city ? String(city).trim() : null) : undefined,
      avatarUrl,
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({ user });
  },
);

async function revokeAppleSignIn(userId: string): Promise<void> {
  try {
    if (!(await appleSchemaReady())) return;
    const ciphertext = await findAppleCredential(userId);
    if (!ciphertext) return;
    const { clientId, refreshToken } = decryptAppleCredential(ciphertext);
    await revokeAppleRefreshToken(refreshToken, clientId);
  } catch (error) {
    console.error({
      name: error instanceof Error ? error.name : "NonError",
      message: "Apple token revoke failed during account deletion",
      route: "/users/me",
    });
  }
}

router.delete("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  await revokeAppleSignIn(userId);
  const keys = await listUserFileKeys(userId);

  if (keys.length > 0) {
    await deleteObjects(keys);
    await removeUploadedFiles(keys);
  }

  await deleteUser(userId);

  res.status(204).send();
});

async function requireBlockingEnabled(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!(await userBlockingActive())) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  next();
}

router.get(
  "/me/blocks",
  requireBlockingEnabled,
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const users = await listBlockedUsers(req.user!.id);
    res.json({ users });
  },
);

router.post(
  "/:id/block",
  requireBlockingEnabled,
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const targetId = paramId(req);
    if (targetId === req.user!.id) {
      res.status(400).json({ error: "You can't block yourself" });
      return;
    }
    if (!(await findPublicUserById(targetId))) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    await blockUser(req.user!.id, targetId);
    res.status(204).send();
  },
);

router.delete(
  "/:id/block",
  requireBlockingEnabled,
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    await unblockUser(req.user!.id, paramId(req));
    res.status(204).send();
  },
);

router.patch(
  "/:id/role",
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res) => {
    const targetId = paramId(req);
    const { role } = req.body ?? {};

    if (role !== "banned" && role !== "user") {
      res.status(400).json({ error: "role must be 'banned' or 'user'" });
      return;
    }
    if (targetId === req.user!.id) {
      res.status(400).json({ error: "You can't change your own role" });
      return;
    }

    const target = await findPublicUserById(targetId);
    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    if (target.role === "admin") {
      res
        .status(403)
        .json({ error: "Admins can't be banned through this action" });
      return;
    }

    const updated = await updateUserRole(targetId, role);
    if (role === "banned" && features.banEnforcement()) {
      await revokeAllRefreshTokensForUser(targetId, "banned");
    }
    res.json({ user: updated });
  },
);

router.get("/:id", async (req, res) => {
  const user = await findPublicUserById(paramId(req));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ user });
});

router.post(
  "/:id/reports",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const { reason } = req.body ?? {};
    if (typeof reason !== "string" || !reason.trim()) {
      res.status(400).json({ error: "A reason is required" });
      return;
    }

    const { duplicate } = await createUserReport(
      paramId(req),
      req.user!.id,
      reason,
    );
    if (duplicate) {
      res.status(409).json({ error: "You've already reported this user." });
      return;
    }

    broadcastToAdmins("report:new", { kind: "user", reportedId: paramId(req) });

    res.status(201).send();
  },
);

export default router;
