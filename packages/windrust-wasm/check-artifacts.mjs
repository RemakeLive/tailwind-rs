import { statSync } from "node:fs";

for (const path of [
  "dist/index.js",
  "dist/index.d.ts",
  "dist/bindings/windrust_wasm.js",
  "dist/bindings/windrust_wasm_bg.wasm"
]) {
  const artifact = statSync(new URL(path, import.meta.url), { throwIfNoEntry: false });
  if (!artifact?.isFile() || artifact.size === 0) {
    throw new Error(
      `Cannot pack @windrust/wasm without ${path}. Build the package and run build:bindings after compiling windrust-wasm.`
    );
  }
}
