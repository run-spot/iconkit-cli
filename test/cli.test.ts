import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const CLI_PATH = path.resolve(process.cwd(), "dist/cli.js");
const PKG_VERSION = (
  JSON.parse(readFileSync(path.resolve(process.cwd(), "package.json"), "utf8")) as {
    version: string;
  }
).version;

const tmpDirs: string[] = [];

function makeTmpDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "iconkit-cli-"));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

async function runCli(
  args: string[],
): Promise<{ code: number; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [CLI_PATH, ...args]);
    return { code: 0, stdout, stderr };
  } catch (err: unknown) {
    const e = err as { code?: number; stdout?: string; stderr?: string };
    return {
      code: typeof e.code === "number" ? e.code : 1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? "",
    };
  }
}

describe("cli", () => {
  it("generates a text monogram and prints summary with files count", async () => {
    const outDir = makeTmpDir();
    const res = await runCli(["generate", "--text", "IK", "--bg", "#000000", "--out", outDir]);
    expect(res.code).toBe(0);
    expect(res.stdout).toContain("files:");
    expect(existsSync(path.join(outDir, "desktop/icon.png"))).toBe(true);
  });

  it("prints parseable JSON manifest with --json", async () => {
    const outDir = makeTmpDir();
    const res = await runCli(["generate", "--json", "--symbol", "home", "--out", outDir]);
    expect(res.code).toBe(0);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.files.length).toBeGreaterThan(0);
    expect(parsed.resolvedSymbol).toEqual({ name: "home", set: "material" });
  });

  it("exits 1 with exact error text when no source is provided", async () => {
    const outDir = makeTmpDir();
    const res = await runCli(["generate", "--out", outDir]);
    expect(res.code).toBe(1);
    expect(res.stderr).toContain("Provide exactly one of --symbol, --text, --emoji, --image");
  });

  it("searches symbols and respects --limit", async () => {
    const res = await runCli(["search", "car", "--limit", "3"]);
    expect(res.code).toBe(0);
    const lines = res.stdout.trim().split("\n").filter(Boolean);
    expect(lines).toHaveLength(3);
    for (const line of lines) {
      expect(line).toMatch(/^(material|lucide)\//);
    }
  });

  it("prints package version for --version", async () => {
    const res = await runCli(["--version"]);
    expect(res.code).toBe(0);
    expect(res.stdout.trim()).toBe(PKG_VERSION);
  });

  it("supports bare invocation, preview subcommand, sets, and --bg/--gradient warning", async () => {
    const outBare = makeTmpDir();
    const bareRes = await runCli([
      "--text",
      "A",
      "--bg",
      "#111111",
      "--gradient",
      "#0EA5E9,#6366F1",
      "--platforms",
      "desktop",
      "--out",
      outBare,
    ]);
    expect(bareRes.code).toBe(0);
    expect(bareRes.stderr).toContain("warning");
    expect(existsSync(path.join(outBare, "desktop/icon.png"))).toBe(true);

    const outPreview = makeTmpDir();
    const prevRes = await runCli(["preview", "--symbol", "home", "--out", outPreview]);
    expect(prevRes.code).toBe(0);
    expect(existsSync(path.join(outPreview, "preview.png"))).toBe(true);

    const setsRes = await runCli(["sets"]);
    expect(setsRes.code).toBe(0);
    expect(setsRes.stdout).toContain("material");
    expect(setsRes.stdout).toContain("lucide");
    expect(setsRes.stdout).toContain("twemoji");
  });

  it("rejects unknown platforms and out-of-range padding", async () => {
    const outDir = makeTmpDir();
    const badPlat = await runCli([
      "generate",
      "--symbol",
      "home",
      "--platforms",
      "android,xbox",
      "--out",
      outDir,
    ]);
    expect(badPlat.code).toBe(1);
    expect(badPlat.stderr).toContain("xbox");

    const badPad = await runCli([
      "generate",
      "--symbol",
      "home",
      "--padding",
      "50",
      "--out",
      outDir,
    ]);
    expect(badPad.code).toBe(1);
    expect(badPad.stderr).toContain("padding");
  });
});
