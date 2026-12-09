import { z } from "zod";
import {
  idSchema,
  isoDateTimeSchema,
  nullableStringSchema,
} from "../schemas/common.ts";

export const blockedUserSchema = z.object({
  id: idSchema,
  name: nullableStringSchema,
  avatarUrl: nullableStringSchema,
  blockedAt: isoDateTimeSchema,
});
export type BlockedUser = z.infer<typeof blockedUserSchema>;

export const blockedUsersResponseSchema = z.object({
  users: z.array(blockedUserSchema),
});
export type BlockedUsersResponse = z.infer<typeof blockedUsersResponseSchema>;
