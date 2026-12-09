import { z } from "zod";

export const healthResponseSchema = z.object({ status: z.literal("ok") });
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const turnstileVerifyBodySchema = z.object({ token: z.string() });
export type TurnstileVerifyBody = z.infer<typeof turnstileVerifyBodySchema>;

export const turnstileVerifyResponseSchema = z.object({
  success: z.boolean(),
});
export type TurnstileVerifyResponse = z.infer<
  typeof turnstileVerifyResponseSchema
>;
