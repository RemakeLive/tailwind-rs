import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  packedFiles,
  validateNativeBinary,
  validateNativeLinks,
  validateNativePrepack
} from "./validate-package-content.mjs";
import { requireInstalledNativePlatform } from "./lib/packed-native.mjs";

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

function commandFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "windrust-release-test-"));
  t.after(() => rmSync(directory, { force: true, recursive: true }));
  return directory;
}

test("packed smoke requires the installed platform package even with a bundled native addon", (t) => {
  const project = commandFixture(t);
  const rootAddon = join(project, "node_modules", nativeRoot.name, nativeBinary);
  const platformAddon = join(project, "node_modules", linux.name, nativeBinary);
  const platform = { packageName: linux.name, binary: nativeBinary };
  mkdirSync(dirname(rootAddon), { recursive: true });
  writeFileSync(rootAddon, "bundled");
  assert.throws(() => requireInstalledNativePlatform(project, platform), /did not install/);
  assert.ok(existsSync(rootAddon));

  mkdirSync(dirname(platformAddon), { recursive: true });
  writeFileSync(platformAddon, "separate");
  requireInstalledNativePlatform(project, platform);
  assert.ok(!existsSync(rootAddon));
  assert.equal(readFileSync(platformAddon, "utf8"), "separate");
});

function runReleaseCheck(t, options = {}) {
  const directory = commandFixture(t);
  const preload = join(directory, "commands.cjs");
  const log = join(directory, "commands.jsonl");
  writeFileSync(preload, String.raw`
    const childProcess = require("node:child_process");
    const { appendFileSync } = require("node:fs");
    childProcess.spawnSync = (command, args) => {
      const npm = command === "npm" || args[0]?.endsWith("npm-cli.js");
      const failedInstall = npm && args.includes("ci") && process.env.TEST_FAILED_INSTALL === "1";
      appendFileSync(process.env.TEST_COMMAND_LOG, JSON.stringify([command, ...args]) + "\n");
      const stdout = command === "git" && process.env.TEST_DIRTY === "1"
        ? " M Cargo.toml\n"
        : command === "rustup" ? "wasm32-unknown-unknown\n" : "";
      return { status: failedInstall ? 1 : 0, stdout, stderr: "" };
    };
    require("node:module").syncBuiltinESMExports();
  `);
  const args = ["--require", preload, join(root, "scripts", "release-check.mjs")];
  if (options.strict) args.push("--strict");
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      TEST_COMMAND_LOG: log,
      TEST_DIRTY: Number(Boolean(options.dirty)).toString(),
      TEST_FAILED_INSTALL: Number(Boolean(options.failedInstall)).toString()
    }
  });
  assert.ok(!result.error, result.error?.message);
  assert.ok(result.stdout.startsWith("windrust local release check"), result.stderr);
  const commands = readFileSync(log, "utf8").trim().split("\n").map((row) => JSON.parse(row));
  return { ...result, commands };
}

test("strict release check verifies clean Cargo packages with the locked dependencies", (t) => {
  const result = runReleaseCheck(t, { strict: true });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.commands[0], ["git", "status", "--porcelain"]);
  assert.deepEqual(result.commands.find(([command, task]) => command === "cargo" && task === "package"),
    ["cargo", "package", "--locked", "--workspace"]);
  const lockable = new Set(["build", "check", "clippy", "package", "test", "bench"]);
  const rust = result.commands.filter(([command, task, ...args]) =>
    command === "cargo" && (lockable.has(task) || lockable.has(args[0])));
  assert.ok(rust.length >= 10);
  for (const command of rust) assert.ok(command.includes("--locked"), command.join(" "));
  assert.ok(rust.some((command) => command.includes("test") && command.includes("malformed")));
});

test("strict release check rejects a dirty checkout before running build commands", (t) => {
  const result = runReleaseCheck(t, { strict: true, dirty: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /requires a clean Git checkout/);
  assert.deepEqual(result.commands, [["git", "status", "--porcelain"]]);
});

test("lenient release check skips Bun example smoke when the workspace install fails", (t) => {
  const result = runReleaseCheck(t, { failedInstall: true });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /SKIP Bun fullstack example verify \(clean npm install failed\)/);
  assert.match(result.stdout, /SKIP Bun fullstack production build \(clean npm install failed\)/);
  assert.ok(!result.commands.some(([command, ...args]) =>
    command === "bun" && args.some((arg) => /(?:verify|production-build)\.ts$/.test(arg))));
  assert.deepEqual(result.commands.find(([command, task]) => command === "cargo" && task === "package"),
    ["cargo", "package", "--locked", "--workspace", "--allow-dirty", "--no-verify"]);
});

