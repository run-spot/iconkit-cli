import type { Background } from "./types.js";

export function parseHex(input: string): string {
  const trimmed = input.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const fullMatch = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (fullMatch) {
    return `#${fullMatch[1].toUpperCase()}`;
  }
  throw new Error(`Invalid color: ${input}`);
}

export function parseGradient(input: string): Extract<Background, { kind: "linear" }> {
  const parts = input.split(",").map((s) => s.trim());
  if (parts.length < 2 || parts.length > 3) {
    throw new Error(`Invalid gradient: ${input} (expected hex1,hex2[,angle])`);
  }
  const from = parseHex(parts[0]);
  const to = parseHex(parts[1]);
  let angle = 135;
  if (parts.length === 3 && parts[2] !== "") {
    angle = Number(parts[2]);
    if (!Number.isFinite(angle)) {
      throw new Error(`Invalid gradient angle: ${parts[2]}`);
    }
  }
  return { kind: "linear", from, to, angle };
}

function fmtPct(v: number): string {
  const rounded = Math.round(v * 10000) / 100;
  return `${Object.is(rounded, -0) ? 0 : rounded}%`;
}

export function backgroundSvgDefs(background: Background): string {
  if (background.kind === "solid") {
    return "";
  }
  // 0 deg = left->right, 90 deg = top->bottom, clockwise
  const rad = (background.angle * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const x1 = 0.5 - 0.5 * dx;
  const y1 = 0.5 - 0.5 * dy;
  const x2 = 0.5 + 0.5 * dx;
  const y2 = 0.5 + 0.5 * dy;

  return `<defs><linearGradient id="bg" x1="${fmtPct(x1)}" y1="${fmtPct(y1)}" x2="${fmtPct(x2)}" y2="${fmtPct(y2)}"><stop offset="0%" stop-color="${background.from}"/><stop offset="100%" stop-color="${background.to}"/></linearGradient></defs>`;
}

export function backgroundFill(background: Background): string {
  return background.kind === "solid" ? background.color : "url(#bg)";
}

export function backgroundFlatColor(background: Background): string {
  return background.kind === "solid" ? background.color : background.from;
}
