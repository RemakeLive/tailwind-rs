// Build-time declaration for the subset of the wasm-bindgen glue this adapter uses.
import type { WasmCompilerConstructor, WasmCompilerOptions } from "../index.js";

export const WasmCompiler: WasmCompilerConstructor;
export default function init(options?: {
  module_or_path: NonNullable<WasmCompilerOptions["moduleSource"]>;
}): Promise<unknown>;
