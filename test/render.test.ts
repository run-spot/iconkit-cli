import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { parseGradient, parseHex } from "../src/color.js";
import { buildIco } from "../src/ico.js";
import { renderLayeredPng, svgToPng } from "../src/render.js";
import { squirclePath } from "../src/shapes.js";
import { foregroundSvg, monogramLayout } from "../src/svg.js";
import type { IconSpec } from "../src/types.js";

const tmpDirs: string[] = [];

function makeTmpDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "iconkit-render-"));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

describe("render & geometry", () => {
  it("renders foregroundSvg to a 432x432 PNG", async () => {
    const spec: IconSpec = {
      source: { kind: "symbol", value: "car", set: "lucide" },
      fgColor: "#FFFFFF",
      background: { kind: "solid", color: "#1E88E5" },
      padding: 22,
      shape: "squircle",
      monochrome: false,
    };
    const png = await svgToPng(foregroundSvg(spec, 432), 432);
    const meta = await sharp(png).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(432);
    expect(meta.height).toBe(432);
  });

  it("embeds Poppins font and monogram characters in text foregroundSvg", () => {
    const spec: IconSpec = {
      source: { kind: "text", value: "IK", set: "auto" },
      fgColor: "#FFFFFF",
      background: { kind: "solid", color: "#000000" },
      padding: 22,
      shape: "squircle",
      monochrome: false,
    };
    const svg = foregroundSvg(spec, 256);
    expect(svg).toContain('font-family="Poppins"');
    expect(svg).toContain(">IK</text>");
  });

  it("decreases monogramLayout font sizes with character count", () => {
    const one = monogramLayout("A");
    const two = monogramLayout("AB");
    const three = monogramLayout("ABC");
    expect(one.fontSize).toBeGreaterThan(two.fontSize);
    expect(two.fontSize).toBeGreaterThan(three.fontSize);
    expect(() => monogramLayout("")).toThrow();
    expect(() => monogramLayout("ABCD")).toThrow();
  });

  it("applies circle mask with transparent corner and opaque center", async () => {
    const spec: IconSpec = {
      source: { kind: "symbol", value: "home", set: "auto" },
      fgColor: "#FFFFFF",
      background: { kind: "solid", color: "#2563EB" },
      padding: 22,
      shape: "circle",
      monochrome: false,
    };
    const size = 128;
    const png = await renderLayeredPng(spec, size, { shape: "circle" });
    const { data, info } = await sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    expect(info.width).toBe(size);
    expect(info.height).toBe(size);
    expect(info.channels).toBe(4);

    // Top-left corner (0, 0) must be fully transparent
    const cornerAlpha = data[3];
    expect(cornerAlpha).toBe(0);

    // Center pixel (64, 64) must be fully opaque
    const centerIdx = (Math.floor(size / 2) * size + Math.floor(size / 2)) * 4;
    const centerAlpha = data[centerIdx + 3];
    expect(centerAlpha).toBe(255);
  });

  it("writes a valid ICO container header and directory entries", async () => {
    const spec: IconSpec = {
      source: { kind: "text", value: "I", set: "auto" },
      fgColor: "#FFFFFF",
      background: { kind: "solid", color: "#2563EB" },
      padding: 22,
      shape: "squircle",
      monochrome: false,
    };
    const sizes = [16, 32, 48];
    const images = await Promise.all(
      sizes.map(async (size) => ({
        size,
        png: await renderLayeredPng(spec, size, { shape: "squircle" }),
      })),
    );
    const ico = buildIco(images);

    // Header: 00 00 01 00 + count (3)
    expect(ico[0]).toBe(0x00);
    expect(ico[1]).toBe(0x00);
    expect(ico[2]).toBe(0x01);
    expect(ico[3]).toBe(0x00);
    expect(ico.readUInt16LE(4)).toBe(3);

    // Check each 16-byte ICONDIRENTRY
    for (let i = 0; i < sizes.length; i++) {
      const base = 6 + i * 16;
      expect(ico.readUInt8(base)).toBe(sizes[i]);
      expect(ico.readUInt8(base + 1)).toBe(sizes[i]);
      expect(ico.readUInt16LE(base + 4)).toBe(1);
      expect(ico.readUInt16LE(base + 6)).toBe(32);
      expect(ico.readUInt32LE(base + 8)).toBe(images[i].png.length);
      const offset = ico.readUInt32LE(base + 12);
      // Verify PNG signature at payload offset
      expect(ico.subarray(offset, offset + 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    }
  });

  it("parses colors and gradients and generates deterministic squircle paths", () => {
    expect(parseHex("#abc")).toBe("#AABBCC");
    expect(parseHex("1e88e5")).toBe("#1E88E5");
    expect(() => parseHex("not-a-color")).toThrow("Invalid color: not-a-color");

    const grad = parseGradient("#0ea5e9,#6366f1,120");
    expect(grad).toEqual({ kind: "linear", from: "#0EA5E9", to: "#6366F1", angle: 120 });

    const p1 = squirclePath();
    const p2 = squirclePath();
    expect(p1).toBe(p2);
    expect(p1.startsWith("M")).toBe(true);
    expect(p1.endsWith("Z")).toBe(true);
  });

  it("embeds PNG and SVG images and rejects unsupported extensions", async () => {
    const dir = makeTmpDir();
    const pngPath = path.join(dir, "sample.png");
    const svgPath = path.join(dir, "sample.svg");
    const badPath = path.join(dir, "sample.bmp");

    const samplePng = await sharp({
      create: { width: 64, height: 32, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } },
    })
      .png()
      .toBuffer();
    writeFileSync(pngPath, samplePng);
    writeFileSync(
      svgPath,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#fff"/></svg>',
    );
    writeFileSync(badPath, "bad");

    const baseSpec: Omit<IconSpec, "source"> = {
      fgColor: "#FFFFFF",
      background: { kind: "solid", color: "#2563EB" },
      padding: 22,
      shape: "squircle",
      monochrome: false,
    };

    const renderedPng = await renderLayeredPng(
      { ...baseSpec, source: { kind: "image", value: pngPath, set: "auto" } },
      128,
      { shape: "squircle" },
    );
    expect((await sharp(renderedPng).metadata()).width).toBe(128);

    const renderedSvg = await renderLayeredPng(
      { ...baseSpec, source: { kind: "image", value: svgPath, set: "auto" } },
      128,
      { shape: "squircle" },
    );
    expect((await sharp(renderedSvg).metadata()).width).toBe(128);

    expect(() =>
      foregroundSvg({ ...baseSpec, source: { kind: "image", value: badPath, set: "auto" } }, 128),
    ).toThrow(/Unsupported image extension/i);
  });
});
