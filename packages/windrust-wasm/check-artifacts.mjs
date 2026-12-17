import { readFileSync, statSync } from "node:fs";

for (const path of [
  "dist/index.js",
  "dist/index.d.ts",
  "dist/validation.js",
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

const api = await import("./dist/index.js");
for (const name of [
  "createWasmCompiler", "createWasmCompilerAdapter",
  "createBundledWasmCompiler", "createBundledWasmCompilerAdapter"
]) {
  if (typeof api[name] !== "function") {
    throw new Error(`Cannot pack @windrust/wasm: dist/index.js is missing ${name}`);
  }
}
const module = new WebAssembly.Module(readFileSync(new URL("dist/bindings/windrust_wasm_bg.wasm", import.meta.url)));
const bindings = await import("./dist/bindings/windrust_wasm.js");
bindings.initSync({ module });
const compiler = new bindings.WasmCompiler(false);
try {
  compiler.updateSource("check", "flex");
  if (!compiler.build().css.includes("display:flex")) {
    throw new Error("Cannot pack @windrust/wasm: compiler smoke test did not produce flex CSS");
  }
} finally {
  compiler.free();
}
