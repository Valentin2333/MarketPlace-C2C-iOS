import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { envString } from "../config/env.js";
import { routeTemplate } from "./errors.js";

const QUIET_LEVELS = new Set(["warn", "error", "silent"]);
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

function accessLogEnabled(): boolean {
  if (process.env.NODE_ENV === "test") return false;
  const level = envString("LOG_LEVEL")?.toLowerCase() ?? "info";
  return !QUIET_LEVELS.has(level);
}

function requestIdFrom(header: unknown): string {
  return typeof header === "string" && REQUEST_ID_PATTERN.test(header)
    ? header
    : randomUUID();
}

export const accessLog: RequestHandler = (req, res, next) => {
  const requestId = requestIdFrom(req.headers["x-request-id"]);
  res.setHeader("X-Request-Id", requestId);

  if (accessLogEnabled()) {
    const started = process.hrtime.bigint();
    res.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      console.log(
        `${req.method} ${routeTemplate(req, res)} ${res.statusCode} ${ms.toFixed(1)}ms ${requestId}`,
      );
    });
  }

  next();
};
