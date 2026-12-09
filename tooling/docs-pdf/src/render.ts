import { readFileSync } from "node:fs";
import path from "node:path";

import type { MarkdownIt, Token } from "markdown-it";
import {
  type Chapter,
  COVER_CHAPTER,
  GLOSSARY_CHAPTER,
  isNumberedChapter,
  SOURCES_CHAPTER,
} from "./chapters.ts";
import type { RenderedDiagram } from "./mermaid.ts";
import {
  AS_OF,
  chapterId,
  type DocModel,
  type Heading,
  type ParsedChapter,
  type Screenshot,
} from "./model.ts";
import { styleFile } from "./paths.ts";

export const ORIGIN = "http://docs.local";
export const TOC_PAGE_PLACEHOLDER = "000";

export interface RenderOptions {
  model: DocModel;
  svgs: readonly RenderedDiagram[];
  highlight: (code: string, lang: string) => string | undefined;
  buildDate: string;
}

export interface TocEntry {
  id: string;
  label: string;
  number: string;
  level: 1 | 2;
}

export interface RenderedDocument {
  html: string;
  toc: TocEntry[];
  appName: string;
  title: string;
}

interface FigureMeta {
  figure?: "diagram" | "shot";
  figureEnd?: boolean;
  caption?: "open" | "close";
  diagram?: number;
  screenshot?: Screenshot;
}

const FONT_STYLESHEETS = [
  "inter/400.css",
  "inter/400-italic.css",
  "inter/500.css",
  "inter/600.css",
  "inter/700.css",
  "jetbrains-mono/400.css",
];

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cssString(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function markAsOf(html: string): string {
  return html.replace(AS_OF, (match) => `<span class="asof">${match}</span>`);
}

function meta(token: Token | undefined): FigureMeta {
  return (token?.meta ?? {}) as FigureMeta;
}

function setMeta(token: Token | undefined, extra: FigureMeta): void {
  if (token) token.meta = { ...token.meta, ...extra };
}

function isCaption(tokens: readonly Token[], index: number): boolean {
  const open = tokens[index];
  const inline = tokens[index + 1];
  return (
    open?.type === "paragraph_open" &&
    inline?.type === "inline" &&
    /^[*_]Figure\s/.test(inline.content.trim())
  );
}

function isImageParagraph(tokens: readonly Token[], index: number): boolean {
  const open = tokens[index];
  const children = tokens[index + 1]?.children ?? [];
  return (
    open?.type === "paragraph_open" &&
    children.length === 1 &&
    children[0]?.type === "image"
  );
}

function markFigures(tokens: Token[]): void {
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const isDiagram =
      token?.type === "fence" && meta(token).diagram !== undefined;
    const isShot = isImageParagraph(tokens, index);
    if (!isDiagram && !isShot) continue;
    setMeta(token, { figure: isDiagram ? "diagram" : "shot" });
    const after = isDiagram ? index + 1 : index + 3;
    const closer = isDiagram ? token : tokens[index + 2];
    if (isCaption(tokens, after)) {
      setMeta(tokens[after], { caption: "open" });
      setMeta(tokens[after + 2], { caption: "close" });
    } else {
      setMeta(closer, { figureEnd: true });
    }
  }
}

function screenshotHtml(shot: Screenshot): string {
  const name = path.basename(shot.absolutePath);
  if (shot.exists) {
    return `<img class="shot-image" src="${ORIGIN}/screens/${encodeURIComponent(name)}" alt="${escapeHtml(shot.alt)}">`;
  }
  return [
    `<span class="shot-placeholder" role="img" aria-label="${escapeHtml(shot.alt)}">`,
    `<span class="shot-notch"></span>`,
    `<span class="shot-label">${escapeHtml(shot.alt)}</span>`,
    `<span class="shot-note">Screenshot to come</span>`,
    `<span class="shot-file">${escapeHtml(name)}</span>`,
    `</span>`,
  ].join("");
}

