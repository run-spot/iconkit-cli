import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { renderLayeredPng, svgToPng } from "./render.js";
import { shapeElement } from "./shapes.js";
import { shapeMaskSvg } from "./svg.js";
import type { SymbolInfo } from "./symbols.js";
import type { GeneratedFile, IconSpec } from "./types.js";

const MARGIN = 32;
const TILE = 256;
const GAP = 32;
const LABEL = 44;

const SHEET_WIDTH = MARGIN * 2 + TILE * 4 + GAP * 3; // 1184
const SHEET_HEIGHT = MARGIN * 2 + TILE + LABEL;      // 364

function labelSvg(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${LABEL}" viewBox="0 0 ${TILE} ${LABEL}"><text x="${TILE / 2}" y="28" font-family="Poppins" font-weight="700" font-size="18" text-anchor="middle" fill="#374151">${escaped}</text></svg>`;
}

export async function renderPreview(
  spec: IconSpec,
  outDir: string,
  opts?: { resolvedSymbol?: SymbolInfo | null },
): Promise<GeneratedFile> {
  await mkdir(outDir, { recursive: true });

  const monoBgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 108 108">${shapeElement("squircle", "#111827")}</svg>`;

  const [
    circleTile,
    squircleTile,
    monoBg,
    monoFg,
    iosOpaque,
    iosMask,
    label1,
    label2,
    label3,
    label4,
  ] = await Promise.all([
    renderLayeredPng(spec, TILE, {
      shape: "circle",
      resolvedSymbol: opts?.resolvedSymbol,
    }),
    renderLayeredPng(spec, TILE, {
      shape: "squircle",
      resolvedSymbol: opts?.resolvedSymbol,
    }),
    svgToPng(monoBgSvg, TILE),
    renderLayeredPng(spec, TILE, {
      monochrome: true,
      shape: "squircle",
      resolvedSymbol: opts?.resolvedSymbol,
    }),
    renderLayeredPng(spec, TILE, {
      shape: spec.shape,
      opaque: true,
      resolvedSymbol: opts?.resolvedSymbol,
    }),
    svgToPng(shapeMaskSvg("squircle", TILE), TILE),
    svgToPng(labelSvg("Android Circle"), TILE),
    svgToPng(labelSvg("Android Squircle"), TILE),
    svgToPng(labelSvg("Android Monochrome"), TILE),
    svgToPng(labelSvg("iOS AppIcon"), TILE),
  ]);

  const monoTile = await sharp(monoBg)
    .ensureAlpha()
    .composite([{ input: monoFg }])
    .png()
    .toBuffer();

  const iosTile = await sharp(iosOpaque)
    .ensureAlpha()
    .composite([{ input: iosMask, blend: "dest-in" }])
    .png()
    .toBuffer();

  const tiles = [circleTile, squircleTile, monoTile, iosTile];
  const labels = [label1, label2, label3, label4];

  const composites: OverlayOptions[] = [];
  for (let i = 0; i < 4; i++) {
    const x = MARGIN + i * (TILE + GAP);
    composites.push({ input: tiles[i], left: x, top: MARGIN });
    composites.push({ input: labels[i], left: x, top: MARGIN + TILE });
  }

  const sheetPng = await sharp({
    create: {
      width: SHEET_WIDTH,
      height: SHEET_HEIGHT,
      channels: 4,
      background: { r: 243, g: 244, b: 246, alpha: 1 }, // #F3F4F6
    },
  })
    .composite(composites)
    .png()
    .toBuffer();

  await writeFile(path.join(outDir, "preview.png"), sheetPng);
  return { path: "preview.png", width: SHEET_WIDTH, height: SHEET_HEIGHT };
}
