import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { nodeExecutable, resolveBin } from "./lib/exec.mjs";
import { npmCommand } from "./lib/npm.mjs";

const root = resolve(import.meta.dirname, "..");
const wasmPackage = join(root, "packages", "windrust-wasm");
const npm = npmCommand();
const temporary = mkdtempSync(join(tmpdir(), "windrust-packed-wasm-"));

try {
  const result = execFileSync(npm[0], [
    ...npm.slice(1), "pack", "--json", "--pack-destination", temporary
  ], { cwd: wasmPackage, encoding: "utf8" });
  const [{ filename, files }] = Object.values(JSON.parse(result));
  for (const path of ["dist/bindings/windrust_wasm.js", "dist/bindings/windrust_wasm_bg.wasm"]) {
    if (!files.some((file) => file.path === path)) {
      throw new Error(`Packed @windrust/wasm is missing ${path}`);
    }
  }

  writeFileSync(join(temporary, "package.json"), JSON.stringify({ private: true, type: "module" }));
  execFileSync(npm[0], [
    ...npm.slice(1), "install", "--offline", "--no-audit", "--no-fund", "--no-save",
    "--ignore-scripts", join(temporary, filename)
  ], { cwd: temporary, stdio: "inherit" });
  copyFileSync(join(wasmPackage, "test", "packed-runtime.mjs"), join(temporary, "runtime.mjs"));
  copyFileSync(join(wasmPackage, "test", "packed-types.mts"), join(temporary, "types.mts"));

  const [tsc, ...tscArgs] = resolveBin(wasmPackage, root, "tsc");
  execFileSync(tsc, [
    ...tscArgs, "--strict", "--noEmit", "--target", "ES2022", "--module", "NodeNext", "types.mts"
  ], { cwd: temporary, stdio: "inherit" });
  execFileSync(nodeExecutable(), ["runtime.mjs"], { cwd: temporary, stdio: "inherit" });
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