test("release check builds the native artifact before the Vite smoke", (t) => {
  const supportedTargets = ["win32:x64", "linux:x64", "darwin:arm64", "darwin:x64"];
  if (!supportedTargets.includes(`${process.platform}:${process.arch}`)) {
    return t.skip("Vite's local native smoke requires an advertised native target");
  }
  const result = runReleaseCheck(t);
  assert.equal(result.status, 0, result.stderr);
  const nativeBuild = result.commands.findIndex((args) => args.includes("build:native"));
  const viteSmoke = result.commands.findIndex((args) => args.includes("smoke:vite"));
  assert.ok(nativeBuild >= 0 && viteSmoke > nativeBuild);
});

test("wasm-bindgen crate, lockfile, and build tool versions agree", () => {
  const manifest = readFileSync(join(root, "crates/windrust-wasm/Cargo.toml"), "utf8");
  const lock = readFileSync(join(root, "Cargo.lock"), "utf8");
  const installer = readFileSync(join(root, ".github/actions/linux-rust-tool/action.yml"), "utf8");
  const version = manifest.match(/wasm-bindgen = "=([\d.]+)"/)?.[1];
  assert.ok(version, "the crate requires an exact wasm-bindgen pin");
  assert.equal(lock.match(/name = "wasm-bindgen"\nversion = "([\d.]+)"/)?.[1], version);
  assert.equal(installer.match(/wasm-bindgen\)\s+repository=wasm-bindgen\/wasm-bindgen\s+tag=([\d.]+)/)?.[1],
    version);
});

test("scoped packages declare public access and npm publishing stays outside GitHub", () => {
  const packages = readdirSync(join(root, "packages")).map((name) => `packages/${name}/package.json`);
  const platformDir = "packages/windrust-napi/npm";
  packages.push(...readdirSync(join(root, platformDir)).map((name) => `${platformDir}/${name}/package.json`));
  for (const file of packages) {
    const pkg = readJson(file);
    assert.equal(pkg.publishConfig?.access, "public", pkg.name);
  }
  const { scripts } = readJson("packages/windrust-napi/package.json");
  assert.equal(scripts.prepublishOnly, scripts["prepare:release"]);
  assert.match(scripts.prepublishOnly, /--no-gh-release --skip-optional-publish$/);
});

test("hosted benchmark comparison tolerates noise and gates significant regressions", (t) => {
  const directory = commandFixture(t);
  const baseline = join(directory, "baseline.tsv");
  const current = join(directory, "current.tsv");
  const header = "case\titerations\tsamples\tmedian_ns\tvariance_ns2\n";
  writeFileSync(baseline, `${header}compile\t7\t9\t100\t1\n`);
  const check = (row, ...flags) => {
    writeFileSync(current, header + row + "\n");
    return spawnSync(process.execPath,
      [join(root, "scripts/check-benchmark-regression.mjs"), baseline, current, ...flags],
      { encoding: "utf8" });
  };
  assert.equal(check("compile\t7\t9\t125\t1").status, 0);
  assert.equal(check("compile\t7\t9\t130\t1600").status, 0);
  assert.equal(check("compile\t7\t9\t130\t625").status, 0);
  const regression = check("compile\t7\t9\t130\t1");
  assert.equal(regression.status, 1);
  assert.match(regression.stdout, /compile increased 30\.0%/);
  assert.equal(check("compile\t7\t9\t130\t1", "--acknowledged").status, 0);
  assert.match(check("compile\t8\t9\t130\t1").stderr, /no comparable workloads/);
  assert.match(check("compile\t7\t9\t130\tinvalid").stderr, /Invalid benchmark summary row/);
  assert.match(
    check("compile\t7\t9\t130\t1\ncompile\t7\t9\t131\t1").stderr,
    /Invalid benchmark summary row/
  );
  assert.match(check("compile\t7\t1\t130\t1").stderr, /Invalid benchmark summary row/);
  assert.match(check("compile\t7\t9\t130\t1\textra").stderr, /Invalid benchmark summary row/);

  writeFileSync(current, `case\titerations\tsamples\tmedian_ns\tvariance\ncompile\t7\t9\t130\t1\n`);
  const invalidHeader = spawnSync(process.execPath,
    [join(root, "scripts/check-benchmark-regression.mjs"), baseline, current],
    { encoding: "utf8" });
  assert.match(invalidHeader.stderr, /Invalid benchmark summary header/);
});

test("Bun docs and demo components have no dead hash links", () => {
  for (const segment of ["docs", "components"]) {
    const directory = join(root, "examples/bun/src", segment);
    const files = readdirSync(directory, { recursive: true })
      .filter((file) => /\.tsx?$/.test(file));
    assert.ok(files.length > 0);
    for (const file of files) {
      assert.doesNotMatch(readFileSync(join(directory, file), "utf8"), /href=["']#["']/, file);
    }
  }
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
