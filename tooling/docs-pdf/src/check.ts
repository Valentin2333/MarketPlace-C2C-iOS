import path from "node:path";
import {
  type Chapter,
  COVER_CHAPTER,
  isNumberedChapter,
  SOURCES_CHAPTER,
} from "./chapters.ts";
import type { DocModel } from "./model.ts";
import { repoRoot } from "./paths.ts";
import type { Problem } from "./problems.ts";

export const DIAGRAM_KINDS = new Set([
  "flowchart",
  "graph",
  "sequenceDiagram",
  "stateDiagram-v2",
  "gantt",
  "timeline",
  "quadrantChart",
  "pie",
]);

export interface CheckStats {
  chapters: number;
  diagrams: number;
  citations: number;
  sources: number;
  unusedSources: string[];
  screenshots: number;
  screenshotsPresent: number;
  asOfMarks: number;
  links: number;
}

export interface CheckResult {
  problems: Problem[];
  stats: CheckStats;
}

const SCREENS_DIR = path.join(repoRoot, "docs", "assets", "screens");

function sourceLine(chapter: Chapter | undefined, id: string): number {
  if (!chapter) return 1;
  const at = chapter.body.indexOf(`id="${id}"`);
  if (at === -1) return 1;
  return chapter.bodyLineOffset + chapter.body.slice(0, at).split("\n").length;
}

export function checkDocument(model: DocModel): CheckResult {
  const problems: Problem[] = [...model.problems];
  const chapters = model.chapters;

  const numbers = new Map<number, string>();
  for (const { chapter } of chapters) {
    const other = numbers.get(chapter.number);
    if (other) {
      problems.push({
        file: chapter.file,
        line: 1,
        message: `chapter number ${chapter.number} is also used by ${other}`,
      });
    }
    numbers.set(chapter.number, chapter.file);
  }

  const fileOrder = chapters.map(({ chapter }) => chapter.file);
  const sortedFiles = [...fileOrder].sort();
  if (fileOrder.join() !== sortedFiles.join()) {
    problems.push({
      file: chapters[0]?.chapter.file ?? "",
      line: 1,
      message: "chapter numbers do not follow the file-name order",
    });
  }

  for (const entry of chapters) {
    const { chapter } = entry;
    const h1s = entry.headings.filter((heading) => heading.level === 1);
    if (h1s.length !== 1) {
      problems.push({
        file: chapter.file,
        line: h1s[1]?.line ?? 1,
        message: `expected exactly one "# " chapter heading, found ${h1s.length}`,
      });
    }
    const h1 = h1s[0];
    if (h1 && chapter.number !== COVER_CHAPTER) {
      const expected = `${chapter.number} ${chapter.title}`;
      if (h1.text !== expected) {
        problems.push({
          file: chapter.file,
          line: h1.line,
          message: `chapter heading "${h1.text}" does not match front matter "${expected}"`,
        });
      }
    }
    if (chapter.summary.trim() === "") {
      problems.push({
        file: chapter.file,
        line: 1,
        message: "summary box is empty",
      });
    }
    if (/[*_`[\]]/.test(chapter.summary)) {
      problems.push({
        file: chapter.file,
        line: 1,
        message: "summary must be plain text without Markdown",
      });
    }
    if (entry.diagrams.length === 0) {
      problems.push({
        file: chapter.file,
        line: 1,
        message: "chapter has no Mermaid diagram",
      });
    }
    for (const diagram of entry.diagrams) {
      if (!DIAGRAM_KINDS.has(diagram.kind)) {
        problems.push({
          file: diagram.file,
          line: diagram.line,
          message: `unsupported diagram type "${diagram.kind}"`,
        });
      }
    }
    entry.tokens.forEach((token, index) => {
      if (token.type !== "fence" || token.info.trim() !== "mermaid") return;
      const caption = entry.tokens[index + 2]?.content.trim() ?? "";
      if (!/^[*_]Figure \d+\.\d+:/.test(caption)) {
        problems.push({
          file: chapter.file,
          line: chapter.bodyLineOffset + (token.map?.[0] ?? 0) + 1,
          message: 'diagram has no "*Figure N.M: …*" caption right after it',
        });
      }
    });
    for (const shot of entry.screenshots) {
      const inScreens =
        path.dirname(shot.absolutePath) === SCREENS_DIR &&
        shot.absolutePath.endsWith(".png");
      if (!inScreens) {
        problems.push({
          file: shot.file,
          line: shot.line,
          message: `image "${shot.src}" must be a .png in docs/assets/screens`,
        });
      }
    }
  }

  const first = chapters[0]?.chapter;
  if (first?.number !== COVER_CHAPTER) {
    problems.push({
      file: first?.file ?? "",
      line: 1,
      message: "the document must start with the cover (chapter 0)",
    });
  }
  const opening = chapters.find(({ chapter }) => isNumberedChapter(chapter));
  if (opening?.chapter.number !== 1) {
    problems.push({
      file: opening?.chapter.file ?? "",
      line: 1,
      message: "chapter 1 must be the first chapter after the cover",
    });
  } else if (opening.diagrams[0]?.kind !== "timeline") {
    problems.push({
      file: opening.chapter.file,
      line: opening.diagrams[0]?.line ?? 1,
      message: "the document must open with a timeline diagram in chapter 1",
    });
  }

  const sourcesEntry = chapters.find(
    ({ chapter }) => chapter.number === SOURCES_CHAPTER,
  );
  const sourceIds = [...(sourcesEntry?.anchors.keys() ?? [])].filter((id) =>
    /^s\d+$/.test(id),
  );
  const cited = new Set<string>();
  let citations = 0;
  for (const entry of chapters) {
    for (const link of entry.links) {
      const match = /#(s\d+)$/.exec(link.href);
      if (match?.[1] && link.href.startsWith("99-sources.md")) {
        cited.add(match[1]);
        citations += 1;
      }
    }
  }

  const sourcesFile = sourcesEntry?.chapter.file ?? "99-sources.md";
  for (const id of sourceIds) {
    if (!cited.has(id)) {
      problems.push({
        file: sourcesFile,
        line: sourceLine(sourcesEntry?.chapter, id),
        message: `source ${id.toUpperCase()} is never cited; cite it or remove it and renumber`,
      });
    }
  }
  const expected = sourceIds.map((_id, index) => `s${index + 1}`);
  if (sourceIds.join() !== expected.join()) {
    problems.push({
      file: sourcesFile,
      line: 1,
      message: "source ids must run S1, S2, … without gaps, in order",
    });
  }

  const allShots = chapters.flatMap((entry) => entry.screenshots);
  return {
    problems,
    stats: {
      chapters: chapters.length,
      diagrams: model.diagrams.length,
      citations,
      sources: sourceIds.length,
      unusedSources: sourceIds.filter((id) => !cited.has(id)),
      screenshots: allShots.length,
      screenshotsPresent: allShots.filter((shot) => shot.exists).length,
      asOfMarks: chapters.reduce((sum, entry) => sum + entry.asOfCount, 0),
      links: chapters.reduce((sum, entry) => sum + entry.links.length, 0),
    },
  };
}
