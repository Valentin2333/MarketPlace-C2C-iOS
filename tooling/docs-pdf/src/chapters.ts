import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { DocsBuildError, type Problem } from "./problems.ts";

const frontMatterSchema = z.object({
  title: z.string().min(1),
  chapter: z.number().int().nonnegative(),
  summary: z.string().min(1),
});

export interface Chapter {
  file: string;
  absolutePath: string;
  number: number;
  title: string;
  summary: string;
  body: string;
  bodyLineOffset: number;
}

export const COVER_CHAPTER = 0;
export const GLOSSARY_CHAPTER = 90;
export const SOURCES_CHAPTER = 99;

export function isNumberedChapter(chapter: Chapter): boolean {
  return chapter.number >= 1 && chapter.number < GLOSSARY_CHAPTER;
}

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/;

export function parseChapter(file: string, absolutePath: string, text: string) {
  const match = FRONT_MATTER.exec(text);
  if (!match) {
    throw new DocsBuildError([
      { file, line: 1, message: "missing YAML front matter" },
    ]);
  }
  const parsed = frontMatterSchema.safeParse(parseYaml(match[1] ?? ""));
  if (!parsed.success) {
    throw new DocsBuildError(
      parsed.error.issues.map((issue) => ({
        file,
        line: 1,
        message: `front matter: ${issue.path.join(".") || "root"} ${issue.message}`,
      })),
    );
  }
  const frontMatter = match[0];
  return {
    file,
    absolutePath,
    number: parsed.data.chapter,
    title: parsed.data.title,
    summary: parsed.data.summary,
    body: text.slice(frontMatter.length),
    bodyLineOffset: frontMatter.split("\n").length - 1,
  } satisfies Chapter;
}

export function loadChapters(dir: string): Chapter[] {
  const files = readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort();
  const problems: Problem[] = [];
  const chapters: Chapter[] = [];
  for (const file of files) {
    const absolutePath = path.join(dir, file);
    const text = readFileSync(absolutePath, "utf8").replace(/\r\n/g, "\n");
    try {
      chapters.push(parseChapter(file, absolutePath, text));
    } catch (error) {
      if (error instanceof DocsBuildError) problems.push(...error.problems);
      else throw error;
    }
  }
  if (problems.length > 0) throw new DocsBuildError(problems);
  return chapters.sort((a, b) => a.number - b.number);
}
