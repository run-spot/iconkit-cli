import type { Shape } from "./types.js";

export const SHAPE_CANVAS = 108;
const SQUIRCLE_EXPONENT = 4;
const SQUIRCLE_STEPS = 180;

function round3(value: number): number {
  const n = Math.round(value * 1000) / 1000;
  return Object.is(n, -0) ? 0 : n;
}

export function squirclePath(): string {
  const half = SHAPE_CANVAS / 2;
  const exp = 2 / SQUIRCLE_EXPONENT;
  const parts: string[] = [];

  for (let i = 0; i < SQUIRCLE_STEPS; i++) {
    const t = (2 * Math.PI * i) / SQUIRCLE_STEPS;
    const cosT = Math.cos(t);
    const sinT = Math.sin(t);
    const x = round3(half + half * Math.sign(cosT) * Math.pow(Math.abs(cosT), exp));
    const y = round3(half + half * Math.sign(sinT) * Math.pow(Math.abs(sinT), exp));
    parts.push(`${i === 0 ? "M" : "L"}${x} ${y}`);
  }

  parts.push("Z");
  return parts.join(" ");
}

export function shapeElement(shape: Shape, fill = "#FFFFFF"): string {
  switch (shape) {
    case "square":
      return `<rect x="0" y="0" width="108" height="108" fill="${fill}"/>`;
    case "rounded":
      return `<rect x="0" y="0" width="108" height="108" rx="24" fill="${fill}"/>`;
    case "circle":
      return `<circle cx="54" cy="54" r="54" fill="${fill}"/>`;
    case "squircle":
      return `<path d="${squirclePath()}" fill="${fill}"/>`;
  }
}
