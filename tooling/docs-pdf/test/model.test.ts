import { describe, expect, it } from "vitest";
import { parseChapter } from "../src/chapters.ts";
import { checkDocument } from "../src/check.ts";
import { alternateOrientation, fitScale } from "../src/mermaid.ts";
import { createMarkdown, githubSlug, parseDocument } from "../src/model.ts";

function chapter(file: string, number: number, title: string, body: string) {
  const text = `---\ntitle: "${title}"\nchapter: ${number}\nsummary: "Plain summary."\n---\n${body}`;
  return parseChapter(file, `/docs/pdf/src/${file}`, text);
}

const fence = (code: string) =>
  `\n\`\`\`mermaid\n${code}\n\`\`\`\n\n*Figure 9.9: Caption.*\n`;

function sampleChapters(citation: string) {
  return [
    chapter(
      "00-cover.md",
      0,
      "Cover",
      `# App for iPhone\n${fence("flowchart TB\n  A --> B")}`,
    ),
    chapter(
      "01-timeline.md",
      1,
      "Timeline",
      `# 1 Timeline\n${fence("timeline\n  title T")}\nSee [S1](${citation}), as of 2026-12-09.\n`,
    ),
    chapter(
      "99-sources.md",
      99,
      "Sources",
      `# 99 Sources\n${fence('pie\n  "a" : 1')}\n| ID | Title |\n|---|---|\n| <a id="s1"></a>S1 | One |\n`,
    ),
  ];
}

describe("parseDocument", () => {
  it("rewrites citations into in-document anchors", () => {
    const model = parseDocument(
      createMarkdown(),
      sampleChapters("99-sources.md#s1"),
    );
    expect(model.problems).toEqual([]);
    const link = model.chapters[1]?.links[0];
    expect(link?.token.attrGet("href")).toBe("#s1");
    expect(link?.token.attrGet("class")).toBe("cite");
  });

  it("reports a broken citation with file and line", () => {
    const model = parseDocument(
      createMarkdown(),
      sampleChapters("99-sources.md#s7"),
    );
    expect(model.problems).toHaveLength(1);
    expect(model.problems[0]).toMatchObject({
      file: "01-timeline.md",
      line: 15,
    });
  });

  it("records mermaid diagrams with their source line", () => {
    const model = parseDocument(
      createMarkdown(),
      sampleChapters("99-sources.md#s1"),
    );
    expect(model.diagrams.map((d) => [d.file, d.line, d.kind])).toEqual([
      ["00-cover.md", 8, "flowchart"],
      ["01-timeline.md", 8, "timeline"],
      ["99-sources.md", 8, "pie"],
    ]);
  });
});

describe("checkDocument", () => {
  it("passes a well-formed document and counts as-of marks", () => {
    const model = parseDocument(
      createMarkdown(),
      sampleChapters("99-sources.md#s1"),
    );
    const { problems, stats } = checkDocument(model);
    expect(problems).toEqual([]);
    expect(stats.asOfMarks).toBe(1);
    expect(stats.citations).toBe(1);
  });

  it("fails on a diagram without a caption", () => {
    const chapters = sampleChapters("99-sources.md#s1").map((entry) =>
      entry.number === 0
        ? { ...entry, body: entry.body.replace("*Figure 9.9: Caption.*", "") }
        : entry,
    );
    const { problems } = checkDocument(
      parseDocument(createMarkdown(), chapters),
    );
    expect(problems).toContainEqual({
      file: "00-cover.md",
      line: 8,
      message: 'diagram has no "*Figure N.M: …*" caption right after it',
    });
  });

  it("fails on a source that is never cited", () => {
    const chapters = sampleChapters("99-sources.md#s1").map((entry) =>
      entry.number === 99
        ? { ...entry, body: `${entry.body}| <a id="s2"></a>S2 | Two |\n` }
        : entry,
    );
    const { problems } = checkDocument(
      parseDocument(createMarkdown(), chapters),
    );
    expect(problems.map((p) => p.message)).toContain(
      "source S2 is never cited; cite it or remove it and renumber",
    );
  });

  it("requires the timeline to open chapter 1", () => {
    const chapters = sampleChapters("99-sources.md#s1");
    const fixed = chapters.map((entry) =>
      entry.number === 1
        ? { ...entry, body: entry.body.replace("timeline", "pie") }
        : entry,
    );
    const { problems } = checkDocument(parseDocument(createMarkdown(), fixed));
    expect(problems.map((p) => p.message)).toContain(
      "the document must open with a timeline diagram in chapter 1",
    );
  });
});

describe("helpers", () => {
  it("slugs headings like GitHub", () => {
    expect(githubSlug("3.4 Authentication")).toBe("34-authentication");
  });

  it("offers a sideways layout only for top-down flowcharts and timelines", () => {
    expect(alternateOrientation("flowchart TB\n  A --> B")).toBe(
      "flowchart LR\n  A --> B",
    );
    expect(alternateOrientation("timeline\n  title T")).toBe(
      "timeline TD\n  title T",
    );
    expect(
      alternateOrientation("sequenceDiagram\n  A->>B: hi"),
    ).toBeUndefined();
  });

  it("computes the print scale from the viewBox", () => {
    expect(fitScale('<svg viewBox="0 0 320 200">')).toBe(1);
    expect(fitScale('<svg viewBox="0 0 1280 200">')).toBe(0.5);
  });
});
