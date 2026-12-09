import { z } from "zod";

export const idSchema = z.guid();

export const categoryIdSchema = z.number().int();

export const isoDateTimeSchema = z.iso.datetime();

export const nullableStringSchema = z.string().nullable();

export function extensibleEnum<const T extends readonly [string, ...string[]]>(
  values: T,
  fallback: T[number],
) {
  return z.enum(values).catch(fallback);
}

export const apiErrorBodySchema = z.object({
  error: z.string(),
  code: z.string().optional(),
  field: z.string().optional(),
});
export type ApiErrorBody = z.infer<typeof apiErrorBodySchema>;

export function isUuid(value: unknown): value is string {
  return idSchema.safeParse(value).success;
}
