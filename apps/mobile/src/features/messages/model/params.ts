import { isUuid } from "@marketplace/shared";
import { z } from "zod";

const segment = z.preprocess(
  (value) => (Array.isArray(value) ? value[0] : value),
  z.string().min(1),
);

export const threadRouteParams = z.object({
  listingId: segment,
  otherId: segment,
});

export type ThreadRouteParams = z.infer<typeof threadRouteParams>;

export function isValidThread(params: ThreadRouteParams): boolean {
  return isUuid(params.listingId) && isUuid(params.otherId);
}
