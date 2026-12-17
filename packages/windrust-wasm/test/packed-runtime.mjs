import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { createBundledWasmCompiler, createBundledWasmCompilerAdapter } from "@windrust/wasm";

// Node's fetch does not support file URLs. Browser consumers use the default URL
// relative to the same packed glue module.
const moduleUrl = new URL(import.meta.resolve("@windrust/wasm/module.wasm"));
const moduleSource = await readFile(moduleUrl);
const [compiler, parity, normalized] = await Promise.all([
  createBundledWasmCompiler({ moduleSource }),
  createBundledWasmCompiler({ moduleSource, config: "{}", browserTarget: "safari-15" }),
  createBundledWasmCompilerAdapter({ moduleSource, config: "{}", browserTarget: "safari-15" })
]);

try {
  compiler.updateSource("src/app.html", '<div class="p-4"></div>', "src/app.html");
  const first = compiler.build();
  assert.match(first.css, /\.p-4\{padding:1rem;\}/);
  assert.deepEqual(first.diagnostics, []);
  assert.equal(first.stats.sourcesScanned, 1);

  const stylesheet = compiler.transformStylesheet(
    "src/app.css",
    '@plugin "./plugin.json"; @source "../src"; @source inline("flex p-4"); .button { @apply flex p-4; }'
  );
  assert.equal(stylesheet.css, ".button{display:flex;padding:1rem;}");
  assert.deepEqual(stylesheet.diagnostics, []);
  assert.deepEqual(stylesheet.plugins, ["./plugin.json"]);
  assert.deepEqual(stylesheet.sources, [
    { kind: "path", value: "../src" },
    { kind: "inline", value: "flex p-4" }
  ]);
  assert.equal(compiler.removeSource("src/app.html"), true);
  assert.equal(compiler.build().css, "");

  const extracted = parity.extractCandidates('<div className="p-4" />', "src/app.tsx");
  assert.equal(extracted[0]?.raw, "p-4");
  assert.equal(extracted[0]?.extractionMode, "ast");
  const explained = JSON.parse(parity.explain("p-4"));
  assert.equal(explained.candidate, "p-4");
  assert.equal(explained.status, "Valid");
  assert.equal(explained.browser_target, "safari-15");
  const validated = JSON.parse(parity.validate("flx"));
  assert.equal(validated.valid, false);
  assert.ok(validated.alternatives.length > 0);
  assert.equal(typeof parity.capabilities(), "string");

  assert.deepEqual(normalized.explain("p-4"), explained);
  assert.deepEqual(normalized.validate("flx"), validated);
  assert.deepEqual(normalized.capabilities(), JSON.parse(parity.capabilities()));
  normalized.updateSource("selected.html", "flex p-4", "selected.html", [
    { raw: "p-4", start: 5, end: 8, extractionMode: "static" }
  ]);
  normalized.updateSource("automatic.tsx", '<div className="grid" />', "automatic.tsx");
  const selected = normalized.build();
  assert.match(selected.css, /\.p-4\{padding:1rem;\}/);
  assert.match(selected.css, /\.grid\{display:grid;\}/);
  assert.doesNotMatch(selected.css, /\.flex\{/);

  assert.throws(
    () => compiler.updateSourceWithCandidates("src/bad", "flex", null, [{ raw: "flex", start: 4, end: 0 }]),
    (error) => error instanceof Error && /candidate start must not exceed candidate end/.test(error.message)
  );
  await assert.rejects(
    createBundledWasmCompiler({ browserTarget: "ie11" }),
    (error) => error instanceof Error && /unknown browser target `ie11`/.test(error.message)
  );
} finally {
  compiler.free();
  parity.free();
  normalized.dispose();
}
console.log("Packed WASM runtime and types passed");
