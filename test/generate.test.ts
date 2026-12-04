import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { generate } from "../src/generate.js";
import { ANDROID_DENSITIES } from "../src/platforms/android.js";
import { IOS_ALL_SIZES } from "../src/platforms/ios.js";
import type { IconSpec } from "../src/types.js";

const tmpDirs: string[] = [];

function makeTmpDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "iconkit-gen-"));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

describe("generate", () => {
  it("generates all platforms with exact dimensions, monochrome XML, and preview", async () => {
    const outDir = makeTmpDir();
    const spec: IconSpec = {
      source: { kind: "symbol", value: "car", set: "lucide" },
      fgColor: "#FFFFFF",
      background: { kind: "solid", color: "#1E88E5" },
      padding: 22,
      shape: "squircle",
      monochrome: true,
    };

    const manifest = await generate({
      spec,
      outDir,
      platforms: ["android", "ios", "desktop", "web"],
      preview: true,
    });

    expect(manifest.resolvedSymbol).toEqual({ name: "car", set: "lucide" });
    expect(manifest.preview).toEqual({ path: "preview.png", width: 1184, height: 364 });

    // Manifest files are sorted and relative
    const paths = manifest.files.map((f) => f.path);
    const sorted = [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    expect(paths).toEqual(sorted);
    for (const p of paths) {
      expect(path.isAbsolute(p)).toBe(false);
    }

    // Check every expected PNG dimension in one Promise.all
    const expectedPngs: Array<{ rel: string; size: number; opaque?: boolean }> = [];
    for (const d of ANDROID_DENSITIES) {
      expectedPngs.push(
        { rel: `android/res/mipmap-${d.density}/ic_launcher_background.png`, size: d.adaptive, opaque: true },
        { rel: `android/res/mipmap-${d.density}/ic_launcher_foreground.png`, size: d.adaptive },
        { rel: `android/res/mipmap-${d.density}/ic_launcher_monochrome.png`, size: d.adaptive },
        { rel: `android/res/mipmap-${d.density}/ic_launcher.png`, size: d.legacy },
        { rel: `android/res/mipmap-${d.density}/ic_launcher_round.png`, size: d.legacy },
      );
    }
    expectedPngs.push(
      { rel: "ios/Assets.xcassets/AppIcon.appiconset/AppIcon.png", size: 1024, opaque: true },
      { rel: "web/apple-touch-icon.png", size: 180, opaque: true },
      { rel: "web/icon-192.png", size: 192 },
      { rel: "web/icon-512.png", size: 512 },
      { rel: "desktop/icon.png", size: 512 },
    );

    await Promise.all(
      expectedPngs.map(async ({ rel, size, opaque }) => {
        const full = path.join(outDir, rel);
        expect(existsSync(full), `missing ${rel}`).toBe(true);
        const meta = await sharp(full).metadata();
        expect(meta.format).toBe("png");
        expect(meta.width, `width mismatch for ${rel}`).toBe(size);
        expect(meta.height, `height mismatch for ${rel}`).toBe(size);
        if (opaque) {
          expect(meta.hasAlpha, `${rel} should be opaque`).toBe(false);
        }
      }),
    );

    // Check ICO exists
    expect(existsSync(path.join(outDir, "web/favicon.ico"))).toBe(true);

    // Check preview exists with exact size
    const previewMeta = await sharp(path.join(outDir, "preview.png")).metadata();
    expect(previewMeta.width).toBe(1184);
    expect(previewMeta.height).toBe(364);

    // Check Android XMLs with monochrome
    for (const xmlName of ["ic_launcher.xml", "ic_launcher_round.xml"]) {
      const xml = readFileSync(
        path.join(outDir, "android/res/mipmap-anydpi-v26", xmlName),
        "utf8",
      );
      expect(xml).toContain("<adaptive-icon");
      expect(xml).toContain('<background android:drawable="@mipmap/ic_launcher_background"/>');
      expect(xml).toContain('<foreground android:drawable="@mipmap/ic_launcher_foreground"/>');
      expect(xml).toContain('<monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>');
    }

    // Check single-size iOS Contents.json
    const contents = JSON.parse(
      readFileSync(
        path.join(outDir, "ios/Assets.xcassets/AppIcon.appiconset/Contents.json"),
        "utf8",
      ),
    );
    expect(contents.images).toHaveLength(1);
    expect(contents.images[0].filename).toBe("AppIcon.png");
    expect(contents.images[0].size).toBe("1024x1024");
    expect(contents.info).toEqual({ author: "iconkit", version: 1 });
  });

  it("omits monochrome XML element and files when monochrome is false, and supports gradient + iosAllSizes", async () => {
    const outDir = makeTmpDir();
    const spec: IconSpec = {
      source: { kind: "symbol", value: "car", set: "lucide" },
      fgColor: "#FFFFFF",
      background: { kind: "linear", from: "#0EA5E9", to: "#6366F1", angle: 120 },
      padding: 22,
      shape: "rounded",
      monochrome: false,
    };

    await generate({
      spec,
      outDir,
      platforms: ["android", "ios"],
      preview: false,
      iosAllSizes: true,
    });

    // No monochrome element in XML and no monochrome PNGs
    const xml = readFileSync(
      path.join(outDir, "android/res/mipmap-anydpi-v26/ic_launcher.xml"),
      "utf8",
    );
    expect(xml).toContain("<adaptive-icon");
    expect(xml).not.toContain("monochrome");
    expect(existsSync(path.join(outDir, "android/res/mipmap-xxxhdpi/ic_launcher_monochrome.png"))).toBe(
      false,
    );

    // Check all 18 entries in iOS Contents.json and verify each file's exact pixel size
    const appIconDir = path.join(outDir, "ios/Assets.xcassets/AppIcon.appiconset");
    const contents = JSON.parse(readFileSync(path.join(appIconDir, "Contents.json"), "utf8"));
    expect(contents.images).toHaveLength(18);

    await Promise.all(
      IOS_ALL_SIZES.map(async (expected, idx) => {
        const entry = contents.images[idx];
        expect(entry.idiom).toBe(expected.idiom);
        expect(entry.size).toBe(expected.size);
        expect(entry.scale).toBe(expected.scale);
        expect(entry.filename).toBe(expected.filename);
        const filePath = path.join(appIconDir, entry.filename);
        expect(existsSync(filePath), `missing ${entry.filename}`).toBe(true);
        const meta = await sharp(filePath).metadata();
        expect(meta.width).toBe(expected.px);
        expect(meta.height).toBe(expected.px);
        expect(meta.hasAlpha).toBe(false);
      }),
    );
  });

  it("supports emoji source via bundled twemoji", async () => {
    const outDir = makeTmpDir();
    const spec: IconSpec = {
      source: { kind: "emoji", value: "🚗", set: "auto" },
      fgColor: "#FFFFFF",
      background: { kind: "solid", color: "#FEF3C7" },
      padding: 20,
      shape: "squircle",
      monochrome: false,
    };

    const manifest = await generate({
      spec,
      outDir,
      platforms: ["desktop"],
      preview: false,
    });

    expect(manifest.resolvedSymbol).toEqual({ name: "1f697", set: "twemoji" });
    const meta = await sharp(path.join(outDir, "desktop/icon.png")).metadata();
    expect(meta.width).toBe(512);
    expect(meta.height).toBe(512);
  });
});
