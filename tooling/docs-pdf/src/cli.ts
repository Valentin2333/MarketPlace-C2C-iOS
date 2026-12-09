import { performance } from "node:perf_hooks";
import { loadChapters } from "./chapters.ts";
import { checkDocument } from "./check.ts";
import { createMarkdown, parseDocument } from "./model.ts";
import { sourceDir } from "./paths.ts";
import { DocsBuildError, formatProblem } from "./problems.ts";

function runCheck(): void {
  const started = performance.now();
  const model = parseDocument(createMarkdown(), loadChapters(sourceDir));
  const { problems, stats } = checkDocument(model);
  if (problems.length > 0) throw new DocsBuildError(problems);
  const seconds = ((performance.now() - started) / 1000).toFixed(2);
  console.log(
    [
      `docs:pdf:check passed in ${seconds}s`,
      `  chapters ${stats.chapters}, diagrams ${stats.diagrams}, links ${stats.links}`,
      `  citations ${stats.citations} to ${stats.sources} sources (${stats.unusedSources.length} never cited)`,
      `  screenshots ${stats.screenshotsPresent}/${stats.screenshots} present, "as of" marks ${stats.asOfMarks}`,
    ].join("\n"),
  );
  if (stats.unusedSources.length > 0) {
    console.log(`  never cited: ${stats.unusedSources.join(", ")}`);
  }
}

async function main(command: string | undefined): Promise<void> {
  if (command === "check") return runCheck();
  if (command === "build") {
    const { buildPdf } = await import("./build.ts");
    return buildPdf();
  }
  throw new Error(`unknown command "${command}", expected build or check`);
}

try {
  await main(process.argv[2]);
} catch (error) {
  if (error instanceof DocsBuildError) {
    for (const problem of error.problems) console.error(formatProblem(problem));
    console.error(`\n${error.message}`);
  } else {
    console.error(error);
  }
  process.exitCode = 1;
}
