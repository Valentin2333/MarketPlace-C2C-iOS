import { Router } from "express";
import {
  findUserByEmail,
  findUserById,
  findUserByGoogleId,
  createUser,
  createGoogleUser,
  linkGoogleId,
  linkGoogleIdToUnverifiedAccount,
  updateUserPassword,
  markEmailVerified,
  type User,
} from "../db/users.js";
import { hashPassword, comparePassword } from "./password.js";
import { type GoogleIdentity, verifyGoogleIdToken } from "./google.js";
import { signAuthToken } from "./jwt.js";
import {
  issueRefreshToken,
  consumeRefreshToken,
  revokeRefreshToken,
  revokeAllRefreshTokensForUser,
} from "./refreshTokens.js";
import {
  issuePasswordResetToken,
  consumePasswordResetToken,
} from "./passwordResetTokens.js";
import {
  issueEmailVerificationToken,
  consumeEmailVerificationToken,
} from "./emailVerificationTokens.js";
import { sendEmail } from "../email/gmail.js";
import {
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/requireAuth.js";
import {
  loginLimiter,
  registerLimiter,
  emailActionLimiter,
} from "../middleware/rateLimit.js";
import { requireTurnstile } from "../middleware/requireTurnstile.js";
import { envString, features } from "../config/env.js";
import {
  AppleAuthError,
  type AppleIdentity,
  encryptAppleCredential,
  exchangeAppleAuthorizationCode,
  verifyAppleIdentityToken,
} from "./apple.js";
import {
  appleSchemaReady,
  createAppleUser,
  findUserByAppleId,
  linkAppleId,
  saveAppleCredential,
} from "../db/apple.js";

const router = Router();

function emailLinkBase(): string {
  const base =
    envString("EMAIL_LINK_BASE_URL") ?? envString("FRONTEND_ORIGIN") ?? "";
  return base.replace(/\/+$/, "");
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function toPublicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    city: user.city,
    avatarUrl: user.avatar_url,
    role: user.role,
    emailVerified: user.email_verified,
  };
}

async function issueTokenPair(user: User) {
  const accessToken = signAuthToken({ sub: user.id, role: user.role });
  const refreshToken = await issueRefreshToken(user.id);
  return { accessToken, refreshToken };
}

function passwordResetEmailHtml(resetUrl: string): string {
  return `<p>Click the link below to reset your MarketPlace C2C password. This link expires in 1 hour.</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you didn't request this, you can safely ignore this email.</p>`;
}

function verificationEmailHtml(verifyUrl: string): string {
  return `<p>Welcome to MarketPlace C2C! Click the link below to verify your email address. This link expires in 24 hours.</p><p><a href="${verifyUrl}">${verifyUrl}</a></p><p>If you didn't create this account, you can safely ignore this email.</p>`;
}

async function sendVerificationEmail(user: User): Promise<void> {
  const token = await issueEmailVerificationToken(user.id);
  const verifyUrl = `${emailLinkBase()}/verify-email?token=${token}`;
  await sendEmail({
    to: user.email,
    subject: "Verify your MarketPlace C2C email",
    html: verificationEmailHtml(verifyUrl),
  });
}

router.post(
  "/register",
  registerLimiter,
  requireTurnstile,
  async (req, res) => {
    const { email, password, name } = req.body ?? {};

    if (typeof email !== "string" || !isValidEmail(email)) {
      res.status(400).json({ error: "A valid email is required" });
      return;
    }
    if (typeof password !== "string" || password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters" });
      return;
    }
    if (name !== undefined && typeof name !== "string") {
      res.status(400).json({ error: "Name must be a string" });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await findUserByEmail(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: "Email is already registered" });
      return;
    }

    const passwordHash = await hashPassword(password);
    const user = await createUser({
      email: normalizedEmail,
      passwordHash,
      name: name?.trim() || undefined,
    });

    await sendVerificationEmail(user);

    res.status(201).json({ user: toPublicUser(user) });
  },
);

