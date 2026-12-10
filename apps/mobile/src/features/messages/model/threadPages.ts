import type { ThreadMessage } from "@marketplace/api-client/query";
import type { Message } from "@marketplace/shared";

export const THREAD_PAGE_SIZE = 20;

function byTime(a: ThreadMessage, b: ThreadMessage): number {
  const diff = Date.parse(a.created_at) - Date.parse(b.created_at);
  if (diff !== 0 && !Number.isNaN(diff)) return diff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function isLocal(message: ThreadMessage): boolean {
  return message.status !== undefined;
}

export function mergeLiveThread(
  server: readonly Message[],
  cached: readonly ThreadMessage[] | undefined,
): ThreadMessage[] {
  const delivered = new Map<string, ThreadMessage>();
  for (const message of cached ?? []) {
    if (!isLocal(message)) delivered.set(message.id, message);
  }
  for (const message of server) delivered.set(message.id, message);
  const local = (cached ?? []).filter(
    (message) => isLocal(message) && !delivered.has(message.id),
  );
  return [...[...delivered.values()].sort(byTime), ...local];
}

export function combineThread(
  pages: readonly (readonly Message[])[],
  live: readonly ThreadMessage[] | undefined,
): ThreadMessage[] {
  const delivered = new Map<string, ThreadMessage>();
  for (const page of pages) {
    for (const message of page) delivered.set(message.id, message);
  }
  for (const message of live ?? []) {
    if (!isLocal(message)) delivered.set(message.id, message);
  }
  const local = (live ?? []).filter(
    (message) => isLocal(message) && !delivered.has(message.id),
  );
  return [...[...delivered.values()].sort(byTime), ...local];
}
