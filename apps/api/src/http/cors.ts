import cors from "cors";
import type { RequestHandler } from "express";
import { envList, envString } from "../config/env.js";

const EXPOSED_HEADERS = [
  "Retry-After",
  "RateLimit-Reset",
  "RateLimit-Remaining",
];

export function compileAnchoredRegex(source: string): RegExp {
  const inner = source.replace(/^\^/, "").replace(/\$$/, "");
  return new RegExp(`^(?:${inner})$`);
}

let cachedRegexSource: string | undefined;
let cachedRegex: RegExp | null = null;

function originRegex(): RegExp | null {
  const source = envString("CORS_ORIGIN_REGEX");
  if (source === cachedRegexSource) return cachedRegex;
  cachedRegexSource = source;
  cachedRegex = null;
  if (!source) return null;
  if (!source.startsWith("^") || !source.endsWith("$")) {
    console.warn(
      "CORS_ORIGIN_REGEX ignored: it must start with ^ and end with $",
    );
    return null;
  }
  try {
    cachedRegex = compileAnchoredRegex(source);
  } catch {
    console.warn(
      "CORS_ORIGIN_REGEX ignored: it is not a valid regular expression",
    );
  }
  return cachedRegex;
}

export function allowedOrigins(): string[] {
  const origins = new Set(envList("CORS_ORIGINS"));
  const frontendOrigin = envString("FRONTEND_ORIGIN");
  if (frontendOrigin) origins.add(frontendOrigin);
  return [...origins];
}

export function isAllowedOrigin(origin: string): boolean {
  if (allowedOrigins().includes(origin)) return true;
  return originRegex()?.test(origin) ?? false;
}

const varyOrigin: RequestHandler = (_req, res, next) => {
  res.vary("Origin");
  next();
};

export const corsMiddleware: RequestHandler[] = [
  varyOrigin,
  cors({
    origin: (origin, callback) => {
      callback(null, origin ? isAllowedOrigin(origin) : false);
    },
    exposedHeaders: EXPOSED_HEADERS,
  }),
];