export function configureRenderer(
  md: MarkdownIt,
  options: RenderOptions,
): void {
  const rules = md.renderer.rules;
  md.options.highlight = (code, lang) => options.highlight(code, lang) ?? "";

  const defaultFence = rules.fence;
  rules.fence = (tokens, index, opts, env, self) => {
    const token = tokens[index];
    const info = meta(token);
    if (token && info.diagram !== undefined) {
      const rendered = options.svgs[info.diagram];
      const kind = token.content.trim().split(/\s+/)[0] ?? "";
      const open = `<figure class="diagram diagram-${escapeHtml(kind)}" data-diagram="${info.diagram}" data-scale="${(rendered?.scale ?? 1).toFixed(3)}">`;
      return `${open}<div class="diagram-canvas">${rendered?.svg ?? ""}</div>${info.figureEnd ? "</figure>" : ""}\n`;
    }
    const html = defaultFence?.(tokens, index, opts, env, self) ?? "";
    return `<div class="code-block">${html}</div>`;
  };

  rules.image = (tokens, index) => {
    const shot = meta(tokens[index]).screenshot;
    return shot ? screenshotHtml(shot) : "";
  };

  rules.paragraph_open = (tokens, index, opts, _env, self) => {
    const info = meta(tokens[index]);
    if (info.figure === "shot") return `<figure class="shot">`;
    if (info.caption === "open") return `<figcaption>`;
    return self.renderToken(tokens, index, opts);
  };

  rules.paragraph_close = (tokens, index, opts, _env, self) => {
    const info = meta(tokens[index]);
    if (info.caption === "close") return `</figcaption></figure>\n`;
    if (info.figureEnd) return `</figure>\n`;
    if (meta(tokens[index - 2]).figure === "shot") return "";
    return self.renderToken(tokens, index, opts);
  };

  rules.text = (tokens, index) =>
    markAsOf(md.utils.escapeHtml(tokens[index]?.content ?? ""));

  const defaultTableOpen = rules.table_open;
  rules.table_open = (tokens, index, opts, env, self) => {
    const html =
      defaultTableOpen?.(tokens, index, opts, env, self) ??
      self.renderToken(tokens, index, opts);
    return `<div class="table-wrap">${html}`;
  };
  rules.table_close = (tokens, index, opts, _env, self) =>
    `${self.renderToken(tokens, index, opts)}</div>`;

  rules.td_open = (tokens, index, opts, _env, self) => {
    const content = tokens[index + 1]?.content.trim() ?? "";
    if (/^[A-Z]{1,4}-?\d+[a-z]?$/.test(content)) {
      tokens[index]?.attrJoin("class", "id-cell");
    }
    return self.renderToken(tokens, index, opts);
  };

  rules.link_open = (tokens, index, opts, _env, self) => {
    const token = tokens[index];
    if (token?.markup === "linkify") token.attrJoin("class", "external");
    return self.renderToken(tokens, index, opts);
  };
}

function withoutChapterHeading(tokens: readonly Token[]): Token[] {
  const start = tokens.findIndex(
    (token) => token.type === "heading_open" && token.tag === "h1",
  );
  if (start === -1) return [...tokens];
  return [...tokens.slice(0, start), ...tokens.slice(start + 3)];
}

function chapterLabel(chapter: Chapter): string {
  if (isNumberedChapter(chapter)) return `Chapter ${chapter.number}`;
  if (chapter.number === GLOSSARY_CHAPTER) return "Reference";
  if (chapter.number === SOURCES_CHAPTER) return "Reference";
  return "";
}

function summaryBox(chapter: Chapter): string {
  return [
    `<aside class="summary">`,
    `<p class="summary-label">In short</p>`,
    `<p class="summary-text">${markAsOf(escapeHtml(chapter.summary.trim()))}</p>`,
    `</aside>`,
  ].join("");
}

function pageName(chapter: Chapter): string {
  return chapter.number === COVER_CHAPTER ? "front" : `ch${chapter.number}`;
}

function runningTitle(chapter: Chapter): string {
  if (chapter.number === COVER_CHAPTER) return "About this document";
  if (isNumberedChapter(chapter)) return `${chapter.number}  ${chapter.title}`;
  return chapter.title;
}

function splitCover(tokens: readonly Token[]): {
  cover: Token[];
  rest: Token[];
} {
  const h2Indexes = tokens
    .map((token, index) => ({ token, index }))
    .filter(({ token }) => token.type === "heading_open" && token.tag === "h2")
    .map(({ index }) => index);
  const split = h2Indexes[1] ?? tokens.length;
  return { cover: tokens.slice(0, split), rest: tokens.slice(split) };
}

function coverHtml(md: MarkdownIt, tokens: Token[], buildDate: string): string {
  const body = md.renderer.render(tokens, md.options, {});
  return [
    `<section class="cover" id="cover">`,
    `<div class="cover-band"><span class="cover-kicker">Technical documentation</span></div>`,
    `<div class="cover-body">${body}</div>`,
    `<p class="cover-foot">Built ${escapeHtml(buildDate)} from <code>docs/pdf/src</code> with <code>pnpm docs:pdf</code></p>`,
    `</section>`,
  ].join("\n");
}

