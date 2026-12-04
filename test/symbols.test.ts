import { describe, expect, it } from "vitest";
import { emojiToSymbol, findSymbol, searchSymbols, setStats, twemojiCount } from "../src/symbols.js";

describe("symbols", () => {
  it("finds car in lucide with SVG path body", () => {
    const sym = findSymbol("car", "lucide");
    expect(sym).not.toBeNull();
    expect(sym?.set).toBe("lucide");
    expect(sym?.name).toBe("car");
    expect(sym?.body).toContain("<path");
  });

  it("prefers material for home when set is auto", () => {
    const sym = findSymbol("home", "auto");
    expect(sym).not.toBeNull();
    expect(sym?.set).toBe("material");
    expect(sym?.name).toBe("home");
  });

  it("normalizes uppercase and underscores to dashed icon names", () => {
    const sym = findSymbol("Arrow_Left", "auto");
    expect(sym).not.toBeNull();
    expect(sym?.name).toBe("arrow-left");
    expect(["material", "lucide"]).toContain(sym?.set);
  });

  it("returns null for an unknown symbol", () => {
    expect(findSymbol("definitely-not-a-real-icon-xyz-9999")).toBeNull();
  });

  it("searches symbols, returns lowercase names, and respects limit", () => {
    const results = searchSymbols("car", { limit: 7 });
    expect(results.length).toBe(7);
    for (const r of results) {
      expect(r.name).toBe(r.name.toLowerCase());
      expect(r.name).toContain("car");
      expect(["material", "lucide"]).toContain(r.set);
    }
  });

  it("resolves emojis via bundled twemoji set", () => {
    const car = emojiToSymbol("🚗");
    expect(car).not.toBeNull();
    expect(car?.set).toBe("twemoji");
    expect(car?.name).toBe("1f697");
    expect(car?.body.length).toBeGreaterThan(0);

    // Variation selector emoji (FE0F)
    const heart = emojiToSymbol("❤️");
    expect(heart).not.toBeNull();
    expect(heart?.set).toBe("twemoji");

    // ZWJ emoji sequence
    const dev = emojiToSymbol("👨‍💻");
    expect(dev).not.toBeNull();
    expect(dev?.set).toBe("twemoji");
  });

  it("reports expected bundled icon counts", () => {
    const stats = setStats();
    const mat = stats.find((s) => s.set === "material");
    const luc = stats.find((s) => s.set === "lucide");
    expect(mat?.count).toBeGreaterThan(5000);
    expect(luc?.count).toBeGreaterThan(1000);
    expect(twemojiCount()).toBeGreaterThan(1000);
  });
});
