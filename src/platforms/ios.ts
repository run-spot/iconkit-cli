import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { renderLayeredPng } from "../render.js";
import type { SymbolInfo } from "../symbols.js";
import type { GeneratedFile, IconSpec } from "../types.js";

interface IosLegacyEntry {
  idiom: "iphone" | "ipad" | "ios-marketing";
  size: string;
  scale: string;
  px: number;
  filename: string;
}

export const IOS_ALL_SIZES: readonly IosLegacyEntry[] = [
  { idiom: "iphone", size: "20x20", scale: "2x", px: 40, filename: "AppIcon-20x20@2x.png" },
  { idiom: "iphone", size: "20x20", scale: "3x", px: 60, filename: "AppIcon-20x20@3x.png" },
  { idiom: "iphone", size: "29x29", scale: "2x", px: 58, filename: "AppIcon-29x29@2x.png" },
  { idiom: "iphone", size: "29x29", scale: "3x", px: 87, filename: "AppIcon-29x29@3x.png" },
  { idiom: "iphone", size: "40x40", scale: "2x", px: 80, filename: "AppIcon-40x40@2x.png" },
  { idiom: "iphone", size: "40x40", scale: "3x", px: 120, filename: "AppIcon-40x40@3x.png" },
  { idiom: "iphone", size: "60x60", scale: "2x", px: 120, filename: "AppIcon-60x60@2x.png" },
  { idiom: "iphone", size: "60x60", scale: "3x", px: 180, filename: "AppIcon-60x60@3x.png" },
  { idiom: "ipad", size: "20x20", scale: "1x", px: 20, filename: "AppIcon-20x20@1x.png" },
  { idiom: "ipad", size: "20x20", scale: "2x", px: 40, filename: "AppIcon-20x20@2x.png" },
  { idiom: "ipad", size: "29x29", scale: "1x", px: 29, filename: "AppIcon-29x29@1x.png" },
  { idiom: "ipad", size: "29x29", scale: "2x", px: 58, filename: "AppIcon-29x29@2x.png" },
  { idiom: "ipad", size: "40x40", scale: "1x", px: 40, filename: "AppIcon-40x40@1x.png" },
  { idiom: "ipad", size: "40x40", scale: "2x", px: 80, filename: "AppIcon-40x40@2x.png" },
  { idiom: "ipad", size: "76x76", scale: "1x", px: 76, filename: "AppIcon-76x76@1x.png" },
  { idiom: "ipad", size: "76x76", scale: "2x", px: 152, filename: "AppIcon-76x76@2x.png" },
  { idiom: "ipad", size: "83.5x83.5", scale: "2x", px: 167, filename: "AppIcon-83.5x83.5@2x.png" },
  { idiom: "ios-marketing", size: "1024x1024", scale: "1x", px: 1024, filename: "AppIcon-1024.png" },
] as const;

export async function writeIos(
  spec: IconSpec,
  outDir: string,
  opts?: { iosAllSizes?: boolean; resolvedSymbol?: SymbolInfo | null },
): Promise<GeneratedFile[]> {
  const relDir = "ios/Assets.xcassets/AppIcon.appiconset";
  await mkdir(path.join(outDir, relDir), { recursive: true });

  const files: GeneratedFile[] = [];

  if (!opts?.iosAllSizes) {
    const png = await renderLayeredPng(spec, 1024, {
      shape: spec.shape,
      opaque: true,
      resolvedSymbol: opts?.resolvedSymbol,
    });
    const imgRel = `${relDir}/AppIcon.png`;
    await writeFile(path.join(outDir, imgRel), png);
    files.push({ path: imgRel, width: 1024, height: 1024 });

    const contents = {
      images: [
        {
          filename: "AppIcon.png",
          idiom: "universal",
          platform: "ios",
          size: "1024x1024",
        },
      ],
      info: { author: "iconkit", version: 1 },
    };
    const jsonRel = `${relDir}/Contents.json`;
    await writeFile(path.join(outDir, jsonRel), `${JSON.stringify(contents, null, 2)}\n`, "utf8");
    files.push({ path: jsonRel, width: 0, height: 0 });
    return files;
  }

  // Deduplicate physical files by filename while emitting all 18 entries in Contents.json
  const uniqueFiles = new Map<string, number>();
  for (const entry of IOS_ALL_SIZES) {
    if (!uniqueFiles.has(entry.filename)) {
      uniqueFiles.set(entry.filename, entry.px);
    }
  }

  const rendered = await Promise.all(
    Array.from(uniqueFiles.entries()).map(async ([filename, px]) => {
      const png = await renderLayeredPng(spec, px, {
        shape: spec.shape,
        opaque: true,
        resolvedSymbol: opts?.resolvedSymbol,
      });
      const relPath = `${relDir}/${filename}`;
      await writeFile(path.join(outDir, relPath), png);
      return { path: relPath, width: px, height: px };
    }),
  );

  files.push(...rendered);

  const contents = {
    images: IOS_ALL_SIZES.map((entry) => ({
      filename: entry.filename,
      idiom: entry.idiom,
      scale: entry.scale,
      size: entry.size,
    })),
    info: { author: "iconkit", version: 1 },
  };
  const jsonRel = `${relDir}/Contents.json`;
  await writeFile(path.join(outDir, jsonRel), `${JSON.stringify(contents, null, 2)}\n`, "utf8");
  files.push({ path: jsonRel, width: 0, height: 0 });

  return files;
}
