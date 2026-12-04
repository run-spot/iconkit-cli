import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { backgroundFlatColor } from "../color.js";
import { renderLayeredPng, svgToPng } from "../render.js";
import { backgroundSvg, foregroundSvg } from "../svg.js";
import type { SymbolInfo } from "../symbols.js";
import type { GeneratedFile, IconSpec } from "../types.js";

interface AndroidDensity {
  density: "mdpi" | "hdpi" | "xhdpi" | "xxhdpi" | "xxxhdpi";
  scale: number;
  adaptive: number;
  legacy: number;
}

export const ANDROID_DENSITIES: readonly AndroidDensity[] = [
  { density: "mdpi", scale: 1, adaptive: 108, legacy: 48 },
  { density: "hdpi", scale: 1.5, adaptive: 162, legacy: 72 },
  { density: "xhdpi", scale: 2, adaptive: 216, legacy: 96 },
  { density: "xxhdpi", scale: 3, adaptive: 324, legacy: 144 },
  { density: "xxxhdpi", scale: 4, adaptive: 432, legacy: 192 },
] as const;

export function buildAdaptiveIconXml(monochrome: boolean): string {
  const lines = [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">`,
    `    <background android:drawable="@mipmap/ic_launcher_background"/>`,
    `    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>`,
  ];
  if (monochrome) {
    lines.push(`    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>`);
  }
  lines.push(`</adaptive-icon>`);
  return `${lines.join("\n")}\n`;
}

export async function writeAndroid(
  spec: IconSpec,
  outDir: string,
  opts?: { resolvedSymbol?: SymbolInfo | null },
): Promise<GeneratedFile[]> {
  const files: GeneratedFile[] = [];

  // Adaptive icon XMLs
  const xmlRelDir = "android/res/mipmap-anydpi-v26";
  await mkdir(path.join(outDir, xmlRelDir), { recursive: true });
  const xmlContent = buildAdaptiveIconXml(spec.monochrome);

  for (const name of ["ic_launcher.xml", "ic_launcher_round.xml"]) {
    const relPath = `${xmlRelDir}/${name}`;
    await writeFile(path.join(outDir, relPath), xmlContent, "utf8");
    files.push({ path: relPath, width: 0, height: 0 });
  }

  const flatBg = backgroundFlatColor(spec.background);

  // Render all densities in parallel
  const densityResults = await Promise.all(
    ANDROID_DENSITIES.map(async ({ density, adaptive, legacy }) => {
      const relDir = `android/res/mipmap-${density}`;
      await mkdir(path.join(outDir, relDir), { recursive: true });

      const bgRawPng = await svgToPng(backgroundSvg(spec, adaptive), adaptive);
      const bgPng = await sharp(bgRawPng).flatten({ background: flatBg }).png().toBuffer();

      const [fgPng, legacyPng, legacyRoundPng, monoPng] = await Promise.all([
        svgToPng(
          foregroundSvg(spec, adaptive, {
            monochrome: false,
            resolvedSymbol: opts?.resolvedSymbol,
          }),
          adaptive,
        ),
        renderLayeredPng(spec, legacy, {
          shape: spec.shape,
          resolvedSymbol: opts?.resolvedSymbol,
        }),
        renderLayeredPng(spec, legacy, {
          shape: "circle",
          resolvedSymbol: opts?.resolvedSymbol,
        }),
        spec.monochrome
          ? renderLayeredPng(spec, adaptive, {
              monochrome: true,
              resolvedSymbol: opts?.resolvedSymbol,
            })
          : Promise.resolve(null),
      ]);

      const entries: Array<{ name: string; buf: Buffer; size: number }> = [
        { name: "ic_launcher_background.png", buf: bgPng, size: adaptive },
        { name: "ic_launcher_foreground.png", buf: fgPng, size: adaptive },
        { name: "ic_launcher.png", buf: legacyPng, size: legacy },
        { name: "ic_launcher_round.png", buf: legacyRoundPng, size: legacy },
      ];
      if (monoPng) {
        entries.push({ name: "ic_launcher_monochrome.png", buf: monoPng, size: adaptive });
      }

      await Promise.all(
        entries.map((entry) => writeFile(path.join(outDir, relDir, entry.name), entry.buf)),
      );

      return entries.map((entry) => ({
        path: `${relDir}/${entry.name}`,
        width: entry.size,
        height: entry.size,
      }));
    }),
  );

  for (const list of densityResults) {
    files.push(...list);
  }

  return files;
}
