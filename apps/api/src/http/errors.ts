import type {
  ErrorRequestHandler,
  Request,
  RequestHandler,
  Response,
  Router,
} from "express";
import multer from "multer";

export class HttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly field?: string;

  constructor(
    status: number,
    message: string,
    options: { code?: string; field?: string; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "HttpError";
    this.status = status;
    this.code = options.code;
    this.field = options.field;
  }
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function validateUuidParams(
  router: Router,
  notFoundMessages: Record<string, string>,
): void {
  for (const [name, message] of Object.entries(notFoundMessages)) {
    router.param(name, (_req, res, next, value) => {
      if (isUuid(value)) {
        next();
        return;
      }
      res.status(404).json({ error: message });
    });
  }
}

export function parseQueryInt(
  name: string,
  value: unknown,
): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const parsed = Number(value);
  if (Number.isNaN(parsed)) return undefined;
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new HttpError(400, `Invalid query parameter: ${name}`);
  }
  return parsed;
}

const CHECK_MESSAGES: Record<string, string> = {
  reports_reason_check:
    "reason must be one of: illegal, scam, inappropriate, other",
  message_reports_reason_check:
    "reason must be one of: harassment, scam, inappropriate, other",
};

interface PgLikeError {
  code: string;
  constraint?: string;
}

function isPgError(err: unknown): err is PgLikeError {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string" &&
    "severity" in err
  );
}

interface Mapped {
  status: number;
  body: { error: string; code?: string; field?: string };
}

function foreignKeyMessage(constraint: string): Mapped {
  if (constraint.endsWith("category_id_fkey")) {
    return { status: 400, body: { error: "Invalid listing data" } };
  }
  if (constraint.endsWith("listing_id_fkey")) {
    return { status: 404, body: { error: "Listing not found" } };
  }
  if (constraint.endsWith("message_id_fkey")) {
    return { status: 404, body: { error: "Message not found" } };
  }
  return { status: 404, body: { error: "User not found" } };
}

function bodyParserType(err: unknown): string | undefined {
  if (typeof err !== "object" || err === null || !("type" in err)) {
    return undefined;
  }
  const type = (err as { type: unknown }).type;
  return typeof type === "string" ? type : undefined;
}

function mapError(err: unknown): Mapped | null {
  if (err instanceof HttpError) {
    const body: Mapped["body"] = { error: err.message };
    if (err.code) body.code = err.code;
    if (err.field) body.field = err.field;
    return { status: err.status, body };
  }

  const parserType = bodyParserType(err);
  if (parserType === "entity.parse.failed") {
    return { status: 400, body: { error: "Malformed JSON body" } };
  }
  if (parserType === "entity.too.large") {
    return { status: 413, body: { error: "Request body too large" } };
  }

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return { status: 413, body: { error: "File too large (max 15 MB)" } };
    }
    return {
      status: 400,
      body: { error: "Upload exactly one file in the field 'file'" },
    };
  }

  if (isPgError(err)) {
    if (err.code === "23503") return foreignKeyMessage(err.constraint ?? "");
    if (err.code === "23514") {
      const message = CHECK_MESSAGES[err.constraint ?? ""] ?? "Invalid input";
      return { status: 400, body: { error: message } };
    }
    if (err.code === "22P02" || err.code === "22007" || err.code === "22008") {
      return { status: 400, body: { error: "Invalid input" } };
    }
  }

  return null;
}

export const rememberMountPath: RequestHandler = (req, res, next) => {
  res.locals.mountPath = req.baseUrl;
  next();
};

export function routeTemplate(req: Request, res: Response): string {
  const routePath = (req.route as { path?: unknown } | undefined)?.path;
  if (typeof routePath !== "string") return "(unmatched)";
  const mountPath =
    typeof res.locals.mountPath === "string"
      ? res.locals.mountPath
      : req.baseUrl;
  return `${mountPath}${routePath}` || "/";
}

function errorSummary(err: unknown): {
  name: string;
  message: string;
  code?: string;
} {
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return {
      name: err.name,
      message: err.message,
      code: typeof code === "string" ? code : undefined,
    };
  }
  return { name: "NonError", message: "Non-error value thrown" };
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const mapped = mapError(err);
  const status = mapped?.status ?? 500;

  if (status >= 500) {
    console.error({
      ...errorSummary(err),
      route: routeTemplate(req, res),
      status,
    });
  }

  if (res.headersSent) return;
  res.status(status).json(mapped?.body ?? { error: "Internal server error" });
};

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: "Not found" });
};
