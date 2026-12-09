import { z } from "zod";
import { authResponseSchema } from "../schemas/auth.ts";

export const appleFullNameSchema = z.object({
  givenName: z.string().nullable().optional(),
  familyName: z.string().nullable().optional(),
});
export type AppleFullName = z.infer<typeof appleFullNameSchema>;

export const appleAuthBodySchema = z.object({
  identityToken: z.string().min(1),
  authorizationCode: z.string().min(1),
  nonce: z.string().min(1),
  fullName: appleFullNameSchema.nullable().optional(),
});
export type AppleAuthBody = z.infer<typeof appleAuthBodySchema>;

export const appleAuthResponseSchema = authResponseSchema;
