import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

interface StubCommand {
  input?: {
    Key?: string;
    Body?: unknown;
    Delete?: { Objects?: { Key?: string }[] };
  };
}

const uploadsDir = path.resolve(process.env.E2E_UPLOADS_DIR ?? "uploads");

export const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME ?? "e2e-uploads";
export const R2_PUBLIC_URL = (process.env.R2_PUBLIC_URL ?? "").replace(
  /\/$/,
  "",
);

function fileFor(key: string): string {
  const target = path.resolve(uploadsDir, key);
  if (!target.startsWith(uploadsDir + path.sep)) {
    throw new Error(`Refusing an upload key outside the stub bucket: ${key}`);
  }
  return target;
}

function remove(key: string | undefined): void {
  if (key) rmSync(fileFor(key), { force: true });
}

export const r2Client = {
  async send(command: StubCommand): Promise<Record<string, never>> {
    const input = command.input ?? {};
    const name = command.constructor.name;
    if (name === "DeleteObjectsCommand") {
      for (const object of input.Delete?.Objects ?? []) remove(object.Key);
    } else if (name === "DeleteObjectCommand") {
      remove(input.Key);
    } else if (name === "PutObjectCommand" && input.Key) {
      const target = fileFor(input.Key);
      mkdirSync(path.dirname(target), { recursive: true });
      if (input.Body instanceof Uint8Array || typeof input.Body === "string") {
        writeFileSync(target, input.Body);
      }
    }
    return {};
  },
};
