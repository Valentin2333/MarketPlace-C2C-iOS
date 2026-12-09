import { z } from "zod";

export const uploadResponseSchema = z.object({ url: z.string() });
export type UploadResponse = z.infer<typeof uploadResponseSchema>;

export const deleteUploadsBodySchema = z.object({ urls: z.array(z.string()) });
export type DeleteUploadsBody = z.infer<typeof deleteUploadsBodySchema>;

export const UPLOAD_FIELD_NAME = "file";
