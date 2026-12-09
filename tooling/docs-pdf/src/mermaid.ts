import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { renderMermaid } from "@mermaid-js/mermaid-cli";
import { chromium } from "playwright";
import puppeteer, { type Browser } from "puppeteer";
import { z } from "zod";
import type { Diagram } from "./model.ts";
import { mermaidCacheDir } from "./paths.ts";
import { DocsBuildError, type Problem } from "./problems.ts";
import { mermaidConfig } from "./theme.ts";

const cliPackageJson = new URL(
  "../package.json",
  import.meta.resolve("@mermaid-js/mermaid-cli"),
);
const cliVersion = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(cliPackageJson, "utf8"))).version;

const CONCURRENCY = 6;
const VIEWPORT = { width: 700, height: 1000, deviceScaleFactor: 1 };
const FONT_CSS = ["400", "500", "600"].map((weight) => ({
  cssUrl: new URL(import.meta.resolve(`@fontsource/inter/${weight}.css`)),
  allowParentDirectoryLevel: 0,
}));

export const MAX_WIDTH_PX = 640;
export const MAX_HEIGHT_PX = 870;
const REORIENT_BELOW = 0.75;
const REORIENT_GAIN = 1.15;

export interface RenderedDiagram {
  id: string;
  svg: string;
  scale: number;
  reoriented: boolean;
}

export interface DiagramRenderStats {
  rendered: number;
  cached: number;
  reoriented: number;
}

export function diagramHash(code: string): string {
  return createHash("sha256")
    .update(JSON.stringify({ cliVersion, mermaidConfig, VIEWPORT, code }))
    .digest("hex")
    .slice(0, 16);
}

export function alternateOrientation(code: string): string | undefined {
  const lines = code.split("\n");
  const index = lines.findIndex((line) => line.trim() !== "");
  const header = lines[index]?.trim() ?? "";
  let replacement: string | undefined;
  if (/^(?:flowchart|graph)\s+(?:TB|TD)$/.test(header)) {
    replacement = "flowchart LR";
  } else if (header === "timeline") {
    replacement = "timeline TD";
  }
  if (!replacement) return undefined;
  lines[index] = (lines[index] ?? "").replace(header, replacement);
  return lines.join("\n");
}

export function svgSize(svg: string): { width: number; height: number } {
  const box = /viewBox="([^"]+)"/
    .exec(svg)?.[1]
    ?.trim()
    .split(/[\s,]+/);
  return { width: Number(box?.[2] ?? 0), height: Number(box?.[3] ?? 0) };
}

export function fitScale(svg: string): number {
  const { width, height } = svgSize(svg);
  if (width <= 0 || height <= 0) return 1;
  return Math.min(1, MAX_WIDTH_PX / width, MAX_HEIGHT_PX / height);
}

function cachePath(hash: string): string {
  return path.join(mermaidCacheDir, `${hash}.svg`);
}

async function runPool<T>(
  items: readonly T[],
  size: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const lanes = Array.from(
    { length: Math.min(size, items.length) },
    async () => {
      while (next < items.length) {
        const item = items[next];
        next += 1;
        if (item !== undefined) await worker(item);
      }
    },
  );
  await Promise.all(lanes);
}

function shortMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/\s+/g, " ").trim().slice(0, 300);
}

interface Job {
  diagram: Diagram;
  code: string;
}

class DiagramRenderer {
  private browser: Browser | undefined;
  rendered = 0;
  cached = 0;

  private async launch(): Promise<Browser> {
    this.browser ??= await puppeteer.launch({
      executablePath: chromium.executablePath(),
      headless: true,
      args: ["--no-sandbox"],
    });
    return this.browser;
  }

  async renderAll(jobs: readonly Job[]): Promise<{
    svgs: Map<Job, string>;
    problems: Problem[];
  }> {
    const svgs = new Map<Job, string>();
    const problems: Problem[] = [];
    const pending: Job[] = [];
    for (const job of jobs) {
      const file = cachePath(diagramHash(job.code));
      if (existsSync(file)) {
        svgs.set(job, readFileSync(file, "utf8"));
        this.cached += 1;
      } else {
        pending.push(job);
      }
    }
    if (pending.length === 0) return { svgs, problems };
    const browser = await this.launch();
    await runPool(pending, CONCURRENCY, async (job) => {
      const hash = diagramHash(job.code);
      try {
        const { data } = await renderMermaid(browser, job.code, "svg", {
          viewport: VIEWPORT,
          backgroundColor: "transparent",
          mermaidConfig: mermaidConfig as never,
          customFontCSS: FONT_CSS,
          fontEmbed: false,
          svgId: `mmd-${hash}`,
        });
        const svg = new TextDecoder().decode(data);
        if (/Syntax error in text/i.test(svg)) {
          throw new Error("Mermaid produced a syntax-error diagram");
        }
        writeFileSync(cachePath(hash), svg);
        svgs.set(job, svg);
        this.rendered += 1;
      } catch (error) {
        problems.push({
          file: job.diagram.file,
          line: job.diagram.line,
          message: `${job.diagram.kind} diagram failed to render: ${shortMessage(error)}`,
        });
      }
    });
    return { svgs, problems };
  }

  async close(): Promise<void> {
    await this.browser?.close();
  }
}

export async function renderDiagrams(
  diagrams: readonly Diagram[],
): Promise<{ svgs: RenderedDiagram[]; stats: DiagramRenderStats }> {
  mkdirSync(mermaidCacheDir, { recursive: true });
  const renderer = new DiagramRenderer();
  try {
    const primary = diagrams.map((diagram) => ({
      diagram,
      code: diagram.code,
    }));
    const first = await renderer.renderAll(primary);
    if (first.problems.length > 0) {
      throw new DocsBuildError(
        first.problems.sort(
          (a, b) => a.file.localeCompare(b.file) || a.line - b.line,
        ),
      );
    }

    const alternates: Job[] = [];
    for (const job of primary) {
      const svg = first.svgs.get(job) ?? "";
      const code = alternateOrientation(job.code);
      if (code && fitScale(svg) < REORIENT_BELOW) {
        alternates.push({ diagram: job.diagram, code });
      }
    }
    const second = await renderer.renderAll(alternates);

    let reoriented = 0;
    const svgs = primary.map((job) => {
      const svg = first.svgs.get(job) ?? "";
      const alternate = alternates.find(
        (candidate) => candidate.diagram === job.diagram,
      );
      const alternateSvg = alternate ? second.svgs.get(alternate) : undefined;
      const useAlternate =
        alternateSvg !== undefined &&
        fitScale(alternateSvg) > fitScale(svg) * REORIENT_GAIN;
      if (useAlternate) reoriented += 1;
      const chosen = useAlternate && alternateSvg ? alternateSvg : svg;
      const code = useAlternate && alternate ? alternate.code : job.code;
      return {
        id: `mmd-${diagramHash(code)}`,
        svg: chosen,
        scale: fitScale(chosen),
        reoriented: useAlternate,
      };
    });
    return {
      svgs,
      stats: {
        rendered: renderer.rendered,
        cached: renderer.cached,
        reoriented,
      },
    };
  } finally {
    await renderer.close();
  }
}