router.post("/login", loginLimiter, requireTurnstile, async (req, res) => {
  const { email, password } = req.body ?? {};

  if (typeof email !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  const user = await findUserByEmail(email.trim().toLowerCase());
  const passwordMatches =
    user && user.password_hash
      ? await comparePassword(password, user.password_hash)
      : false;

  if (!user || !passwordMatches) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  if (!user.email_verified) {
    res.status(403).json({
      error: "Please verify your email before logging in.",
      code: "EMAIL_NOT_VERIFIED",
    });
    return;
  }

  const tokens = await issueTokenPair(user);
  res.json({ user: toPublicUser(user), ...tokens });
});

router.post("/google", loginLimiter, async (req, res) => {
  const { credential } = req.body ?? {};

  if (typeof credential !== "string" || credential.length === 0) {
    res.status(400).json({ error: "credential is required" });
    return;
  }

  let identity: GoogleIdentity;
  try {
    identity = await verifyGoogleIdToken(credential);
  } catch {
    res.status(401).json({ error: "Invalid Google credential" });
    return;
  }

  if (!identity.emailVerified) {
    res.status(403).json({ error: "Your Google email is not verified" });
    return;
  }

  const normalizedEmail = identity.email.trim().toLowerCase();

  let user = await findUserByGoogleId(identity.googleId);

  if (!user) {
    const existing = await findUserByEmail(normalizedEmail);
    if (existing) {
      user = existing.email_verified
        ? ((await linkGoogleId(existing.id, identity.googleId)) ?? existing)
        : await linkGoogleIdToUnverifiedAccount(existing.id, identity.googleId);
    }
  }

  if (!user) {
    user = await createGoogleUser({
      email: normalizedEmail,
      googleId: identity.googleId,
      name: identity.name,
      avatarUrl: identity.picture,
    });
  }

  const tokens = await issueTokenPair(user);
  res.json({ user: toPublicUser(user), ...tokens });
});

router.post("/refresh", async (req, res) => {
  const { refreshToken } = req.body ?? {};

  if (typeof refreshToken !== "string") {
    res.status(400).json({ error: "refreshToken is required" });
    return;
  }

  const userId = await consumeRefreshToken(refreshToken);
  if (!userId) {
    res.status(401).json({ error: "Invalid or expired refresh token" });
    return;
  }

  const user = await findUserById(userId);
  if (!user) {
    res.status(401).json({ error: "Invalid or expired refresh token" });
    return;
  }

  const tokens = await issueTokenPair(user);
  res.json(tokens);
});

router.post("/logout", async (req, res) => {
  const { refreshToken } = req.body ?? {};

  if (typeof refreshToken === "string") {
    await revokeRefreshToken(refreshToken);
  }

  res.status(204).send();
});

router.get("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await findUserById(req.user!.id);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json({ user: toPublicUser(user) });
});

router.post("/password-reset/request", emailActionLimiter, async (req, res) => {
  const { email } = req.body ?? {};

  if (typeof email !== "string" || !isValidEmail(email)) {
    res.status(400).json({ error: "A valid email is required" });
    return;
  }

  const user = await findUserByEmail(email.trim().toLowerCase());
  if (user) {
    const token = await issuePasswordResetToken(user.id);
    const resetUrl = `${emailLinkBase()}/reset-password?token=${token}`;
    await sendEmail({
      to: user.email,
      subject: "Reset your MarketPlace C2C password",
      html: passwordResetEmailHtml(resetUrl),
    });
  }

  res.status(204).send();
});

