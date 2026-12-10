import { appendFileSync } from "node:fs";

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(params: SendEmailParams): Promise<void> {
  const mailbox = process.env.E2E_MAILBOX;
  if (!mailbox) return;
  const entry = { ...params, sentAt: new Date().toISOString() };
  appendFileSync(mailbox, `${JSON.stringify(entry)}\n`);
}
