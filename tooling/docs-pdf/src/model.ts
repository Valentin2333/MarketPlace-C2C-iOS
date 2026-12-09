import { existsSync } from "node:fs";
import path from "node:path";
import markdownIt, { type MarkdownIt, type Token } from "markdown-it";
import type { Chapter } from "./chapters.ts";
import type { Problem } from "./problems.ts";

export interface Heading {
  level: number;
  text: string;
  id: string;
  line: number;
}

export interface Diagram {
  index: number;
  file: string;
  line: number;
  kind: string;
  code: string;
}

export interface Screenshot {
  file: string;
  line: number;
  alt: string;
  src: string;
  absolutePath: string;
  exists: boolean;
}

export interface LinkRef {
  file: string;
  line: number;
  href: string;
  token: Token;
}

export interface ParsedChapter {
  chapter: Chapter;
  tokens: Token[];
  headings: Heading[];
  anchors: Map<string, string>;
  diagrams: Diagram[];
  screenshots: Screenshot[];
  links: LinkRef[];
  asOfCount: number;
}

export interface DocModel {
  chapters: ParsedChapter[];
  diagrams: Diagram[];
  problems: Problem[];
}

export const AS_OF = /as of \d{4}-\d{2}-\d{2}/g;
const HTML_ANCHOR = /<a\s+id="([^"]+)"\s*>/g;
const EXTERNAL = /^(?:https?:|mailto:)/i;

export function createMarkdown(): MarkdownIt {
  return markdownIt({ html: true, linkify: true, typographer: false });
}

export function githubSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

export function chapterId(chapter: Chapter): string {
  return `chapter-${chapter.number}`;
}

function inlineText(token: Token | undefined): string {
  if (!token?.children) return token?.content ?? "";
  return token.children
    .filter((child) => child.type === "text" || child.type === "code_inline")
    .map((child) => child.content)
    .join("");
}

function lineOf(chapter: Chapter, token: Token | undefined): number {
  return chapter.bodyLineOffset + (token?.map?.[0] ?? 0) + 1;
}

export function parseDocument(
  md: MarkdownIt,
  chapters: readonly Chapter[],
): DocModel {
  const problems: Problem[] = [];
  const diagrams: Diagram[] = [];
  const parsed = chapters.map((chapter) => {
    const tokens = md.parse(chapter.body, {});
    const result: ParsedChapter = {
      chapter,
      tokens,
      headings: [],
      anchors: new Map(),
      diagrams: [],
      screenshots: [],
      links: [],
      asOfCount: 0,
    };
    const seen = new Map<string, number>();
    let blockToken: Token | undefined;

    tokens.forEach((token, index) => {
      if (token.map) blockToken = token;
      if (token.type === "heading_open") {
        const level = Number(token.tag.slice(1));
        const text = inlineText(tokens[index + 1]);
        const slug = githubSlug(text);
        const count = seen.get(slug) ?? 0;
        seen.set(slug, count + 1);
        const key = count === 0 ? slug : `${slug}-${count}`;
        const id =
          level === 1 ? chapterId(chapter) : `c${chapter.number}-${key}`;
        token.attrSet("id", id);
        result.anchors.set(key, id);
        result.headings.push({ level, text, id, line: lineOf(chapter, token) });
      }
      if (token.type === "fence") {
        const lang = token.info.trim().split(/\s+/)[0] ?? "";
        if (lang === "mermaid") {
          const kind = token.content.trim().split(/\s+/)[0] ?? "";
          const diagram: Diagram = {
            index: diagrams.length,
            file: chapter.file,
            line: lineOf(chapter, token),
            kind,
            code: token.content,
          };
          token.meta = { ...token.meta, diagram: diagram.index };
          diagrams.push(diagram);
          result.diagrams.push(diagram);
        }
      }
      const inlineChildren =
        token.type === "inline" ? (token.children ?? []) : [];
      const htmlSources =
        token.type === "html_block"
          ? [token.content]
          : inlineChildren
              .filter((child) => child.type === "html_inline")
              .map((child) => child.content);
      for (const html of htmlSources) {
        for (const match of html.matchAll(HTML_ANCHOR)) {
          const id = match[1] ?? "";
          result.anchors.set(id, id);
        }
      }
      for (const child of inlineChildren) {
        if (child.type === "text") {
          result.asOfCount += child.content.match(AS_OF)?.length ?? 0;
        }
        if (child.type === "link_open" && child.markup !== "linkify") {
          const href = String(child.attrGet("href") ?? "");
          result.links.push({
            file: chapter.file,
            line: lineOf(chapter, blockToken),
            href,
            token: child,
          });
        }
        if (child.type === "image") {
          const src = String(child.attrGet("src") ?? "");
          const absolutePath = path.resolve(
            path.dirname(chapter.absolutePath),
            decodeURIComponent(src),
          );
          const screenshot: Screenshot = {
            file: chapter.file,
            line: lineOf(chapter, blockToken),
            alt: child.content,
            src,
            absolutePath,
            exists: existsSync(absolutePath),
          };
          child.meta = { ...child.meta, screenshot };
          result.screenshots.push(screenshot);
        }
      }
    });
    return result;
  });

  resolveLinks(parsed, problems);
  return { chapters: parsed, diagrams, problems };
}

function resolveLinks(chapters: ParsedChapter[], problems: Problem[]): void {
  const byFile = new Map(chapters.map((entry) => [entry.chapter.file, entry]));
  const globalIds = new Map<string, string>();
  for (const entry of chapters) {
    for (const [key, id] of entry.anchors) {
      if (key !== id) continue;
      const owner = globalIds.get(id);
      if (owner) {
        problems.push({
          file: entry.chapter.file,
          line: 1,
          message: `anchor id "${id}" is also defined in ${owner}`,
        });
      }
      globalIds.set(id, entry.chapter.file);
    }
  }

  for (const entry of chapters) {
    for (const link of entry.links) {
      const { href } = link;
      if (EXTERNAL.test(href)) {
        link.token.attrSet("class", "external");
        continue;
      }
      const hashIndex = href.indexOf("#");
      const filePart = hashIndex === -1 ? href : href.slice(0, hashIndex);
      const fragment = hashIndex === -1 ? "" : href.slice(hashIndex + 1);
      const target = filePart === "" ? entry : byFile.get(filePart);
      if (!target) {
        problems.push({
          file: link.file,
          line: link.line,
          message: `broken link "${href}": ${filePart} is not a chapter in docs/pdf/src`,
        });
        continue;
      }
      const id =
        fragment === ""
          ? chapterId(target.chapter)
          : target.anchors.get(decodeURIComponent(fragment));
      if (!id) {
        const what = /^s\d+$/.test(fragment) ? "citation" : "anchor";
        problems.push({
          file: link.file,
          line: link.line,
          message: `broken ${what} "${href}": no "#${fragment}" in ${target.chapter.file}`,
        });
        continue;
      }
      link.token.attrSet("href", `#${id}`);
      if (/^s\d+$/.test(id)) link.token.attrSet("class", "cite");
    }
  }
}
