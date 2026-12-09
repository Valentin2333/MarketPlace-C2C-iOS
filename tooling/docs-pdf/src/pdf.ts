import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { type Browser, chromium, type Page, type Route } from "playwright";
import { repoRoot } from "./paths.ts";
import { ORIGIN } from "./render.ts";

const SCREENS_DIR = path.join(repoRoot, "docs", "assets", "screens");
const MAX_PASSES = 4;

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".png": "image/png",
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".pdf": "application/pdf",
};

export type StaticResolver = (pathname: string) => string | undefined;

const FONT_DIRS: Record<string, string> = Object.fromEntries(
  ["inter", "jetbrains-mono"].map((name) => [
    name,
    path.dirname(
      fileURLToPath(import.meta.resolve(`@fontsource/${name}/400.css`)),
    ),
  ]),
);

function fontFile(pathname: string): string | undefined {
  const match = /^\/fonts\/([\w-]+)\/((?:files\/)?[\w.-]+)$/.exec(pathname);
  const dir = match?.[1] ? FONT_DIRS[match[1]] : undefined;
  return dir && match?.[2] ? path.join(dir, match[2]) : undefined;
}

export const defaultResolver: StaticResolver = (pathname) => {
  if (pathname.startsWith("/screens/")) {
    return path.join(SCREENS_DIR, path.basename(pathname));
  }
  return fontFile(pathname);
};

export async function serve(
  page: Page,
  files: Record<string, string | Uint8Array>,
  resolver: StaticResolver = defaultResolver,
): Promise<void> {
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const { pathname } = new URL(route.request().url());
    const contentType =
      CONTENT_TYPES[path.extname(pathname)] ?? "application/octet-stream";
    const inline = files[pathname];
    if (inline !== undefined) {
      await route.fulfill({
        status: 200,
        contentType,
        body: typeof inline === "string" ? inline : Buffer.from(inline),
      });
      return;
    }
    const file = resolver(decodeURIComponent(pathname));
    if (!file || !existsSync(file)) {
      await route.fulfill({ status: 404, body: `not found: ${pathname}` });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType,
      body: readFileSync(file),
    });
  });
}

export async function launchBrowser(): Promise<Browser> {
  return chromium.launch();
}

async function destinationPages(
  pdf: Uint8Array,
  ids: readonly string[],
): Promise<Map<string, number>> {
  const task = getDocument({
    data: new Uint8Array(pdf),
    useSystemFonts: false,
  });
  const doc = await task.promise;
  try {
    const pages = new Map<string, number>();
    for (const id of ids) {
      const dest = await doc.getDestination(id);
      const ref = dest?.[0];
      if (ref && typeof ref === "object" && "num" in ref) {
        pages.set(id, (await doc.getPageIndex(ref)) + 1);
      }
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

export interface PrintResult {
  pdf: Uint8Array;
  passes: number;
  tocPages: Map<string, number>;
}

async function print(page: Page): Promise<Uint8Array> {
  return page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    outline: true,
    tagged: true,
  });
}

export async function printPdf(
  browser: Browser,
  html: string,
  tocIds: readonly string[],
): Promise<PrintResult> {
  const page = await browser.newPage();
  try {
    await serve(page, { "/index.html": html });
    await page.goto(`${ORIGIN}/index.html`, { waitUntil: "load" });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    let previous = "";
    for (let pass = 1; pass <= MAX_PASSES; pass += 1) {
      const pdf = await print(page);
      const tocPages = await destinationPages(pdf, tocIds);
      const missing = tocIds.filter((id) => !tocPages.has(id));
      if (missing.length > 0) {
        throw new Error(
          `no PDF destination for ${missing.length} TOC entries: ${missing.slice(0, 5).join(", ")}`,
        );
      }
      const signature = tocIds.map((id) => tocPages.get(id)).join(",");
      if (signature === previous) return { pdf, passes: pass, tocPages };
      previous = signature;
      await page.evaluate(
        (entries) => {
          const map = new Map(entries);
          for (const link of document.querySelectorAll<HTMLAnchorElement>(
            ".toc a[data-target]",
          )) {
            const target = link.dataset.target ?? "";
            const slot = link.querySelector(".toc-page");
            if (slot) slot.textContent = String(map.get(target) ?? "");
          }
        },
        [...tocPages.entries()],
      );
    }
    throw new Error(
      `TOC page numbers did not settle after ${MAX_PASSES} passes`,
    );
  } finally {
    await page.close();
  }
}
