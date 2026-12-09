import express from "express";
import { corsMiddleware } from "./http/cors.js";
import { accessLog } from "./http/accessLog.js";
import {
  errorHandler,
  notFoundHandler,
  rememberMountPath,
} from "./http/errors.js";
import { pool } from "./db/pool.js";
import authRouter from "./auth/routes.js";
import listingsRouter from "./listings/routes.js";
import categoriesRouter from "./categories/routes.js";
import usersRouter from "./users/routes.js";
import uploadsRouter from "./uploads/routes.js";
import favoritesRouter from "./favorites/routes.js";
import adminRouter from "./admin/routes.js";
import messagesRouter from "./messages/routes.js";
import turnstileRouter from "./turnstile/routes.js";
import configRouter from "./config/routes.js";

const app = express();

app.set("trust proxy", 1);

app.use(accessLog);
app.use(corsMiddleware);
app.use(express.json());

app.get("/health", async (req, res) => {
  if (req.query.deep !== "1") {
    res.json({ status: "ok" });
    return;
  }
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "ok" });
  } catch {
    res.status(503).json({ status: "degraded", db: "error" });
  }
});

const routers: [string, express.Router][] = [
  ["/auth", authRouter],
  ["/listings", listingsRouter],
  ["/categories", categoriesRouter],
  ["/users", usersRouter],
  ["/uploads", uploadsRouter],
  ["/favorites", favoritesRouter],
  ["/admin", adminRouter],
  ["/messages", messagesRouter],
  ["/turnstile", turnstileRouter],
  ["/config", configRouter],
];

for (const [path, router] of routers) {
  app.use(path, rememberMountPath, router);
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