router.post("/password-reset/confirm", async (req, res) => {
  const { token, password } = req.body ?? {};

  if (typeof token !== "string") {
    res.status(400).json({ error: "token is required" });
    return;
  }
  if (typeof password !== "string" || password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const userId = await consumePasswordResetToken(token);
  if (!userId) {
    res.status(400).json({ error: "Invalid or expired reset token" });
    return;
  }

  const passwordHash = await hashPassword(password);
  await updateUserPassword(userId, passwordHash);
  await revokeAllRefreshTokensForUser(userId, "password_reset");

  res.status(204).send();
});

router.post("/verify-email/confirm", async (req, res) => {
  const { token } = req.body ?? {};

  if (typeof token !== "string") {
    res.status(400).json({ error: "token is required" });
    return;
  }

  const userId = await consumeEmailVerificationToken(token);
  if (!userId) {
    res
      .status(400)
      .json({ error: "This verification link is invalid or has expired." });
    return;
  }

  await markEmailVerified(userId);

  const user = await findUserById(userId);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const tokens = await issueTokenPair(user);
  res.json({ user: toPublicUser(user), ...tokens });
});

router.post("/verify-email/resend", emailActionLimiter, async (req, res) => {
  const { email } = req.body ?? {};

  if (typeof email !== "string" || !isValidEmail(email)) {
    res.status(400).json({ error: "A valid email is required" });
    return;
  }

  const user = await findUserByEmail(email.trim().toLowerCase());
  if (user && !user.email_verified) {
    await sendVerificationEmail(user);
  }

  res.status(204).send();
});

function appleFullName(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  const { givenName, familyName } = value as Record<string, unknown>;
  const parts = [givenName, familyName].filter(
    (part): part is string => typeof part === "string" && part.trim() !== "",
  );
  return parts.length > 0 ? parts.map((part) => part.trim()).join(" ") : null;
}

router.post(
  "/apple",
  async (_req, res, next) => {
    if (!features.appleSignIn() || !(await appleSchemaReady())) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    next();
  },
  loginLimiter,
  async (req, res) => {
    const { identityToken, authorizationCode, nonce, fullName } =
      req.body ?? {};
    if (
      typeof identityToken !== "string" ||
      identityToken.length === 0 ||
      typeof authorizationCode !== "string" ||
      authorizationCode.length === 0 ||
      typeof nonce !== "string" ||
      nonce.length === 0
    ) {
      res.status(400).json({
        error: "identityToken, authorizationCode and nonce are required",
      });
      return;
    }

    let identity: AppleIdentity;
    try {
      identity = await verifyAppleIdentityToken(identityToken, nonce);
    } catch (error) {
      if (error instanceof AppleAuthError) {
        res.status(401).json({ error: "Invalid Apple credential" });
        return;
      }
      throw error;
    }

    let user = await findUserByAppleId(identity.appleId);
    let linkTo: string | null = null;
    let normalizedEmail = "";
    if (!user) {
      if (!identity.email) {
        res.status(401).json({ error: "Invalid Apple credential" });
        return;
      }
      if (!identity.emailVerified) {
        res.status(403).json({ error: "Your Apple email is not verified" });
        return;
      }
      normalizedEmail = identity.email.trim().toLowerCase();
      const existing = await findUserByEmail(normalizedEmail);
      if (existing && !existing.email_verified) {
        res.status(409).json({
          error:
            "An account with this email already exists. Verify it or log in with your password first.",
        });
        return;
      }
      if (existing?.apple_id) {
        res.status(409).json({
          error: "This email is already linked to another Apple ID.",
        });
        return;
      }
      linkTo = existing?.id ?? null;
    }

    let appleRefreshToken: string;
    try {
      appleRefreshToken = await exchangeAppleAuthorizationCode(
        authorizationCode,
        identity.clientId,
      );
    } catch (error) {
      if (error instanceof AppleAuthError) {
        res.status(401).json({ error: "Invalid Apple credential" });
        return;
      }
      res
        .status(502)
        .json({ error: "Couldn't reach Apple. Please try again." });
      return;
    }

    if (!user) {
      user = linkTo
        ? await linkAppleId(linkTo, identity.appleId)
        : await createAppleUser({
            email: normalizedEmail,
            appleId: identity.appleId,
            name: appleFullName(fullName),
          });
    }

    await saveAppleCredential(
      user.id,
      encryptAppleCredential({
        clientId: identity.clientId,
        refreshToken: appleRefreshToken,
      }),
    );

    const tokens = await issueTokenPair(user);
    res.json({ user: toPublicUser(user), ...tokens });
  },
);

export default router;
