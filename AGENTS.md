# AGENTS.md

Guidelines for coding agents working in `iconkit-cli`.

## Environment & Commands

- In non-interactive shells on macOS, `node` and `npm` may not be in the default `PATH`. Prefix commands with:
  ```bash
  export PATH=/usr/local/bin:$PATH
  ```
- Verification commands (run all of these after any change):
  ```bash
  npm run typecheck
  npm run build
  npm test
  ```

## Core Invariants

1. **Zero network, zero AI, deterministic rendering**:
   - Never add network requests, telemetry, AI calls, or interactive prompts.
   - Always render text using the bundled `assets/fonts/Poppins-Bold.ttf` with `loadSystemFonts: false` in `@resvg/resvg-js` so output is deterministic across macOS and Linux CI with no system-font dependency.
   - Load Iconify JSON packages lazily via `createRequire(import.meta.url)` + `require.resolve(...)` (never `import ... with { type: "json" }`).

2. **Platform output pixel dimensions are locked by tests**:
   - Every platform output file path and exact pixel size (Android adaptive/legacy density table, Android adaptive XML, iOS single-size and 18-entry `--ios-all-sizes` table, web/desktop PNGs and ICO, and `1184×364` preview sheet) is asserted in `test/generate.test.ts` and `test/preview.test.ts`.
   - Any intentional layout or output change must update the corresponding assertions in `test/generate.test.ts` and `test/preview.test.ts`.

3. **Build packaging**:
   - `scripts/build.mjs` bundles `src/cli.ts` -> `dist/cli.js` (with `#!/usr/bin/env node` and `0o755`) and `src/index.ts` -> `dist/index.js` using esbuild with `packages: "external"`.
   - `pretest` runs `npm run build`, so `test/cli.test.ts` exercises the compiled `dist/cli.js` binary directly.

## Source Map (`src/`)

- `src/cli.ts` — Commander CLI (`generate`, bare default, `preview`, `search`, `sets`), flag validation, human/JSON output, exit codes.
- `src/index.ts` — Public ESM library re-exports.
- `src/types.ts` — Shared TypeScript interfaces (`IconSpec`, `Background`, `Manifest`, etc.).
- `src/color.ts` — Hex/gradient parsing and SVG `<linearGradient>` generation.
- `src/shapes.ts` — Shape SVG elements and deterministic `n = 4` superellipse squircle path.
- `src/symbols.ts` — Lazy cached loaders for Material Symbols, Lucide, and Twemoji (`icons.json` + `chars.json`), symbol lookup, search, and emoji resolution.
- `src/svg.ts` — 108-unit canvas SVG builders (`foregroundSvg`, `backgroundSvg`, `shapeMaskSvg`, `monogramLayout`).
- `src/render.ts` — `svgToPng` (`@resvg/resvg-js` + bundled Poppins) and `renderLayeredPng` (`sharp` compositing, masking, opaque flattening, monochrome silhouette).
- `src/ico.ts` — Multi-size PNG-compressed ICO container writer.
- `src/platforms/android.ts` — Android adaptive icon XMLs and `mdpi`–`xxxhdpi` layers/legacy PNGs.
- `src/platforms/ios.ts` — iOS `AppIcon.appiconset` (modern single-size 1024px and `--ios-all-sizes` 18-entry matrix).
- `src/platforms/web.ts` — Web (`favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`) and desktop (`desktop/icon.png`) writers.
- `src/preview.ts` — `1184×364` four-tile contact-sheet preview renderer (`preview.png`).
- `src/generate.ts` — Top-level orchestration, source resolution, deterministic manifest assembly.
