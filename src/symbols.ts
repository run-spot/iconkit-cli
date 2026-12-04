import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { IconSet } from "./types.js";

const require = createRequire(import.meta.url);

export interface SymbolInfo {
  name: string;
  set: "material" | "lucide" | "twemoji";
  width: number;
  height: number;
  left: number;
  top: number;
  body: string;
}

interface IconifyIcon {
  body: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
}

interface IconifyAlias {
  parent: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
}

interface IconifyJson {
  prefix: string;
  icons: Record<string, IconifyIcon>;
  aliases?: Record<string, IconifyAlias>;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
}

type ConcreteSet = "material" | "lucide" | "twemoji";

const SET_PACKAGES: Record<ConcreteSet, string> = {
  material: "@iconify-json/material-symbols/icons.json",
  lucide: "@iconify-json/lucide/icons.json",
  twemoji: "@iconify-json/twemoji/icons.json",
};

const cache = new Map<ConcreteSet, IconifyJson>();
let twemojiCharsCache: Record<string, string> | null = null;

function loadSet(set: ConcreteSet): IconifyJson {
  const cached = cache.get(set);
  if (cached) return cached;
  const jsonPath = require.resolve(SET_PACKAGES[set]);
  const data = JSON.parse(readFileSync(jsonPath, "utf8")) as IconifyJson;
  cache.set(set, data);
  return data;
}

function loadTwemojiChars(): Record<string, string> {
  if (twemojiCharsCache) return twemojiCharsCache;
  const charsPath = require.resolve("@iconify-json/twemoji/chars.json");
  twemojiCharsCache = JSON.parse(readFileSync(charsPath, "utf8")) as Record<string, string>;
  return twemojiCharsCache;
}

function resolveIconInData(
  data: IconifyJson,
  name: string,
  set: ConcreteSet,
  outputName: string = name,
): SymbolInfo | null {
  let widthOverride: number | undefined;
  let heightOverride: number | undefined;
  let leftOverride: number | undefined;
  let topOverride: number | undefined;

  let currentName = name;
  let icon: IconifyIcon | undefined = data.icons[currentName];

  let hops = 0;
  while (!icon && data.aliases && data.aliases[currentName] && hops < 5) {
    const alias = data.aliases[currentName];
    widthOverride ??= alias.width;
    heightOverride ??= alias.height;
    leftOverride ??= alias.left;
    topOverride ??= alias.top;
    currentName = alias.parent;
    icon = data.icons[currentName];
    hops += 1;
  }

  if (!icon) return null;

  return {
    name: outputName,
    set,
    width: widthOverride ?? icon.width ?? data.width ?? 24,
    height: heightOverride ?? icon.height ?? data.height ?? 24,
    left: leftOverride ?? icon.left ?? data.left ?? 0,
    top: topOverride ?? icon.top ?? data.top ?? 0,
    body: icon.body,
  };
}

export function findSymbol(name: string, set: IconSet = "auto"): SymbolInfo | null {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, "-");
  if (!normalized) return null;

  const dashForm = normalized.replace(/_/g, "-");
  const underscoreForm = normalized.replace(/-/g, "_");
  const exactCandidates = Array.from(new Set([normalized, dashForm, underscoreForm]));

  const sets: Array<"material" | "lucide"> =
    set === "auto" ? ["material", "lucide"] : [set];

  // 1. Exact matches always win
  for (const s of sets) {
    const data = loadSet(s);
    for (const candidate of exactCandidates) {
      const found = resolveIconInData(data, candidate, s, candidate);
      if (found) return found;
    }
  }

  // 2. Prefix match: shortest icon name that starts with the query
  const query = dashForm;
  let bestPrefix: { set: "material" | "lucide"; name: string } | null = null;
  for (const s of sets) {
    const data = loadSet(s);
    for (const key of Object.keys(data.icons)) {
      if (key.startsWith(query)) {
        if (
          !bestPrefix ||
          key.length < bestPrefix.name.length ||
          (key.length === bestPrefix.name.length && s === bestPrefix.set && key < bestPrefix.name)
        ) {
          bestPrefix = { set: s, name: key };
        }
      }
    }
  }
  if (bestPrefix) {
    return resolveIconInData(loadSet(bestPrefix.set), bestPrefix.name, bestPrefix.set);
  }

  // 3. Substring match when query has no '-'
  if (!query.includes("-")) {
    let bestContains: { set: "material" | "lucide"; name: string } | null = null;
    for (const s of sets) {
      const data = loadSet(s);
      for (const key of Object.keys(data.icons)) {
        if (key.includes(query)) {
          if (
            !bestContains ||
            key.length < bestContains.name.length ||
            (key.length === bestContains.name.length &&
              s === bestContains.set &&
              key < bestContains.name)
          ) {
            bestContains = { set: s, name: key };
          }
        }
      }
    }
    if (bestContains) {
      return resolveIconInData(loadSet(bestContains.set), bestContains.name, bestContains.set);
    }
  }

  return null;
}

