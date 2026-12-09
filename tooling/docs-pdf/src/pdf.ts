import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { type Browser, chromium, type Page, type Route } from "playwright";
import { repoRoot } from "./paths.ts";
import { ORIGIN } from "./render.ts";

const SCREENS_DIR = path.join(repoRoot, "docs", "assets", "screens");
const MAX_PASSES = 6;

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

const PT_TO_MM = 25.4 / 72;
const PAGE_HEIGHT_PT = 842;
const TOP_MARGIN_PT = 57;
const BOTTOM_MARGIN_PT = 51;
const MIN_GAP_MM = 70;
const CONTENT_WIDTH_PX = Math.round((176 * 96) / 25.4);

interface TextItemLike {
  str: string;
  transform?: number[];
}

export interface PdfLayout {
  destinations: Map<string, number>;
  freeBelowMm: number[];
  captionPages: Map<string, number>;
}

export async function analyzePdf(
  pdf: Uint8Array,
  ids: readonly string[],
): Promise<PdfLayout> {
  const task = getDocument({
    data: new Uint8Array(pdf),
    useSystemFonts: false,
  });
  const doc = await task.promise;
  try {
    const destinations = new Map<string, number>();
    for (const id of ids) {
      const dest = await doc.getDestination(id);
      const ref = dest?.[0];
      if (ref && typeof ref === "object" && "num" in ref) {
        destinations.set(id, (await doc.getPageIndex(ref)) + 1);
      }
    }
    const freeBelowMm: number[] = [];
    const captionPages = new Map<string, number>();
    for (let n = 1; n <= doc.numPages; n += 1) {
      const page = await doc.getPage(n);
      const items = (await page.getTextContent()).items as TextItemLike[];
      let lowest = PAGE_HEIGHT_PT - TOP_MARGIN_PT;
      for (const item of items) {
        const y = item.transform?.[5] ?? 0;
        if (y > BOTTOM_MARGIN_PT && y < PAGE_HEIGHT_PT - TOP_MARGIN_PT) {
          lowest = Math.min(lowest, y);
        }
        const label = /^Figure \d+\.\d+/.exec(item.str.trim())?.[0];
        if (label) captionPages.set(label, n);
      }
      freeBelowMm.push((lowest - BOTTOM_MARGIN_PT) * PT_TO_MM);
    }
    return { destinations, freeBelowMm, captionPages };
  } finally {
    await task.destroy();
  }
}

export interface PrintResult {
  pdf: Uint8Array;
  passes: number;
  fitted: number;
  minScale: number;
}

async function print(page: Page): Promise<Uint8Array> {
  return page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    outline: true,
    tagged: true,
  });
}

function gapsBeforeFigures(
  layout: PdfLayout,
  chapterIds: readonly string[],
): [string, number][] {
  const chapterStarts = new Set(
    chapterIds.map((id) => layout.destinations.get(id)),
  );
  const gaps: [string, number][] = [];
  for (const [label, page] of layout.captionPages) {
    if (page < 2 || chapterStarts.has(page)) continue;
    const free = layout.freeBelowMm[page - 2] ?? 0;
    if (free >= MIN_GAP_MM) gaps.push([label, free]);
  }
  return gaps;
}

async function shrinkFiguresIntoGaps(
  page: Page,
  gaps: [string, number][],
): Promise<number> {
  return page.evaluate((entries) => {
    const mm = 96 / 25.4;
    let changed = 0;
    for (const [label, freeMm] of entries) {
      const figure = [
        ...document.querySelectorAll<HTMLElement>("figure.diagram"),
      ].find((candidate) =>
        candidate
          .querySelector("figcaption")
          ?.textContent?.trim()
          .startsWith(`${label}:`),
      );
      const svg = figure?.querySelector<SVGSVGElement>("svg");
      if (!figure || !svg) continue;
      const heading = figure.previousElementSibling;
      const top = /^H[2-4]$/.test(heading?.tagName ?? "")
        ? (heading?.getBoundingClientRect().top ?? 0) - 7 * mm
        : figure.getBoundingClientRect().top;
      const total = figure.getBoundingClientRect().bottom - top;
      const svgHeight = svg.getBoundingClientRect().height;
      figure.dataset.full ??= String(svgHeight);
      const fullHeight = Number(figure.dataset.full);
      const room = freeMm * mm - (total - svgHeight) - 8 * mm;
      const scale = Number(figure.dataset.scale ?? "1");
      const shrunk = (scale * room) / fullHeight;
      if (shrunk < 0.42 || room < 55 * mm || room >= svgHeight) {
        continue;
      }
      svg.style.maxHeight = `${Math.floor(room / mm)}mm`;
      changed += 1;
    }
    return changed;
  }, gaps);
}

export async function printPdf(
  browser: Browser,
  html: string,
  tocIds: readonly string[],
): Promise<PrintResult> {
  const page = await browser.newPage({
    viewport: { width: CONTENT_WIDTH_PX, height: 1100 },
  });
  await page.emulateMedia({ media: "print" });
  const chapterIds = tocIds.filter((id) => id.startsWith("chapter-"));
  try {
    await serve(page, { "/index.html": html });
    await page.goto(`${ORIGIN}/index.html`, { waitUntil: "load" });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    let previous = "";
    let fitted = 0;
    for (let pass = 1; pass <= MAX_PASSES; pass += 1) {
      const pdf = await print(page);
      const layout = await analyzePdf(pdf, tocIds);
      const missing = tocIds.filter((id) => !layout.destinations.has(id));
      if (missing.length > 0) {
        throw new Error(
          `no PDF destination for ${missing.length} TOC entries: ${missing.slice(0, 5).join(", ")}`,
        );
      }
      const changed = await shrinkFiguresIntoGaps(
        page,
        gapsBeforeFigures(layout, chapterIds),
      );
      fitted += changed;
      const signature = tocIds
        .map((id) => layout.destinations.get(id))
        .join(",");
      if (changed === 0 && signature === previous) {
        const minScale = await page.evaluate(() =>
          Math.min(
            ...[
              ...document.querySelectorAll<HTMLElement>("figure.diagram"),
            ].map((figure) => {
              const svg = figure.querySelector("svg");
              const height = svg?.getBoundingClientRect().height ?? 0;
              const full = Number(figure.dataset.full ?? height) || 1;
              return (Number(figure.dataset.scale ?? "1") * height) / full;
            }),
          ),
        );
        return { pdf, passes: pass, fitted, minScale };
      }
      previous = changed === 0 ? signature : "";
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
        [...layout.destinations.entries()],
      );
    }
    throw new Error(`page layout did not settle after ${MAX_PASSES} passes`);
  } finally {
    await page.close();
  }
}
