import { existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

export interface RunningServer {
  url: string;
  close: () => Promise<void>;
}

export type Handler = (
  request: http.IncomingMessage,
  response: http.ServerResponse,
) => void;

export function listen(port: number, handler: Handler): Promise<RunningServer> {
  const server = http.createServer(handler);
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections();
            server.close(() => done());
          }),
      });
    });
  });
}

function resolveInside(root: string, urlPath: string): string | null {
  const decoded = decodeURIComponent(urlPath.split("?")[0] ?? "/");
  const target = path.resolve(root, `.${decoded}`);
  if (target !== root && !target.startsWith(root + path.sep)) return null;
  return target;
}

export function sendFile(response: http.ServerResponse, file: string): void {
  const type = CONTENT_TYPES[path.extname(file).toLowerCase()];
  response.writeHead(200, {
    "Content-Type": type ?? "application/octet-stream",
    "Cache-Control": "no-store",
  });
  response.end(readFileSync(file));
}

export function staticHandler(rootDir: string): Handler {
  const root = path.resolve(rootDir);
  const index = path.join(root, "index.html");
  if (!existsSync(index)) {
    throw new Error(`No build found at ${index}. Run the build first.`);
  }
  return (request, response) => {
    const target = resolveInside(root, request.url ?? "/");
    if (target && existsSync(target) && statSync(target).isFile()) {
      sendFile(response, target);
      return;
    }
    if (path.extname(target ?? "") !== "") {
      response.writeHead(404).end();
      return;
    }
    sendFile(response, index);
  };
}

function placeholderSvg(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  const label = name.replace(/[^a-z0-9-]/gi, "").slice(0, 24);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="hsl(${hash} 55% 62%)"/><text x="400" y="315" font-family="sans-serif" font-size="40" text-anchor="middle" fill="#1f2937">${label}</text></svg>`;
}

export function assetsHandler(uploadsDir: string): Handler {
  const uploadsRoot = path.resolve(uploadsDir);
  return (request, response) => {
    const url = request.url ?? "/";
    if (url.startsWith("/placeholder/")) {
      const name = path.basename(url.split("?")[0] ?? "", ".svg");
      response.writeHead(200, {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=3600",
      });
      response.end(placeholderSvg(name));
      return;
    }
    if (url.startsWith("/uploads/")) {
      const target = resolveInside(uploadsRoot, url.slice("/uploads".length));
      if (target && existsSync(target) && statSync(target).isFile()) {
        sendFile(response, target);
        return;
      }
    }
    response.writeHead(404).end();
  };
}
