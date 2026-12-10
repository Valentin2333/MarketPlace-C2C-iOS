import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { icons } from "../src/ui/icons.ts";

const appRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const outputFile = path.join(appRoot, "src", "ui", "icons.web.paths.ts");

const symbolsRoot = path.dirname(
  createRequire(path.join(appRoot, "package.json")).resolve(
    "expo-symbols/package.json",
  ),
);
const requireFromSymbols = createRequire(
  path.join(symbolsRoot, "package.json"),
);
const fontPath = requireFromSymbols.resolve(
  "@expo-google-fonts/material-symbols/400Regular/MaterialSymbols_400Regular.ttf",
);
const codepoints = JSON.parse(
  readFileSync(
    path.join(symbolsRoot, "build", "android", "symbols.json"),
    "utf8",
  ),
) as Record<string, number>;

const font = readFileSync(fontPath);

type Table = { offset: number; length: number };

const tables = new Map<string, Table>();
for (let index = 0; index < font.readUInt16BE(4); index += 1) {
  const record = 12 + index * 16;
  tables.set(font.toString("ascii", record, record + 4), {
    offset: font.readUInt32BE(record + 8),
    length: font.readUInt32BE(record + 12),
  });
}

function table(tag: string): Table {
  const found = tables.get(tag);
  if (!found) throw new Error(`Font has no ${tag} table`);
  return found;
}

const head = table("head");
const longLoca = font.readInt16BE(head.offset + 50) === 1;
const loca = table("loca");
const glyf = table("glyf");

function glyphOffset(glyph: number): { start: number; end: number } {
  if (longLoca) {
    return {
      start: font.readUInt32BE(loca.offset + glyph * 4),
      end: font.readUInt32BE(loca.offset + (glyph + 1) * 4),
    };
  }
  return {
    start: font.readUInt16BE(loca.offset + glyph * 2) * 2,
    end: font.readUInt16BE(loca.offset + (glyph + 1) * 2) * 2,
  };
}

function cmapLookup(): (codepoint: number) => number {
  const cmap = table("cmap");
  const count = font.readUInt16BE(cmap.offset + 2);
  for (let index = 0; index < count; index += 1) {
    const record = cmap.offset + 4 + index * 8;
    const sub = cmap.offset + font.readUInt32BE(record + 4);
    if (font.readUInt16BE(sub) !== 12) continue;
    const groups = font.readUInt32BE(sub + 12);
    return (codepoint) => {
      for (let group = 0; group < groups; group += 1) {
        const at = sub + 16 + group * 12;
        const startCode = font.readUInt32BE(at);
        const endCode = font.readUInt32BE(at + 4);
        if (codepoint >= startCode && codepoint <= endCode) {
          return font.readUInt32BE(at + 8) + codepoint - startCode;
        }
      }
      return 0;
    };
  }
  for (let index = 0; index < count; index += 1) {
    const record = cmap.offset + 4 + index * 8;
    const sub = cmap.offset + font.readUInt32BE(record + 4);
    if (font.readUInt16BE(sub) !== 4) continue;
    const segments = font.readUInt16BE(sub + 6) / 2;
    const ends = sub + 14;
    const starts = ends + segments * 2 + 2;
    const deltas = starts + segments * 2;
    const ranges = deltas + segments * 2;
    return (codepoint) => {
      for (let segment = 0; segment < segments; segment += 1) {
        const end = font.readUInt16BE(ends + segment * 2);
        const start = font.readUInt16BE(starts + segment * 2);
        if (codepoint < start || codepoint > end) continue;
        const delta = font.readInt16BE(deltas + segment * 2);
        const rangeOffset = font.readUInt16BE(ranges + segment * 2);
        if (rangeOffset === 0) return (codepoint + delta) & 0xffff;
        const at = ranges + segment * 2 + rangeOffset + (codepoint - start) * 2;
        const glyph = font.readUInt16BE(at);
        return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
      }
      return 0;
    };
  }
  throw new Error("No supported cmap subtable");
}

type Point = { x: number; y: number; onCurve: boolean };

