import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { backgroundFill, backgroundSvgDefs } from "./color.js";
import { shapeElement } from "./shapes.js";
import { emojiToSymbol, findSymbol, type SymbolInfo } from "./symbols.js";
import type { IconSpec, Shape } from "./types.js";

export const CANVAS = 108;

function round3(value: number): number {
  const n = Math.round(value * 1000) / 1000;
  return Object.is(n, -0) ? 0 : n;
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function readPngDimensions(buf: Buffer): { width: number; height: number } | null {
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A, followed by IHDR chunk (width at 16, height at 20)
  if (buf.length < 24) return null;
  if (
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47 ||
    buf[4] !== 0x0d ||
    buf[5] !== 0x0a ||
    buf[6] !== 0x1a ||
    buf[7] !== 0x0a
  ) {
    return null;
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width > 0 && height > 0) {
    return { width, height };
  }
  return null;
}

function readSvgDimensions(svgText: string): { width: number; height: number } | null {
  const vbMatch = /viewBox\s*=\s*["']\s*([-\d.]+)[,\s]+([-\d.]+)[,\s]+([-\d.]+)[,\s]+([-\d.]+)\s*["']/i.exec(svgText);
  if (vbMatch) {
    const w = Number(vbMatch[3]);
    const h = Number(vbMatch[4]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { width: w, height: h };
    }
  }
  const wMatch = /\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i.exec(svgText);
  const hMatch = /\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i.exec(svgText);
  if (wMatch && hMatch) {
    const w = Number(wMatch[1]);
    const h = Number(hMatch[1]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { width: w, height: h };
    }
  }
  return null;
}

export function monogramLayout(
  text: string,
  inner: number = CANVAS * (1 - (2 * 22) / 100),
): { fontSize: number; baseline: number } {
  const chars = Array.from(text);
  if (chars.length < 1 || chars.length > 3) {
    throw new Error(`Text monogram must be 1 to 3 characters (got ${chars.length}).`);
  }
  const ratio = chars.length === 1 ? 0.92 : chars.length === 2 ? 0.62 : 0.46;
  const fontSize = inner * ratio;
  const baseline = CANVAS / 2 + fontSize * 0.36;
  return { fontSize, baseline };
}

function wrapSvg(size: number, content: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${CANVAS} ${CANVAS}">${content}</svg>`;
}

export function foregroundSvg(
  spec: IconSpec,
  size: number,
  opts?: { monochrome?: boolean; resolvedSymbol?: SymbolInfo | null },
): string {
  if (!Number.isFinite(spec.padding) || spec.padding < 0 || spec.padding > 45) {
    throw new Error(`Padding must be between 0 and 45 (got ${spec.padding}).`);
  }

  const pad = (CANVAS * spec.padding) / 100;
  const inner = CANVAS - 2 * pad;
  const cx = CANVAS / 2;
  const cy = CANVAS / 2;
  const fgColor = opts?.monochrome ? "#FFFFFF" : spec.fgColor;

  switch (spec.source.kind) {
    case "symbol": {
      const sym = opts?.resolvedSymbol ?? findSymbol(spec.source.value, spec.source.set);
      if (!sym) {
        throw new Error(
          `Symbol "${spec.source.value}" not found in set "${spec.source.set}". Try running "iconkit search ${spec.source.value}".`,
        );
      }
      const scale = inner / Math.max(sym.width, sym.height);
      const tx = cx - (sym.width * scale) / 2 - sym.left * scale;
      const ty = cy - (sym.height * scale) / 2 - sym.top * scale;
      const body = sym.body.replace(/currentColor/gi, fgColor);
      return wrapSvg(
        size,
        `<g transform="translate(${round3(tx)} ${round3(ty)}) scale(${round3(scale)})">${body}</g>`,
      );
    }

    case "emoji": {
      const sym =
        opts && "resolvedSymbol" in opts ? opts.resolvedSymbol : emojiToSymbol(spec.source.value);
      if (sym) {
        const scale = inner / Math.max(sym.width, sym.height);
        const tx = cx - (sym.width * scale) / 2 - sym.left * scale;
        const ty = cy - (sym.height * scale) / 2 - sym.top * scale;
        // Twemoji bodies are color SVGs and are never recolored
        return wrapSvg(
          size,
          `<g transform="translate(${round3(tx)} ${round3(ty)}) scale(${round3(scale)})">${sym.body}</g>`,
        );
      }
      // Fallback: render emoji as text with bundled font
      const fontSize = inner * 0.82;
      const baseline = cy + fontSize * 0.36;
      return wrapSvg(
        size,
        `<text x="${cx}" y="${round3(baseline)}" font-family="Poppins" font-weight="700" font-size="${round3(fontSize)}" text-anchor="middle" fill="${fgColor}">${escapeXml(spec.source.value)}</text>`,
      );
    }

    case "text": {
      const { fontSize, baseline } = monogramLayout(spec.source.value, inner);
      return wrapSvg(
        size,
        `<text x="${cx}" y="${round3(baseline)}" font-family="Poppins" font-weight="700" font-size="${round3(fontSize)}" text-anchor="middle" fill="${fgColor}">${escapeXml(spec.source.value)}</text>`,
      );
    }

    case "image": {
      const filePath = spec.source.value;
      const ext = path.extname(filePath).toLowerCase();
      if (ext !== ".png" && ext !== ".svg") {
        throw new Error(`Unsupported image extension "${ext || "(none)"}" for "${filePath}". Expected .png or .svg.`);
      }
      if (!existsSync(filePath)) {
        throw new Error(`Image file not found: ${filePath}`);
      }

      let mime: string;
      let base64: string;
      let dims: { width: number; height: number } | null;

      if (ext === ".png") {
        const buf = readFileSync(filePath);
        mime = "image/png";
        base64 = buf.toString("base64");
        dims = readPngDimensions(buf);
      } else {
        const text = readFileSync(filePath, "utf8");
        mime = "image/svg+xml";
        base64 = Buffer.from(text, "utf8").toString("base64");
        dims = readSvgDimensions(text);
      }

      let drawW = inner;
      let drawH = inner;
      let x = pad;
      let y = pad;

      if (dims) {
        const scale = inner / Math.max(dims.width, dims.height);
        drawW = dims.width * scale;
        drawH = dims.height * scale;
        x = cx - drawW / 2;
        y = cy - drawH / 2;
      }

      return wrapSvg(
        size,
        `<image href="data:${mime};base64,${base64}" x="${round3(x)}" y="${round3(y)}" width="${round3(drawW)}" height="${round3(drawH)}" preserveAspectRatio="xMidYMid meet"/>`,
      );
    }
  }
}

export function backgroundSvg(spec: IconSpec, size: number): string {
  const defs = backgroundSvgDefs(spec.background);
  const fill = backgroundFill(spec.background);
  return wrapSvg(size, `${defs}<rect x="0" y="0" width="${CANVAS}" height="${CANVAS}" fill="${fill}"/>`);
}

export function shapeMaskSvg(shape: Shape, size: number): string {
  return wrapSvg(size, shapeElement(shape, "#FFFFFF"));
}
