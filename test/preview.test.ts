import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { renderPreview } from "../src/preview.js";
import type { IconSpec } from "../src/types.js";

const tmpDirs: string[] = [];

function makeTmpDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "iconkit-preview-"));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

describe("preview", () => {
  it("renders a 1184x364 non-blank contact sheet PNG", async () => {
    const outDir = makeTmpDir();
    const spec: IconSpec = {
      source: { kind: "symbol", value: "car", set: "lucide" },
      fgColor: "#2563EB",
      background: { kind: "solid", color: "#F8FAFC" },
      padding: 22,
      shape: "squircle",
      monochrome: true,
    };

    const result = await renderPreview(spec, outDir);
    expect(result).toEqual({ path: "preview.png", width: 1184, height: 364 });

    const previewPath = path.join(outDir, "preview.png");
    const img = sharp(previewPath);
    const meta = await img.metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(1184);
    expect(meta.height).toBe(364);

    const stats = await img.stats();
    // Sheet background is light (#F3F4F6), so RGB means sit in [200, 255] and image is not blank
    for (let ch = 0; ch < 3; ch++) {
      expect(stats.channels[ch].mean).toBeGreaterThanOrEqual(200);
      expect(stats.channels[ch].mean).toBeLessThanOrEqual(255);
      expect(stats.channels[ch].stdev).toBeGreaterThan(5);
    }
  });
});
