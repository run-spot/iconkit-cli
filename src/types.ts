export type Shape = "squircle" | "circle" | "rounded" | "square";
export type IconSet = "auto" | "material" | "lucide";
export type Platform = "android" | "ios" | "desktop" | "web";
export type SourceKind = "symbol" | "text" | "emoji" | "image";

export interface Source {
  kind: SourceKind;
  value: string;   // symbol name, 1-3 char text, emoji, or image file path
  set: IconSet;    // only meaningful for kind === "symbol"
}

export type Background =
  | { kind: "solid"; color: string }                       // "#RRGGBB"
  | { kind: "linear"; from: string; to: string; angle: number }; // angle in degrees

export interface IconSpec {
  source: Source;
  fgColor: string;      // "#RRGGBB", default "#FFFFFF"
  background: Background;
  padding: number;      // percent of canvas per side, 0..45, default 22
  shape: Shape;         // default "squircle"
  monochrome: boolean;  // default false
}

export interface GeneratedFile {
  path: string;
  width: number;
  height: number;
}

export interface Manifest {
  outDir: string;
  spec: IconSpec;
  resolvedSymbol?: { name: string; set: "material" | "lucide" | "twemoji" };
  files: GeneratedFile[];
  preview?: GeneratedFile;
}
