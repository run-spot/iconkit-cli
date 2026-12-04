import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildIco } from "../ico.js";
import { renderLayeredPng } from "../render.js";
import type { SymbolInfo } from "../symbols.js";
import type { GeneratedFile, IconSpec } from "../types.js";

export async function writeWeb(
  spec: IconSpec,
  outDir: string,
  opts?: { resolvedSymbol?: SymbolInfo | null },
): Promise<GeneratedFile[]> {
  await mkdir(path.join(outDir, "web"), { recursive: true });

  const [ico16, ico32, ico48, appleTouch, icon192, icon512] = await Promise.all([
    renderLayeredPng(spec, 16, { shape: spec.shape, resolvedSymbol: opts?.resolvedSymbol }),
    renderLayeredPng(spec, 32, { shape: spec.shape, resolvedSymbol: opts?.resolvedSymbol }),
    renderLayeredPng(spec, 48, { shape: spec.shape, resolvedSymbol: opts?.resolvedSymbol }),
    renderLayeredPng(spec, 180, {
      shape: spec.shape,
      opaque: true,
      resolvedSymbol: opts?.resolvedSymbol,
    }),
    renderLayeredPng(spec, 192, { shape: spec.shape, resolvedSymbol: opts?.resolvedSymbol }),
    renderLayeredPng(spec, 512, { shape: spec.shape, resolvedSymbol: opts?.resolvedSymbol }),
  ]);

  const icoBuf = buildIco([
    { size: 16, png: ico16 },
    { size: 32, png: ico32 },
    { size: 48, png: ico48 },
  ]);

  await Promise.all([
    writeFile(path.join(outDir, "web/favicon.ico"), icoBuf),
    writeFile(path.join(outDir, "web/apple-touch-icon.png"), appleTouch),
    writeFile(path.join(outDir, "web/icon-192.png"), icon192),
    writeFile(path.join(outDir, "web/icon-512.png"), icon512),
  ]);

  return [
    { path: "web/favicon.ico", width: 48, height: 48 },
    { path: "web/apple-touch-icon.png", width: 180, height: 180 },
    { path: "web/icon-192.png", width: 192, height: 192 },
    { path: "web/icon-512.png", width: 512, height: 512 },
  ];
}

export async function writeDesktop(
  spec: IconSpec,
  outDir: string,
  opts?: { resolvedSymbol?: SymbolInfo | null },
): Promise<GeneratedFile[]> {
  await mkdir(path.join(outDir, "desktop"), { recursive: true });
  const icon512 = await renderLayeredPng(spec, 512, {
    shape: spec.shape,
    resolvedSymbol: opts?.resolvedSymbol,
  });
  await writeFile(path.join(outDir, "desktop/icon.png"), icon512);
  return [{ path: "desktop/icon.png", width: 512, height: 512 }];
}
