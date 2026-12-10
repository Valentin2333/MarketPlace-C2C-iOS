function idOf(entry: unknown): string | null {
  if (typeof entry === "string") return entry;
  if (entry && typeof entry === "object" && "id" in entry) {
    const id = (entry as { id: unknown }).id;
    return typeof id === "string" ? id : null;
  }
  return null;
}

export function blockedIdsFrom(data: unknown): ReadonlySet<string> {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && "users" in data
      ? (data as { users: unknown }).users
      : null;
  if (!Array.isArray(list)) return new Set();
  const ids = new Set<string>();
  for (const entry of list) {
    const id = idOf(entry);
    if (id) ids.add(id);
  }
  return ids;
}