function tocHtml(toc: readonly TocEntry[]): string {
  const items = toc
    .map(
      (entry) =>
        `<li class="toc-${entry.level}"><a href="#${entry.id}" data-target="${entry.id}"><span class="toc-num">${escapeHtml(entry.number)}</span><span class="toc-title">${escapeHtml(entry.label)}</span><span class="toc-leader"></span><span class="toc-page">${TOC_PAGE_PLACEHOLDER}</span></a></li>`,
    )
    .join("\n");
  return `<nav class="toc" id="contents"><h1 class="toc-heading">Contents</h1><ol>${items}</ol></nav>`;
}

function buildToc(chapters: readonly ParsedChapter[]): TocEntry[] {
  const toc: TocEntry[] = [];
  for (const { chapter, headings } of chapters) {
    const h2s = headings.filter((heading) => heading.level === 2);
    if (chapter.number === COVER_CHAPTER) {
      for (const heading of h2s.slice(1)) {
        toc.push({ id: heading.id, label: heading.text, number: "", level: 1 });
      }
      continue;
    }
    toc.push({
      id: chapterId(chapter),
      label: chapter.title,
      number: isNumberedChapter(chapter) ? String(chapter.number) : "",
      level: 1,
    });
    for (const heading of h2s) toc.push(sectionEntry(heading));
  }
  return toc;
}

function sectionEntry(heading: Heading): TocEntry {
  const match = /^(\d+(?:\.\d+)+)\s+(.*)$/.exec(heading.text);
  return {
    id: heading.id,
    label: match?.[2] ?? heading.text,
    number: match?.[1] ?? "",
    level: 2,
  };
}

function pageRules(chapters: readonly ParsedChapter[]): string {
  return chapters
    .map(({ chapter }) => {
      const name = pageName(chapter);
      return `.page-${name} { page: ${name}; }\n@page ${name} { @top-right { content: ${cssString(runningTitle(chapter))}; } }`;
    })
    .join("\n");
}

export function appNameFrom(chapters: readonly ParsedChapter[]): string {
  const cover = chapters.find(({ chapter }) => chapter.number === 0);
  const h1 = cover?.headings.find((heading) => heading.level === 1)?.text ?? "";
  const match = /^([A-Za-z][\w-]*)\s+for\s+iPhone\b/.exec(h1);
  return match?.[1] ?? "MarketPlace";
}

export function renderDocument(
  md: MarkdownIt,
  options: RenderOptions,
): RenderedDocument {
  const { model, buildDate } = options;
  configureRenderer(md, options);
  const coverEntry = model.chapters.find(
    ({ chapter }) => chapter.number === COVER_CHAPTER,
  );
  const coverTitle = coverEntry?.chapter.title ?? "Technical documentation";
  const appName = appNameFrom(model.chapters);
  const toc = buildToc(model.chapters);
  const sections: string[] = [];

  for (const entry of model.chapters) {
    const tokens = [...entry.tokens];
    markFigures(tokens);
    const { chapter } = entry;
    if (chapter.number === COVER_CHAPTER) {
      const { cover, rest } = splitCover(tokens);
      sections.push(coverHtml(md, cover, buildDate));
      sections.push(tocHtml(toc));
      sections.push(
        [
          `<section class="chapter front page-front" id="about">`,
          summaryBox(chapter),
          md.renderer.render(rest, md.options, {}),
          `</section>`,
        ].join("\n"),
      );
      continue;
    }
    const label = chapterLabel(chapter);
    const number = isNumberedChapter(chapter)
      ? `<span class="chapter-num">${chapter.number}</span> `
      : "";
    sections.push(
      [
        `<section class="chapter page-${pageName(chapter)}" data-chapter="${chapter.number}">`,
        `<header class="chapter-head">`,
        label ? `<p class="chapter-label">${escapeHtml(label)}</p>` : "",
        `<h1 id="${chapterId(chapter)}">${number}${escapeHtml(chapter.title)}</h1>`,
        `</header>`,
        summaryBox(chapter),
        md.renderer.render(withoutChapterHeading(tokens), md.options, {}),
        `</section>`,
      ].join("\n"),
    );
  }

  const fonts = FONT_STYLESHEETS.map(
    (sheet) => `<link rel="stylesheet" href="${ORIGIN}/fonts/${sheet}">`,
  ).join("\n");
  const css = readFileSync(styleFile, "utf8");
  const header = `@page { @top-left { content: ${cssString(coverTitle)}; } }`;
  const html = [
    `<!doctype html>`,
    `<html lang="en">`,
    `<head>`,
    `<meta charset="utf-8">`,
    `<title>${escapeHtml(coverTitle)}</title>`,
    fonts,
    `<style>${css}\n${header}\n${pageRules(model.chapters)}</style>`,
    `</head>`,
    `<body>`,
    ...sections,
    `</body>`,
    `</html>`,
  ].join("\n");
  return { html, toc, appName, title: coverTitle };
}
