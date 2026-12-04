import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { backgroundFlatColor } from "./color.js";
import { backgroundSvg, foregroundSvg, shapeMaskSvg } from "./svg.js";
import type { SymbolInfo } from "./symbols.js";
import type { IconSpec, Shape } from "./types.js";

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

function resolveFontPath(): string {
  const candidates = [
    path.resolve(MODULE_DIR, "../assets/fonts/Poppins-Bold.ttf"),
    path.resolve(MODULE_DIR, "./assets/fonts/Poppins-Bold.ttf"),
    path.resolve(MODULE_DIR, "../../assets/fonts/Poppins-Bold.ttf"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    `Bundled font Poppins-Bold.ttf not found. Checked: ${candidates.join(", ")}`,
  );
}

const FONT_PATH = resolveFontPath();

export async function svgToPng(svg: string, size: number): Promise<Buffer> {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: size },
    font: {
      fontFiles: [FONT_PATH],
      loadSystemFonts: false,
      defaultFontFamily: "Poppins",
    },
  });
  const rendered = resvg.render();
  return Buffer.from(rendered.asPng());
}

async function toPureWhiteSilhouette(rgbaPng: Buffer, size: number): Promise<Buffer> {
  const alpha = await sharp(rgbaPng).ensureAlpha().extractChannel("alpha").toBuffer();
  return sharp({
    create: {
      width: size,
      height: size,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .joinChannel(alpha)
    .png()
    .toBuffer();
}

export async function renderLayeredPng(
  spec: IconSpec,
  size: number,
  opts: {
    shape?: Shape | null;
    monochrome?: boolean;
    opaque?: boolean;
    resolvedSymbol?: SymbolInfo | null;
  } = {},
): Promise<Buffer> {
  if (opts.monochrome) {
    let fgPng = await svgToPng(
      foregroundSvg(spec, size, {
        monochrome: true,
        resolvedSymbol: opts.resolvedSymbol,
      }),
      size,
    );
    if (spec.source.kind === "emoji" || spec.source.kind === "image") {
      fgPng = await toPureWhiteSilhouette(fgPng, size);
    }
    if (opts.shape) {
      const maskPng = await svgToPng(shapeMaskSvg(opts.shape, size), size);
      return sharp(fgPng)
        .ensureAlpha()
        .composite([{ input: maskPng, blend: "dest-in" }])
        .png()
        .toBuffer();
    }
    return sharp(fgPng).ensureAlpha().png().toBuffer();
  }

  const [bgPng, fgPng] = await Promise.all([
    svgToPng(backgroundSvg(spec, size), size),
    svgToPng(
      foregroundSvg(spec, size, {
        monochrome: false,
        resolvedSymbol: opts.resolvedSymbol,
      }),
      size,
    ),
  ]);

  let current = await sharp(bgPng)
    .ensureAlpha()
    .composite([{ input: fgPng }])
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (opts.shape) {
    const maskPng = await svgToPng(shapeMaskSvg(opts.shape, size), size);
    current = await sharp(current.data, {
      raw: {
        width: current.info.width,
        height: current.info.height,
        channels: current.info.channels,
      },
    })
      .composite([{ input: maskPng, blend: "dest-in" }])
      .raw()
      .toBuffer({ resolveWithObject: true });
  }

  const pipeline = sharp(current.data, {
    raw: {
      width: current.info.width,
      height: current.info.height,
      channels: current.info.channels,
    },
  });

  if (opts.opaque) {
    return pipeline
      .flatten({ background: backgroundFlatColor(spec.background) })
      .png()
      .toBuffer();
  }

  return pipeline.png().toBuffer();
}
