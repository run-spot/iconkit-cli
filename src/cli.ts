import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { parseGradient, parseHex } from "./color.js";
import { generate } from "./generate.js";
import { searchSymbols, setStats, twemojiCount } from "./symbols.js";
import type { Background, IconSet, IconSpec, Platform, Shape, Source } from "./types.js";

const VALID_SETS: readonly IconSet[] = ["auto", "material", "lucide"];
const VALID_SHAPES: readonly Shape[] = ["squircle", "circle", "rounded", "square"];
const VALID_PLATFORMS: readonly Platform[] = ["android", "ios", "desktop", "web"];

function readPackageVersion(): string {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  for (const rel of ["../package.json", "./package.json"]) {
    const candidate = path.resolve(dir, rel);
    if (existsSync(candidate)) {
      const pkg = JSON.parse(readFileSync(candidate, "utf8")) as { version?: string };
      if (pkg.version) return pkg.version;
    }
  }
  return "0.1.0";
}

interface RawGenerateOpts {
  symbol?: string;
  set: string;
  text?: string;
  emoji?: string;
  image?: string;
  bg?: string;
  gradient?: string;
  fgColor: string;
  padding: string;
  shape: string;
  monochrome?: boolean;
  platforms: string;
  out: string;
  preview?: boolean;
  iosAllSizes?: boolean;
  json?: boolean;
}

function parseSet(raw: string): IconSet {
  if ((VALID_SETS as readonly string[]).includes(raw)) {
    return raw as IconSet;
  }
  throw new Error(`Invalid set "${raw}". Valid values: ${VALID_SETS.join(", ")}.`);
}

function parseShape(raw: string): Shape {
  if ((VALID_SHAPES as readonly string[]).includes(raw)) {
    return raw as Shape;
  }
  throw new Error(`Invalid shape "${raw}". Valid values: ${VALID_SHAPES.join(", ")}.`);
}

function parsePlatforms(raw: string): Platform[] {
  const parts = raw
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter((p) => p.length > 0);
  if (parts.length === 0) {
    throw new Error(`No platforms specified. Valid values: ${VALID_PLATFORMS.join(", ")}.`);
  }
  const invalid = parts.filter((p) => !(VALID_PLATFORMS as readonly string[]).includes(p));
  if (invalid.length > 0) {
    throw new Error(
      `Unknown platform(s): ${invalid.join(", ")}. Valid values: ${VALID_PLATFORMS.join(", ")}.`,
    );
  }
  return Array.from(new Set(parts)) as Platform[];
}

function parseSource(opts: RawGenerateOpts, iconSet: IconSet): Source {
  const provided: Array<{ kind: Source["kind"]; value: string }> = [];
  if (opts.symbol !== undefined) provided.push({ kind: "symbol", value: opts.symbol });
  if (opts.text !== undefined) provided.push({ kind: "text", value: opts.text });
  if (opts.emoji !== undefined) provided.push({ kind: "emoji", value: opts.emoji });
  if (opts.image !== undefined) provided.push({ kind: "image", value: opts.image });

  if (provided.length !== 1) {
    throw new Error("Provide exactly one of --symbol, --text, --emoji, --image");
  }

  return {
    kind: provided[0].kind,
    value: provided[0].value,
    set: iconSet,
  };
}

function describeSource(
  spec: IconSpec,
  resolvedSymbol?: { name: string; set: "material" | "lucide" | "twemoji" },
): string {
  switch (spec.source.kind) {
    case "symbol":
      return resolvedSymbol
        ? `symbol ${resolvedSymbol.set}/${resolvedSymbol.name}`
        : `symbol ${spec.source.value}`;
    case "text":
      return `text "${spec.source.value}"`;
    case "emoji":
      return resolvedSymbol
        ? `emoji ${spec.source.value} (${resolvedSymbol.set}/${resolvedSymbol.name})`
        : `emoji ${spec.source.value}`;
    case "image":
      return `image ${spec.source.value}`;
  }
}

function addIconOptions(cmd: Command): Command {
  return cmd
    .option("--symbol <name>", "icon name from a bundled set")
    .option("--set <set>", "icon set to search (auto|material|lucide)", "auto")
    .option("--text <chars>", "1-3 character monogram")
    .option("--emoji <emoji>", "emoji from bundled twemoji set")
    .option("--image <path>", "PNG or SVG image file")
    .option("--bg <hex>", "solid background color (default: #2563EB)")
    .option("--gradient <hex1,hex2[,angle]>", "linear gradient background (default angle: 135)")
    .option("--fg-color <hex>", "foreground color", "#FFFFFF")
    .option("--padding <number>", "safe-zone padding percent (0-45)", "22")
    .option("--shape <shape>", "mask shape (squircle|circle|rounded|square)", "squircle")
    .option("--monochrome", "add Android 13+ monochrome layer", false)
    .option(
      "--platforms <list>",
      "comma-separated list of android,ios,desktop,web",
      "android,ios,desktop,web",
    )
    .option("--out <dir>", "output directory", "iconkit-out")
    .option("--preview", "also write preview.png", false)
    .option("--ios-all-sizes", "emit legacy iOS icon size set", false)
    .option("--json", "print manifest JSON to stdout", false);
}

