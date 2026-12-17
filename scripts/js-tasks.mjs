import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { nodeExecutable, resolveBin, runCommand, runPackageScriptLine } from "./lib/exec.mjs";
import { packageScript } from "./lib/workspaces.mjs";

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const TS_PACKAGES = [
  "@windrust/node",
  "@windrust/bun",
  "@windrust/vite",
  "@windrust/wasm"
];

function run(packageName, scriptName) {
  const { dir, script } = packageScript(repositoryRoot, packageName, scriptName);
  runPackageScriptLine(dir, repositoryRoot, script);
}

function runEach(scriptName, packages) {
  for (const packageName of packages) {
    run(packageName, scriptName);
  }
}

const tasks = {
  build() {
    runEach("build", TS_PACKAGES);
  },
  "build:native"() {
    run("@windrust/napi", "build:native");
  },
  "prepare:release"() {
    run("@windrust/napi", "prepare:release");
  },
  lint() {
    run("@windrust/node", "lint");
    run("@windrust/node", "build");
    runEach("lint", ["@windrust/bun", "@windrust/vite", "@windrust/wasm"]);
  },
  typecheck() {
    run("@windrust/node", "typecheck");
    run("@windrust/node", "build");
    runEach("typecheck", ["@windrust/bun", "@windrust/vite", "@windrust/wasm"]);
  },
  test() {
    runCommand(nodeExecutable(), ["--test", "scripts/exec.test.mjs"], { cwd: repositoryRoot });
    runCommand(nodeExecutable(), ["--test", "scripts/repo-consistency.test.mjs"], {
      cwd: repositoryRoot
    });
    run("@windrust/node", "build");
    run("@windrust/vite", "build");
    run("@windrust/wasm", "build");
    run("@windrust/node", "test");
    run("@windrust/vite", "test");
    run("@windrust/wasm", "test");
  },
  "test:bun"() {
    run("@windrust/bun", "test");
  },
  "example-setup"() {
    run("@windrust/napi", "build:native");
    run("@windrust/node", "build");
    run("@windrust/bun", "build");
  },
  "example-typecheck"() {
    const example = join(repositoryRoot, "examples", "bun");
    const [file, ...prefix] = resolveBin(example, repositoryRoot, "tsc");
    runCommand(file, [...prefix, "-p", "tsconfig.json", "--noEmit"], { cwd: example });
  }
};

const name = process.argv[2];
if (!name || !(name in tasks)) {
  console.error(`usage: node scripts/js-tasks.mjs <${Object.keys(tasks).join("|")}>`);
  process.exit(2);
}
tasks[name]();
