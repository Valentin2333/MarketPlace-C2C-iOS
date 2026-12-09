import { z } from "zod";
import { idSchema } from "./common.ts";

export const favoriteIdsSchema = z.object({ listingIds: z.array(idSchema) });
export type FavoriteIds = z.infer<typeof favoriteIdsSchema>;
