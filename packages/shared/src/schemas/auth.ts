import { z } from "zod";
import { USER_ROLES } from "../constants/roles.ts";
import { extensibleEnum, idSchema, nullableStringSchema } from "./common.ts";

export const userRoleSchema = extensibleEnum(USER_ROLES, "user");

export const authUserSchema = z.object({
  id: idSchema,
  email: z.string(),
  name: nullableStringSchema,
  city: nullableStringSchema,
  avatarUrl: nullableStringSchema,
  role: userRoleSchema,
  emailVerified: z.boolean(),
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const tokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
});
export type TokenPair = z.infer<typeof tokenPairSchema>;

export const authResponseSchema = z.object({
  user: authUserSchema,
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

export const authUserResponseSchema = z.object({ user: authUserSchema });
export type AuthUserResponse = z.infer<typeof authUserResponseSchema>;

export const registerResponseSchema = authUserResponseSchema;
export type RegisterResponse = AuthUserResponse;

export const meResponseSchema = authUserResponseSchema;
export type MeResponse = AuthUserResponse;

export const registerBodySchema = z.object({
  email: z.string(),
  password: z.string(),
  name: z.string().optional(),
  turnstileToken: z.string().optional(),
});
export type RegisterBody = z.infer<typeof registerBodySchema>;

export const loginBodySchema = z.object({
  email: z.string(),
  password: z.string(),
  turnstileToken: z.string().optional(),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

export const googleAuthBodySchema = z.object({ credential: z.string().min(1) });
export type GoogleAuthBody = z.infer<typeof googleAuthBodySchema>;

export const refreshBodySchema = z.object({ refreshToken: z.string() });
export type RefreshBody = z.infer<typeof refreshBodySchema>;

export const logoutBodySchema = z.object({
  refreshToken: z.string().optional(),
});
export type LogoutBody = z.infer<typeof logoutBodySchema>;

export const emailBodySchema = z.object({ email: z.string() });
export type EmailBody = z.infer<typeof emailBodySchema>;

export const passwordResetConfirmBodySchema = z.object({
  token: z.string(),
  password: z.string(),
});
export type PasswordResetConfirmBody = z.infer<
  typeof passwordResetConfirmBodySchema
>;

export const verifyEmailConfirmBodySchema = z.object({ token: z.string() });
export type VerifyEmailConfirmBody = z.infer<
  typeof verifyEmailConfirmBodySchema
>;

export const accessTokenClaimsSchema = z.object({
  sub: z.string(),
  role: z.string(),
  iat: z.number().optional(),
  exp: z.number().optional(),
});
export type AccessTokenClaims = z.infer<typeof accessTokenClaimsSchema>;
