import assert from "node:assert/strict";

import { createBundledWasmCompiler, createBundledWasmCompilerAdapter } from "@windrust/wasm";

const [compiler, parity, normalized] = await Promise.all([
  createBundledWasmCompiler(),
  createBundledWasmCompiler({ config: "{}", browserTarget: "safari-15" }),
  createBundledWasmCompilerAdapter({ config: "{}", browserTarget: "safari-15" })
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
  const oversized = new Array(100_001);
  assert.throws(
    () => compiler.updateSourceWithCandidates("src/large", "flex", null, oversized),
    /exceeds 100000 candidates/
  );
  assert.throws(
    () => compiler.updateSourceWithCandidates("src/typo", "flex", null, [
      { raw: "flex", start: 0, end: 4, extractionmode: "ast" }
    ]),
    /unknown field/
  );
  await assert.rejects(
    createBundledWasmCompiler({ browserTarget: "ie11" }),
    (error) => error instanceof Error && /unknown browser target `ie11`/.test(error.message)
  );
  await assert.rejects(
    createBundledWasmCompiler({ moduleSource: new URL(import.meta.resolve("@windrust/wasm/module.wasm")) }),
    /already use a different moduleSource/
  );
} finally {
  compiler.free();
  parity.free();
  normalized.dispose();
}
console.log("Packed WASM runtime and types passed");
