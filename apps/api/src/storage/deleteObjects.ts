import { DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { r2Client, R2_BUCKET_NAME } from "./r2.js";

export const DELETE_OBJECTS_CHUNK = 1000;

export async function deleteObjects(keys: string[]): Promise<void> {
  for (let start = 0; start < keys.length; start += DELETE_OBJECTS_CHUNK) {
    const chunk = keys.slice(start, start + DELETE_OBJECTS_CHUNK);
    await r2Client.send(
      new DeleteObjectsCommand({
        Bucket: R2_BUCKET_NAME,
        Delete: { Objects: chunk.map((Key) => ({ Key })) },
      }),
    );
  }
}
