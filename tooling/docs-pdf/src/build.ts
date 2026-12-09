import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { loadChapters } from "./chapters.ts";
import { checkDocument } from "./check.ts";
import { createHighlight } from "./highlight.ts";
import { renderDiagrams } from "./mermaid.ts";
import { createMarkdown, parseDocument } from "./model.ts";
import { buildDir, docsPdfDir, pdfFileName, sourceDir } from "./paths.ts";
import { launchBrowser, printPdf } from "./pdf.ts";
import { DocsBuildError } from "./problems.ts";
import { renderDocument } from "./render.ts";

const SMALL_DIAGRAM = 0.6;

function seconds(since: number): string {
  return `${((performance.now() - since) / 1000).toFixed(1)}s`;
}

export async function buildPdf(): Promise<void> {
  const started = performance.now();
  const md = createMarkdown();
  const model = parseDocument(md, loadChapters(sourceDir));
  const { problems, stats } = checkDocument(model);
  if (problems.length > 0) throw new DocsBuildError(problems);
  console.log(
    `checked ${stats.chapters} chapters, ${stats.diagrams} diagrams, ${stats.citations} citations`,
  );

  const diagramsStarted = performance.now();
  const diagrams = await renderDiagrams(model.diagrams);
  console.log(
    `diagrams: ${diagrams.stats.rendered} rendered, ${diagrams.stats.cached} from cache, ${diagrams.stats.reoriented} turned to fit the page (${seconds(diagramsStarted)})`,
  );
  model.diagrams.forEach((diagram, index) => {
    const scale = diagrams.svgs[index]?.scale ?? 1;
    if (scale < SMALL_DIAGRAM) {
      console.warn(
        `  note: docs/pdf/src/${diagram.file}:${diagram.line} ${diagram.kind} prints at ${Math.round(scale * 100)}% (consider splitting it)`,
      );
    }
  });

  const document = renderDocument(md, {
    model,
    svgs: diagrams.svgs,
    highlight: await createHighlight(),
    buildDate: new Date().toLocaleDateString("sv-SE"),
  });
  mkdirSync(buildDir, { recursive: true });
  writeFileSync(path.join(buildDir, "index.html"), document.html);

  const printStarted = performance.now();
  const browser = await launchBrowser();
  try {
    const { pdf, passes, fitted, minScale } = await printPdf(
      browser,
      document.html,
      document.toc.map((entry) => entry.id),
    );
    const output = path.join(docsPdfDir, pdfFileName(document.appName));
    writeFileSync(output, pdf);
    console.log(
      `printed in ${passes} passes, ${fitted} diagrams shrunk into page gaps, smallest diagram at ${Math.round(minScale * 100)}% (${seconds(printStarted)}): ${path.relative(process.cwd(), output)}`,
    );
  } finally {
    await browser.close();
  }
  console.log(`docs:pdf done in ${seconds(started)}`);
}