async function runGenerateAction(opts: RawGenerateOpts, previewOnly: boolean): Promise<void> {
  const iconSet = parseSet(opts.set);
  const source = parseSource(opts, iconSet);
  const shape = parseShape(opts.shape);
  const fgColor = parseHex(opts.fgColor);

  const padding = Number(opts.padding);
  if (!Number.isFinite(padding) || padding < 0 || padding > 45) {
    throw new Error(`Invalid padding "${opts.padding}". Must be a number between 0 and 45.`);
  }

  let background: Background;
  if (opts.bg !== undefined && opts.gradient !== undefined) {
    process.stderr.write(
      "iconkit: warning: both --bg and --gradient provided; using --gradient\n",
    );
    background = parseGradient(opts.gradient);
  } else if (opts.gradient !== undefined) {
    background = parseGradient(opts.gradient);
  } else {
    background = { kind: "solid", color: parseHex(opts.bg ?? "#2563EB") };
  }

  const platforms: Platform[] = previewOnly ? [] : parsePlatforms(opts.platforms);

  const spec: IconSpec = {
    source,
    fgColor,
    background,
    padding,
    shape,
    monochrome: Boolean(opts.monochrome),
  };

  const manifest = await generate({
    spec,
    outDir: opts.out,
    platforms,
    preview: Boolean(opts.preview),
    previewOnly,
    iosAllSizes: Boolean(opts.iosAllSizes),
  });

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
    return;
  }

  const lines = [
    `iconkit — ${describeSource(spec, manifest.resolvedSymbol)}`,
    `  out: ${manifest.outDir}`,
    `  platforms: ${previewOnly ? "preview" : platforms.join(", ")}`,
    `  files: ${manifest.files.length}`,
  ];
  if (manifest.preview) {
    lines.push(`  preview: ${path.join(manifest.outDir, manifest.preview.path)}`);
  }
  process.stdout.write(`${lines.join("\n")}\n`);
}

function buildProgram(): Command {
  const program = new Command();

  program
    .name("iconkit")
    .version(readPackageVersion())
    .description(
      "Zero-AI, agent-friendly CLI for generating Android Adaptive Icons, iOS AppIcons, and Desktop/Web icons (IconKitchen for the CLI).",
    );

  const generateCmd = program
    .command("generate")
    .description("Generate app icons for Android, iOS, desktop, and web");
  addIconOptions(generateCmd).action(async (opts: RawGenerateOpts) => {
    await runGenerateAction(opts, false);
  });

  const previewCmd = program
    .command("preview")
    .description("Generate only the contact-sheet preview.png");
  addIconOptions(previewCmd).action(async (opts: RawGenerateOpts) => {
    await runGenerateAction(opts, true);
  });

  program
    .command("search <query>")
    .description("Search bundled symbol icon sets")
    .option("--set <set>", "icon set to search (auto|material|lucide)", "auto")
    .option("--limit <n>", "maximum results to return", "20")
    .option("--json", "print results as JSON", false)
    .action((query: string, opts: { set: string; limit: string; json?: boolean }) => {
      const iconSet = parseSet(opts.set);
      const limit = Number(opts.limit);
      if (!Number.isInteger(limit) || limit < 1) {
        throw new Error(`Invalid limit "${opts.limit}". Must be a positive integer.`);
      }
      const results = searchSymbols(query, { set: iconSet, limit });
      if (opts.json) {
        process.stdout.write(`${JSON.stringify({ query, results }, null, 2)}\n`);
        return;
      }
      if (results.length === 0) {
        process.stderr.write(`No symbols match "${query}".\n`);
        process.exit(1);
      }
      for (const item of results) {
        process.stdout.write(`${item.set}/${item.name}\n`);
      }
    });

  program
    .command("sets")
    .description("List bundled icon sets and icon counts")
    .option("--json", "print set stats as JSON", false)
    .action((opts: { json?: boolean }) => {
      const stats = [
        ...setStats(),
        { set: "twemoji" as const, count: twemojiCount() },
      ];
      if (opts.json) {
        process.stdout.write(`${JSON.stringify({ sets: stats }, null, 2)}\n`);
        return;
      }
      for (const s of stats) {
        process.stdout.write(`${s.set.padEnd(9)} ${s.count} icons\n`);
      }
    });

  return program;
}

async function main(): Promise<void> {
  const program = buildProgram();
  const rawArgs = process.argv.slice(2);
  const subcommands = new Set(["generate", "preview", "search", "sets", "help"]);
  const rootFlags = new Set(["-V", "--version", "-h", "--help"]);

  const effectiveArgs =
    rawArgs.length > 0 && !subcommands.has(rawArgs[0]) && !rootFlags.has(rawArgs[0])
      ? ["generate", ...rawArgs]
      : rawArgs;

  await program.parseAsync([process.argv[0], process.argv[1], ...effectiveArgs]);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`iconkit: ${message}\n`);
  if (process.env.ICONKIT_DEBUG === "1" && err instanceof Error && err.stack) {
    process.stderr.write(`${err.stack}\n`);
  }
  process.exit(1);
});
