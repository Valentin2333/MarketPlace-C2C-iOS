import { type AuthUser, userRoleSchema } from "@marketplace/shared";
import { z } from "zod";
import type { SecureValueStore } from "@/platform/storage";

export const sessionSnapshotSchema = z.object({
  id: z.string().min(1),
  role: userRoleSchema,
  name: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});

export type SessionSnapshot = z.infer<typeof sessionSnapshotSchema>;

export function snapshotOf(
  user: Pick<AuthUser, "id" | "role" | "name" | "avatarUrl">,
): SessionSnapshot {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    avatarUrl: user.avatarUrl,
  };
}

export interface SessionSnapshotRepository {
  read(): Promise<SessionSnapshot | null>;
  write(user: SessionSnapshot): Promise<void>;
  clear(): Promise<void>;
}

export function createSessionSnapshotRepository(
  store: SecureValueStore,
): SessionSnapshotRepository {
  return {
    async read() {
      try {
        const raw = await store.get();
        if (raw === null) return null;
        const parsed = sessionSnapshotSchema.safeParse(JSON.parse(raw));
        return parsed.success ? parsed.data : null;
      } catch {
        return null;
      }
    },
    write: (user) => store.set(JSON.stringify(snapshotOf(user))),
    clear: () => store.set(null),
  };
}
