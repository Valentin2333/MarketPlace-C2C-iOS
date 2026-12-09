import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { isNumberedChapter, loadChapters } from "./chapters.ts";
import { chapterId, createMarkdown, parseDocument } from "./model.ts";
import { docsPdfDir, sourceDir, verifyDir } from "./paths.ts";
import { launchBrowser, serve } from "./pdf.ts";
import { ORIGIN } from "./render.ts";

interface TextItemLike {
  str: string;
}

interface StructNode {
  role?: string;
  children?: StructNode[];
}

const PDFJS_DIR = path.dirname(
  fileURLToPath(import.meta.resolve("pdfjs-dist/build/pdf.mjs")),
);

function findPdf(): string {
  const file = readdirSync(docsPdfDir).find((name) =>
    name.endsWith("-iOS-Technical-Documentation.pdf"),
  );
  if (!file) throw new Error("no PDF in docs/pdf, run pnpm docs:pdf first");
  return path.join(docsPdfDir, file);
}

function countRole(node: StructNode | null | undefined, role: string): number {
  if (!node) return 0;
  const own = node.role === role ? 1 : 0;
  return (
    own +
    (node.children ?? []).reduce(
      (sum, child) => sum + countRole(child, role),
      0,
    )
  );
}

async function renderPages(
  pdf: Uint8Array,
  pages: readonly number[],
): Promise<string[]> {
  mkdirSync(verifyDir, { recursive: true });
  const browser = await launchBrowser();
  const outputs: string[] = [];
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    const viewer = `<!doctype html><html><body style="margin:0;background:#888">
<script type="module">
import * as pdfjs from "${ORIGIN}/pdfjs/pdf.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = "${ORIGIN}/pdfjs/pdf.worker.mjs";
const doc = await pdfjs.getDocument({ url: "${ORIGIN}/doc.pdf" }).promise;
for (const n of ${JSON.stringify(pages)}) {
  const p = await doc.getPage(n);
  const viewport = p.getViewport({ scale: 1.6 });
  const canvas = document.createElement("canvas");
  canvas.id = "page-" + n;
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  canvas.style.display = "block";
  canvas.style.marginBottom = "8px";
  document.body.append(canvas);
  await p.render({ canvas, viewport }).promise;
}
document.body.dataset.done = "1";
</script></body></html>`;
    await serve(
      page,
      { "/viewer.html": viewer, "/doc.pdf": pdf },
      (pathname) =>
        pathname.startsWith("/pdfjs/")
          ? path.join(PDFJS_DIR, path.basename(pathname))
          : undefined,
    );
    await page.goto(`${ORIGIN}/viewer.html`);
    await page.waitForSelector("body[data-done]", { timeout: 120_000 });
    for (const n of pages) {
      const file = path.join(
        verifyDir,
        `page-${String(n).padStart(3, "0")}.png`,
      );
      await page.locator(`#page-${n}`).screenshot({ path: file });
      outputs.push(file);
    }
  } finally {
    await browser.close();
  }
  return outputs;
}

async function main(): Promise<void> {
  const file = findPdf();
  const bytes = new Uint8Array(readFileSync(file));
  const model = parseDocument(createMarkdown(), loadChapters(sourceDir));
  const task = getDocument({ data: bytes.slice() });
  const doc = await task.promise;
  const failures: string[] = [];
  const texts: string[] = [];
  let figures = 0;
  for (let n = 1; n <= doc.numPages; n += 1) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    texts.push(
      (content.items as TextItemLike[])
        .map((item) => item.str)
        .join(" ")
        .replace(/\s+/g, " "),
    );
    figures += countRole((await page.getStructTree()) as StructNode, "Figure");
  }

  const tocPages = texts
    .map((text, index) => ({ text, page: index + 1 }))
    .filter(({ text }) => /Contents/.test(text) && /\.{0}\b1\.1\b/.test(text));
  const tocText = texts.slice(1, 6).join(" ");
  if (!/Contents/.test(texts[1] ?? "")) failures.push("page 2 is not Contents");

  for (let n = 2; n <= doc.numPages; n += 1) {
    if (!texts[n - 1]?.includes(`Page ${n} of ${doc.numPages}`)) {
      failures.push(`page ${n} has no "Page ${n} of ${doc.numPages}" footer`);
    }
  }

  const rows: string[] = [];
  for (const { chapter } of model.chapters) {
    if (chapter.number === 0) continue;
    const dest = await doc.getDestination(chapterId(chapter));
    const ref = dest?.[0];
    if (!ref || typeof ref !== "object" || !("num" in ref)) {
      failures.push(`no destination for chapter ${chapter.number}`);
      continue;
    }
    const pageNumber = (await doc.getPageIndex(ref)) + 1;
    const pageText = texts[pageNumber - 1] ?? "";
    if (!pageText.includes(chapter.title)) {
      failures.push(
        `chapter "${chapter.title}" not found on page ${pageNumber}`,
      );
    }
    const label = isNumberedChapter(chapter)
      ? `${chapter.number} ${chapter.title}`
      : chapter.title;
    const tocPattern = new RegExp(
      `${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+${pageNumber}\\b`,
    );
    if (!tocPattern.test(tocText)) {
      failures.push(`TOC does not list "${label}" on page ${pageNumber}`);
    }
    rows.push(`  p${String(pageNumber).padStart(3)}  ${label}`);
  }

  const captions = new Set(texts.join(" ").match(/Figure \d+\.\d+:/g) ?? [])
    .size;
  const svgDiagrams = model.diagrams.length;
  console.log(`${path.basename(file)}: ${doc.numPages} pages`);
  console.log(
    `TOC on pages: ${tocPages.map(({ page }) => page).join(", ") || "2"}`,
  );
  console.log(rows.join("\n"));
  console.log(
    `tagged figures ${figures}, figure captions ${captions}, diagrams in source ${svgDiagrams}`,
  );
  await task.destroy();

  const pick = process.argv
    .slice(2)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  if (pick.length > 0) {
    const files = await renderPages(bytes, pick);
    console.log(`rendered:\n${files.map((f) => `  ${f}`).join("\n")}`);
  }

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  }
}

await main();
