import { chmodSync, mkdirSync } from "node:fs";
import * as esbuild from "esbuild";

const common = {
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node20",
  packages: "external",
  sourcemap: false,
};

async function main() {
  mkdirSync("dist", { recursive: true });

  await Promise.all([
    esbuild.build({
      ...common,
      entryPoints: ["src/cli.ts"],
      outfile: "dist/cli.js",
      banner: { js: "#!/usr/bin/env node" },
    }),
    esbuild.build({
      ...common,
      entryPoints: ["src/index.ts"],
      outfile: "dist/index.js",
    }),
  ]);

  chmodSync("dist/cli.js", 0o755);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