export function searchSymbols(
  query: string,
  options?: { set?: IconSet; limit?: number },
): Array<{ name: string; set: "material" | "lucide" }> {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const limit = options?.limit ?? 20;
  const set = options?.set ?? "auto";
  const sets: Array<"material" | "lucide"> =
    set === "auto" ? ["material", "lucide"] : [set];

  const matches: Array<{ name: string; set: "material" | "lucide"; rank: number }> = [];

  for (const s of sets) {
    const data = loadSet(s);
    for (const key of Object.keys(data.icons)) {
      const lower = key.toLowerCase();
      if (!lower.includes(q)) continue;
      const rank = lower === q ? 0 : lower.startsWith(q) ? 1 : 2;
      matches.push({ name: key, set: s, rank });
    }
  }

  matches.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    const cmp = a.name.localeCompare(b.name);
    if (cmp !== 0) return cmp;
    return a.set === b.set ? 0 : a.set === "material" ? -1 : 1;
  });

  return matches.slice(0, Math.max(0, limit)).map(({ name, set: s }) => ({ name, set: s }));
}

export function emojiToSymbol(emoji: string): SymbolInfo | null {
  const trimmed = emoji.trim();
  if (!trimmed) return null;

  const codePoints = Array.from(trimmed).map((ch) =>
    ch.codePointAt(0)!.toString(16).toLowerCase(),
  );
  if (codePoints.length === 0) return null;

  const candidates: string[] = [];
  const pushUnique = (cand: string) => {
    if (cand && !candidates.includes(cand)) {
      candidates.push(cand);
    }
  };

  // 1. All code points joined with '-'
  pushUnique(codePoints.join("-"));

  // 2. With 'fe0f' variation selectors removed
  const withoutFe0f = codePoints.filter((cp) => cp !== "fe0f");
  pushUnique(withoutFe0f.join("-"));

  // 3. ZWJ ('200d') segments split: first code point alone and each ZWJ-joined segment
  if (codePoints.includes("200d")) {
    pushUnique(codePoints[0]);
    const segments: string[][] = [];
    let current: string[] = [];
    for (const cp of codePoints) {
      if (cp === "200d") {
        if (current.length > 0) segments.push(current);
        current = [];
      } else {
        current.push(cp);
      }
    }
    if (current.length > 0) segments.push(current);

    for (const seg of segments) {
      pushUnique(seg.join("-"));
      pushUnique(seg.filter((cp) => cp !== "fe0f").join("-"));
    }
  }

  const data = loadSet("twemoji");
  const chars = loadTwemojiChars();

  for (const cand of candidates) {
    const direct = resolveIconInData(data, cand, "twemoji", cand);
    if (direct) return direct;

    const iconName = chars[cand];
    if (iconName) {
      const mapped = resolveIconInData(data, iconName, "twemoji", cand);
      if (mapped) return mapped;
    }
  }

  return null;
}

export function setStats(): Array<{ set: "material" | "lucide"; count: number }> {
  return [
    { set: "material", count: Object.keys(loadSet("material").icons).length },
    { set: "lucide", count: Object.keys(loadSet("lucide").icons).length },
  ];
}

export function twemojiCount(): number {
  return Object.keys(loadSet("twemoji").icons).length;
}
