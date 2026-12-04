import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { writeAndroid } from "./platforms/android.js";
import { writeIos } from "./platforms/ios.js";
import { writeDesktop, writeWeb } from "./platforms/web.js";
import { renderPreview } from "./preview.js";
import { monogramLayout } from "./svg.js";
import { emojiToSymbol, findSymbol, type SymbolInfo } from "./symbols.js";
import type { GeneratedFile, IconSpec, Manifest, Platform } from "./types.js";

export interface GenerateOptions {
  spec: IconSpec;
  outDir: string;
  platforms: Platform[];
  preview: boolean;
  previewOnly?: boolean;
  iosAllSizes?: boolean;
}

export async function generate(options: GenerateOptions): Promise<Manifest> {
  const { spec, platforms, preview, previewOnly, iosAllSizes } = options;

  if (!Number.isFinite(spec.padding) || spec.padding < 0 || spec.padding > 45) {
    throw new Error(`Padding must be between 0 and 45 (got ${spec.padding}).`);
  }

  let resolvedSymbol: SymbolInfo | null = null;

  switch (spec.source.kind) {
    case "symbol": {
      resolvedSymbol = findSymbol(spec.source.value, spec.source.set);
      if (!resolvedSymbol) {
        throw new Error(
          `Symbol "${spec.source.value}" not found in set "${spec.source.set}". Try running "iconkit search ${spec.source.value}".`,
        );
      }
      break;
    }
    case "emoji": {
      if (!spec.source.value.trim()) {
        throw new Error("Emoji value cannot be empty.");
      }
      resolvedSymbol = emojiToSymbol(spec.source.value);
      // If null, foregroundSvg falls back to rendering the emoji as text with bundled font
      break;
    }
    case "text": {
      // Validates 1..3 characters
      monogramLayout(spec.source.value);
      break;
    }
    case "image": {
      const filePath = spec.source.value;
      const ext = path.extname(filePath).toLowerCase();
      if (ext !== ".png" && ext !== ".svg") {
        throw new Error(
          `Unsupported image extension "${ext || "(none)"}" for "${filePath}". Expected .png or .svg.`,
        );
      }
      if (!existsSync(filePath)) {
        throw new Error(`Image file not found: ${filePath}`);
      }
      break;
    }
  }

  const absOutDir = path.resolve(options.outDir);
  await mkdir(absOutDir, { recursive: true });

  const files: GeneratedFile[] = [];

  if (!previewOnly) {
    const uniquePlatforms = Array.from(new Set(platforms));
    const platformResults = await Promise.all(
      uniquePlatforms.map((platform) => {
        switch (platform) {
          case "android":
            return writeAndroid(spec, absOutDir, { resolvedSymbol });
          case "ios":
            return writeIos(spec, absOutDir, { iosAllSizes, resolvedSymbol });
          case "web":
            return writeWeb(spec, absOutDir, { resolvedSymbol });
          case "desktop":
            return writeDesktop(spec, absOutDir, { resolvedSymbol });
        }
      }),
    );

    for (const list of platformResults) {
      files.push(...list);
    }
  }

  let previewFile: GeneratedFile | undefined;
  if (preview || previewOnly) {
    previewFile = await renderPreview(spec, absOutDir, { resolvedSymbol });
  }

  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  const manifest: Manifest = {
    outDir: absOutDir,
    spec,
    files,
    ...(resolvedSymbol
      ? { resolvedSymbol: { name: resolvedSymbol.name, set: resolvedSymbol.set } }
      : {}),
    ...(previewFile ? { preview: previewFile } : {}),
  };

  return manifest;
}
