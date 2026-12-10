import { z } from "zod";
import { ASSIGNABLE_ROLES } from "../constants/roles.ts";
import { userRoleSchema } from "./auth.ts";
import { idSchema, nullableStringSchema } from "./common.ts";

export const publicUserProfileSchema = z.object({
  id: idSchema,
  name: nullableStringSchema,
  city: nullableStringSchema,
  avatarUrl: nullableStringSchema,
  role: userRoleSchema,
});
export type PublicUserProfile = z.infer<typeof publicUserProfileSchema>;

export const publicUserResponseSchema = z.object({
  user: publicUserProfileSchema,
});
export type PublicUserResponse = z.infer<typeof publicUserResponseSchema>;

export const updateProfileBodySchema = z.object({
  name: z.string().optional(),
  city: z.string().nullable().optional(),
  avatarUrl: z.string().optional(),
});
export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;

export const setUserRoleBodySchema = z.object({
  role: z.enum(ASSIGNABLE_ROLES),
});
export type SetUserRoleBody = z.infer<typeof setUserRoleBodySchema>;

export const reportUserBodySchema = z.object({ reason: z.string().min(1) });
export type ReportUserBody = z.infer<typeof reportUserBodySchema>;
