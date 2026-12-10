import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { readStack } from "../stack/env.ts";

export interface CapturedEmail {
  to: string;
  subject: string;
  html: string;
  sentAt: string;
}

export function readMailbox(): CapturedEmail[] {
  const raw = readFileSync(readStack().mailboxFile, "utf8");
  return raw
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as CapturedEmail);
}

export async function waitForEmail(
  to: string,
  subjectIncludes: string,
): Promise<CapturedEmail> {
  let found: CapturedEmail | undefined;
  await expect
    .poll(
      () => {
        found = readMailbox()
          .reverse()
          .find(
            (email) =>
              email.to === to && email.subject.includes(subjectIncludes),
          );
        return found !== undefined;
      },
      { message: `an email to ${to} about "${subjectIncludes}"` },
    )
    .toBe(true);
  if (!found) throw new Error("unreachable");
  return found;
}

export function firstLink(email: CapturedEmail): URL {
  const match = email.html.match(/href="([^"]+)"/);
  if (!match?.[1]) throw new Error(`No link in the email "${email.subject}"`);
  return new URL(match[1]);
}
