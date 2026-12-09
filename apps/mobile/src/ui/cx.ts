export function cx(
  ...parts: readonly (string | false | null | undefined)[]
): string {
  return parts.filter(Boolean).join(" ");
}

export function placeholderKeys(count: number, prefix: string): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}-${index}`);
}