function simpleGlyph(at: number, contours: number): Point[][] {
  const endPoints: number[] = [];
  for (let index = 0; index < contours; index += 1) {
    endPoints.push(font.readUInt16BE(at + 10 + index * 2));
  }
  const total = (endPoints[endPoints.length - 1] ?? -1) + 1;
  let cursor = at + 10 + contours * 2;
  const instructionLength = font.readUInt16BE(cursor);
  cursor += 2 + instructionLength;
  const flags: number[] = [];
  while (flags.length < total) {
    const flag = font.readUInt8(cursor);
    cursor += 1;
    flags.push(flag);
    if (flag & 8) {
      const repeat = font.readUInt8(cursor);
      cursor += 1;
      for (let index = 0; index < repeat; index += 1) flags.push(flag);
    }
  }
  const read = (short: number, same: number): number[] => {
    const values: number[] = [];
    let value = 0;
    for (const flag of flags) {
      if (flag & short) {
        const delta = font.readUInt8(cursor);
        cursor += 1;
        value += flag & same ? delta : -delta;
      } else if (!(flag & same)) {
        value += font.readInt16BE(cursor);
        cursor += 2;
      }
      values.push(value);
    }
    return values;
  };
  const xs = read(2, 16);
  const ys = read(4, 32);
  const result: Point[][] = [];
  let start = 0;
  for (const end of endPoints) {
    const contour: Point[] = [];
    for (let index = start; index <= end; index += 1) {
      contour.push({
        x: xs[index] ?? 0,
        y: ys[index] ?? 0,
        onCurve: ((flags[index] ?? 0) & 1) === 1,
      });
    }
    result.push(contour);
    start = end + 1;
  }
  return result;
}

function glyphContours(glyph: number): Point[][] {
  const { start, end } = glyphOffset(glyph);
  if (end <= start) return [];
  const at = glyf.offset + start;
  const contours = font.readInt16BE(at);
  if (contours >= 0) return simpleGlyph(at, contours);
  const result: Point[][] = [];
  let cursor = at + 10;
  let more = true;
  while (more) {
    const flags = font.readUInt16BE(cursor);
    const component = font.readUInt16BE(cursor + 2);
    cursor += 4;
    let dx = 0;
    let dy = 0;
    if (flags & 1) {
      dx = font.readInt16BE(cursor);
      dy = font.readInt16BE(cursor + 2);
      cursor += 4;
    } else {
      dx = font.readInt8(cursor);
      dy = font.readInt8(cursor + 1);
      cursor += 2;
    }
    if (!(flags & 2)) throw new Error("Point-matched components unsupported");
    if (flags & (8 | 64 | 128)) {
      throw new Error("Scaled components unsupported");
    }
    for (const contour of glyphContours(component)) {
      result.push(contour.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })));
    }
    more = (flags & 32) !== 0;
  }
  return result;
}

const fmt = (value: number): string => String(Math.round(value * 10) / 10);

function contourPath(contour: Point[]): string {
  if (contour.length === 0) return "";
  const points = contour.map((p) => ({ ...p, y: -p.y }));
  const firstOn = points.findIndex((p) => p.onCurve);
  let ordered: Point[];
  if (firstOn === -1) {
    const a = points[0] as Point;
    const b = points[1] ?? a;
    ordered = [
      { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, onCurve: true },
      ...points.slice(1),
      a,
    ];
  } else {
    ordered = [...points.slice(firstOn), ...points.slice(0, firstOn)];
  }
  const startPoint = ordered[0] as Point;
  const parts = [`M${fmt(startPoint.x)} ${fmt(startPoint.y)}`];
  let control: Point | null = null;
  for (const point of [...ordered.slice(1), startPoint]) {
    if (point.onCurve) {
      parts.push(
        control
          ? `Q${fmt(control.x)} ${fmt(control.y)} ${fmt(point.x)} ${fmt(point.y)}`
          : `L${fmt(point.x)} ${fmt(point.y)}`,
      );
      control = null;
    } else if (control) {
      const mid = {
        x: (control.x + point.x) / 2,
        y: (control.y + point.y) / 2,
      };
      parts.push(
        `Q${fmt(control.x)} ${fmt(control.y)} ${fmt(mid.x)} ${fmt(mid.y)}`,
      );
      control = point;
    } else {
      control = point;
    }
  }
  parts.push("Z");
  return parts.join("");
}

const lookup = cmapLookup();
const names = [
  ...new Set(Object.values(icons).map((glyph) => glyph.web)),
].sort();
const entries = names.map((name) => {
  const codepoint = codepoints[name];
  if (codepoint === undefined) throw new Error(`Unknown symbol ${name}`);
  const glyph = lookup(codepoint);
  if (glyph === 0) throw new Error(`No glyph for ${name}`);
  const d = glyphContours(glyph).map(contourPath).join("");
  return `  ${JSON.stringify(name)}: ${JSON.stringify(d)},`;
});

writeFileSync(
  outputFile,
  [
    'export const WEB_ICON_VIEWBOX = "0 -960 960 960";',
    "",
    "export const webIconPaths: Readonly<Record<string, string>> = {",
    ...entries,
    "};",
    "",
  ].join("\n"),
);
console.log(`build-web-icons: wrote ${names.length} glyphs`);
