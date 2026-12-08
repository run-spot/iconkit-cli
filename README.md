<div align="center">

# iconkit-cli

**Production-ready Android, iOS, desktop, and web app icons from one terminal command — offline, deterministic, and built for agents.**

[![CI](https://github.com/run-spot/iconkit-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/run-spot/iconkit-cli/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Zero AI](https://img.shields.io/badge/AI-zero--AI-8B5CF6)](#why)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

<img src="docs/assets/preview-symbol.png" alt="iconkit preview sheet: a Lucide car symbol rendered as Android Circle, Android Squircle, Android Monochrome, and iOS AppIcon tiles" width="100%">

<sub>One command, one contact sheet: Android circle, Android squircle, Android 13+ monochrome, and iOS AppIcon.</sub>

</div>

Zero-AI, agent-friendly CLI for generating Android Adaptive Icons, iOS AppIcons, and Desktop/Web icons ("IconKitchen for the CLI").

## Showcase

Every preview sheet below is the `--preview` contact sheet (`preview.png`, 1184×364) produced by the one-line command underneath it: Android Circle, Android Squircle, Android Monochrome, and iOS AppIcon, side by side.

### Symbol

<img src="docs/assets/preview-symbol.png" alt="Lucide car symbol on a blue background, shown as Android circle, squircle, monochrome, and iOS AppIcon tiles" width="100%">

```bash
npx @run-spot/iconkit-cli generate --symbol car --set lucide --bg "#1E88E5" --monochrome --preview --out icons
```

### Gradient Monogram

<img src="docs/assets/preview-gradient.png" alt="IK monogram in Poppins Bold on a blue-to-indigo linear gradient, shown as Android circle, squircle, monochrome, and iOS AppIcon tiles" width="100%">

```bash
npx @run-spot/iconkit-cli generate --text IK --gradient "#0EA5E9,#6366F1,120" --preview --out icons
```

### Emoji

<img src="docs/assets/preview-emoji.png" alt="Twemoji car emoji on a cream background, shown as Android circle, squircle, monochrome, and iOS AppIcon tiles" width="100%">

```bash
npx @run-spot/iconkit-cli generate --emoji "🚗" --bg "#FEF3C7" --preview --out icons
```

## Why

Generating production app icons across Android (adaptive foreground/background/monochrome + legacy densities), iOS (`AppIcon.appiconset` + `Contents.json`), desktop, and web usually means clicking through web UIs or wiring up brittle scripts. `iconkit` brings IconKitchen's workflow to the terminal:

- **100% offline after `npm install`** — bundles Material Symbols, Lucide, Twemoji, and Poppins Bold locally.
- **Deterministic** — pure SVG geometry rendered via `resvg` and `sharp`, with zero system-font dependency.
- **Zero AI, zero network, zero prompts** — no API keys, no telemetry, no interactive stdin.

## Install / Use

Run directly with `npx`:

```bash
npx @run-spot/iconkit-cli generate --symbol car --bg "#1E88E5" --out icons
```

Or straight from GitHub (works before the first npm publish; `prepare` builds `dist/` on install):

```bash
npx --yes github:run-spot/iconkit-cli generate --symbol car --bg "#1E88E5" --out icons
```

Or install globally:

```bash
npm install -g @run-spot/iconkit-cli
iconkit generate --symbol car --bg "#1E88E5" --out icons
```

Bare `iconkit [options]` (when the first argument is not a subcommand) is equivalent to `iconkit generate [options]`.

## Quick start

```bash
# 1. Bundled symbol (auto searches Material Symbols then Lucide)
iconkit generate --symbol home --bg "#2563EB" --out icons

# 2. Specific icon set
iconkit generate --symbol car --set lucide --bg "#1E88E5" --out icons

# 3. 1–3 character text monogram (rendered with bundled Poppins Bold)
iconkit generate --text IK --bg "#0F172A" --fg-color "#FFFFFF" --out icons

# 4. Emoji (resolved offline via bundled Twemoji)
iconkit generate --emoji "🚗" --bg "#FEF3C7" --out icons

# 5. Custom PNG or SVG image
iconkit generate --image ./logo.svg --bg "#111827" --padding 18 --out icons

# 6. Linear gradient background (hex1,hex2[,angle], default angle 135)
iconkit generate --text IK --gradient "#0EA5E9,#6366F1,120" --out icons

# 7. Android 13+ themed monochrome layer + contact-sheet preview
iconkit generate --symbol car --set lucide --bg "#1E88E5" --monochrome --preview --out icons

# 8. Preview only (writes preview.png without platform bundles)
iconkit preview --symbol car --set lucide --bg "#1E88E5" --out icons

# 9. Legacy iOS full AppIcon size matrix (18 entries in Contents.json)
iconkit generate --symbol home --platforms ios --ios-all-sizes --out icons

# 10. Search bundled symbols
iconkit search gauge --limit 5

# 11. List bundled icon sets and counts
iconkit sets
```

## Options

| Flag | Meaning | Default |
|---|---|---|
| `--symbol <name>` | Icon name from a bundled set | — |
| `--set <auto\|material\|lucide>` | Which symbol set to search | `auto` |
| `--text <chars>` | 1–3 character monogram | — |
| `--emoji <emoji>` | Emoji (offline Twemoji set) | — |
| `--image <path>` | PNG or SVG image file | — |
| `--bg <hex>` | Solid background (`#RGB`, `#RRGGBB`, or `RRGGBB`) | `#2563EB` |
| `--gradient <hex1,hex2[,angle]>` | Linear gradient background (default angle `135`) | — |
| `--fg-color <hex>` | Foreground color for symbols and text | `#FFFFFF` |
| `--padding <number>` | Safe-zone padding percent per side (`0`–`45`) | `22` |
| `--shape <squircle\|circle\|rounded\|square>` | Mask shape for iOS, desktop, web, and legacy Android | `squircle` |
| `--monochrome` | Add Android 13+ monochrome layer and XML entry | off |
| `--platforms <list>` | Comma-separated list of `android,ios,desktop,web` | `android,ios,desktop,web` |
| `--out <dir>` | Output directory | `iconkit-out` |
| `--preview` | Also write `preview.png` (`1184×364` contact sheet) | off |
| `--ios-all-sizes` | Emit legacy iOS size set (18 `Contents.json` entries) | off |
| `--json` | Print manifest JSON to stdout instead of summary text | off |

Additional commands:

- `iconkit preview [options]` — same options as `generate`, writes only `preview.png`.
- `iconkit search <query> [--set auto|material|lucide] [--limit 20] [--json]` — search bundled icon sets.
- `iconkit sets [--json]` — print bundled icon sets and icon counts.

## Output tree

```text
<out>/
├── android/
│   └── res/
│       ├── mipmap-anydpi-v26/
│       │   ├── ic_launcher.xml
│       │   └── ic_launcher_round.xml
│       ├── mipmap-mdpi/          # adaptive 108×108, legacy 48×48
│       ├── mipmap-hdpi/          # adaptive 162×162, legacy 72×72
│       ├── mipmap-xhdpi/         # adaptive 216×216, legacy 96×96
│       ├── mipmap-xxhdpi/        # adaptive 324×324, legacy 144×144
│       └── mipmap-xxxhdpi/       # adaptive 432×432, legacy 192×192
│           ├── ic_launcher_background.png
│           ├── ic_launcher_foreground.png
│           ├── ic_launcher_monochrome.png   # with --monochrome
│           ├── ic_launcher.png
│           └── ic_launcher_round.png
├── ios/
│   └── Assets.xcassets/
│       └── AppIcon.appiconset/
│           ├── AppIcon.png       # 1024×1024 opaque (or 18 legacy entries with --ios-all-sizes)
│           └── Contents.json
├── web/
│   ├── favicon.ico               # 16, 32, 48 PNG-compressed ICO
│   ├── apple-touch-icon.png      # 180×180 opaque
│   ├── icon-192.png              # 192×192 masked per --shape
│   └── icon-512.png              # 512×512 masked per --shape
├── desktop/
│   └── icon.png                  # 512×512 masked per --shape
└── preview.png                   # 1184×364 contact sheet (with --preview)
```

## Safe zone

Every icon is laid out on a **108-unit** design canvas matching Android's `108dp` adaptive icon specification, where OEM launcher masks guarantee visibility of the center **66dp** safe zone. The default `--padding 22` insets artwork by 22% per side, keeping symbols, monograms, emojis, and images cleanly inside the safe zone across circle, squircle, and rounded-square masks.

## For Agents

`iconkit-cli` is designed for non-interactive automation by coding agents:

```bash
# Discover available icons as JSON
npx @run-spot/iconkit-cli search home --limit 10 --json

# Generate icons and receive a structured manifest on stdout
npx @run-spot/iconkit-cli generate --symbol home --bg "#2563EB" --monochrome --preview --out icons --json
```

- **Structured stdout**: `--json` prints a single JSON manifest containing `outDir`, `spec`, optional `resolvedSymbol`, optional `preview`, and `files` (each entry `{ path, width, height }` with relative paths sorted deterministically). No other output is written to stdout.
- **Offline & deterministic**: zero network calls, zero AI APIs, bundled fonts and icon sets only.
- **Exit codes**: `0` on success, `1` on validation or runtime errors (error message prefixed with `iconkit:` on stderr; no stack trace unless `ICONKIT_DEBUG=1`).
- **Non-interactive**: never prompts or reads from stdin.

## Library use

`iconkit-cli` also exports its programmatic API (ESM):

```ts
import { findSymbol, generate } from "@run-spot/iconkit-cli";

const symbol = findSymbol("car", "lucide");
const manifest = await generate({
  spec: {
    source: { kind: "symbol", value: symbol!.name, set: "lucide" },
    fgColor: "#FFFFFF",
    background: { kind: "solid", color: "#1E88E5" },
    padding: 22,
    shape: "squircle",
    monochrome: true,
  },
  outDir: "./icons",
  platforms: ["android", "ios", "desktop", "web"],
  preview: true,
});
```

## License

- `iconkit-cli`: [MIT](./LICENSE) — Copyright (c) 2026 Dong-Yeon Lee.
- Bundled font **Poppins Bold**: SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
- Bundled icon sets:
  - **Lucide** (`@iconify-json/lucide`): ISC License.
  - **Material Symbols** (`@iconify-json/material-symbols`): Apache-2.0 License.
  - **Twemoji** (`@iconify-json/twemoji`): CC-BY 4.0 License.
