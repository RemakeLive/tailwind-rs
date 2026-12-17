import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  packedFiles,
  validateNativeBinary,
  validateNativeLinks,
  validateNativePrepack
} from "./validate-package-content.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function readJson(path) {
  return JSON.parse(readFileSync(join(root, path), "utf8"));
}

test("MANIFEST.json matches git-tracked files", () => {
  const manifest = readJson("MANIFEST.json");
  const tracked = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && line !== "MANIFEST.json");
  assert.deepEqual(manifest.files, tracked);
  assert.equal(manifest.file_count, tracked.length);
});

test("N-API generated loader files are pinned to LF line endings", () => {
  for (const path of ["packages/windrust-napi/index.js", "packages/windrust-napi/index.d.ts"]) {
    const attrs = execFileSync("git", ["check-attr", "eol", "--", path], { cwd: root, encoding: "utf8" });
    assert.match(attrs, /eol: lf/, `${path} must keep LF endings so native builds do not dirty Windows checkouts`);
  }
});

test("pack manifest parsing accepts both npm JSON response shapes", () => {
  const files = [{ path: "package.json", size: 48 }];
  assert.deepEqual(packedFiles(JSON.stringify({ files })), files);
  assert.deepEqual(packedFiles(JSON.stringify([{ files }])), files);
  assert.deepEqual(packedFiles(JSON.stringify({ "@windrust/napi@0.1.0": { files } })), files);
  assert.throws(() => packedFiles("{}"), /did not report its package files/);
});

const nativeRoot = {
  name: "@windrust/napi",
  version: "0.1.0",
  napi: { binaryName: "windrust-napi" }
};
const nativeBinary = "windrust-napi.linux-x64-gnu.node";
const linux = {
  name: "@windrust/napi-linux-x64-gnu",
  version: nativeRoot.version,
  main: nativeBinary,
  files: [nativeBinary]
};
const darwin = { name: "@windrust/napi-darwin-arm64", version: nativeRoot.version };

test("native platform validation rejects missing, empty and wrongly named binaries", () => {
  const files = [{ path: "package.json", size: 10 }, { path: "README.md", size: 10 }];
  assert.throws(() => validateNativeBinary(nativeRoot, linux, "linux-x64-gnu", files), /nonempty windrust-napi/);
  assert.throws(
    () => validateNativeBinary(nativeRoot, linux, "linux-x64-gnu", [...files, { path: nativeBinary, size: 0 }]),
    /nonempty windrust-napi/
  );
  const completeFiles = [...files, { path: nativeBinary, size: 64 }];
  assert.doesNotThrow(() => validateNativeBinary(nativeRoot, linux, "linux-x64-gnu", completeFiles));
  assert.throws(
    () => validateNativeBinary(nativeRoot, { ...linux, main: "different.node" }, "linux-x64-gnu", completeFiles),
    /must declare windrust-napi/
  );
});

test("native root packing distinguishes local builds from assembled releases", () => {
  const platforms = [linux, darwin];
  assert.throws(() => validateNativePrepack(nativeRoot, platforms, false), /no native binary/);
  assert.doesNotThrow(() => validateNativePrepack(nativeRoot, platforms, true));
  const partial = { ...nativeRoot, optionalDependencies: { [linux.name]: linux.version } };
  assert.throws(() => validateNativePrepack(partial, platforms, true), /must declare @windrust\/napi-darwin-arm64/);
  const assembled = { ...nativeRoot, optionalDependencies: { [linux.name]: linux.version, [darwin.name]: darwin.version } };
  assert.doesNotThrow(() => validateNativePrepack(assembled, platforms, false));
  assert.throws(() => validateNativeLinks(assembled, [linux, { ...darwin, version: "0.0.9" }]), /same platform package version/);
});

test("adapter packages declare runtime engines matching the README", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  for (const name of ["node", "vite", "wasm", "napi"]) {
    const pkg = readJson(`packages/windrust-${name}/package.json`);
    assert.equal(pkg.engines?.node, ">=20.0.0", `@windrust/${name} declares Node 20+`);
  }
  const bun = readJson("packages/windrust-bun/package.json");
  assert.equal(bun.engines?.bun, ">=1.4.0", "@windrust/bun declares Bun 1.4+");
  assert.match(readme, /Node\.js\*\* 20\+/, "README declares the Node floor");
  assert.match(readme, /Bun\*\* 1\.4\+/, "README declares the Bun floor");
});

test("release check does not fail Bun example smoke when workspace install evidence is unavailable", () => {
  const source = readFileSync(join(root, "scripts", "release-check.mjs"), "utf8");
  assert.match(
    source,
    /if \(npmReady\) \{[\s\S]*Bun fullstack example verify[\s\S]*\} else \{[\s\S]*skip\("Bun fullstack example verify", "clean npm install failed"\)/,
    "Bun example smoke checks must be skipped instead of failed when their workspace dependencies were never installed"
  );
});
test("release check runs malformed-input property tests", () => {
  const source = readFileSync(join(root, "scripts", "release-check.mjs"), "utf8");
  assert.match(
    source,
    /run\("Malformed input property tests", "cargo", \["test", "malformed", "--workspace", "--all-features"\]\)/,
    "release evidence must include malformed-input property tests"
  );
});

test("release check builds the native artifact before the Vite smoke", () => {
  const source = readFileSync(join(root, "scripts", "release-check.mjs"), "utf8");
  const nativeBuild = source.indexOf('runJsTask("Current-platform native build", "build:native")');
  const viteSmoke = source.indexOf('runReleaseNpm("Vite production smoke", ["run", "smoke:vite"])');
  assert.notEqual(nativeBuild, -1, "release check includes the native build");
  assert.notEqual(viteSmoke, -1, "release check includes the Vite smoke");
  assert.ok(nativeBuild < viteSmoke, "Vite smoke must run after the native artifact is built");
});

test("direct adapter tests build generated entrypoints and native coverage is explicit", () => {
  for (const name of ["node", "vite", "bun"]) {
    const { scripts } = readJson(`packages/windrust-${name}/package.json`);
    assert.ok(scripts.pretest?.includes("build"), `@windrust/${name} builds before direct tests`);
  }
  const { scripts } = readJson("packages/windrust-node/package.json");
  assert.match(scripts["test:native"], /test\/native\.test\.mjs/);
  const smoke = readFileSync(join(root, "packages/windrust-node/test/native.test.mjs"), "utf8");
  assert.doesNotMatch(smoke, /\bskip\s*:/);
});

test("the default workspace test builds and tests the Bun package", () => {
  const command = readFileSync(join(root, "scripts/js-tasks.mjs"), "utf8");
  assert.match(command, /const TS_PACKAGES = \[[^\]]*"@windrust\/bun"/);
  assert.match(command, /test\(\) \{[\s\S]*?runEach\("build", TS_PACKAGES\);\s*runEach\("test", TS_PACKAGES\);/);
});

test("the Bun example consumes workspace package exports", () => {
  for (const path of [
    "src/bun-plugin.ts", "src/production-build.ts", "src/verify.ts", "src/lab/compile.ts", "src/lab/CompilerLab.tsx"
  ]) {
    const source = readFileSync(join(root, "examples/bun", path), "utf8");
    assert.match(source, /from "@windrust\/(?:node|bun)"/, path);
    assert.doesNotMatch(source, /packages\/windrust-[^/]+\/src\//, path);
  }
});
