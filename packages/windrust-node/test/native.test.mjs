import assert from "node:assert/strict";
import test from "node:test";

import { createCompiler } from "../dist/index.js";

let NativeCompiler;
try {
  ({ Compiler: NativeCompiler } = await import("@windrust/napi"));
} catch (error) {
  throw new Error("Native tests require a loadable @windrust/napi binding. Run npm run build:native first.", { cause: error });
}
assert.equal(typeof NativeCompiler, "function", "@windrust/napi must export a Compiler constructor");

test("native adapter uses SWC extraction for TSX", () => {
  const compiler = createCompiler({ native: NativeCompiler });

  compiler.updateSource(
    "src/Button.tsx",
    'export const Button = () => <button className={clsx("flex", active && "p-4")}/>;',
    "src/Button.tsx"
  );

  const result = compiler.build();
  assert.match(result.css, /\.flex\{display:flex;\}/);
  assert.match(result.css, /\.p-4\{padding:1rem;\}/);
  assert.equal(result.diagnostics.length, 0);
});

test("native adapter transforms authored @apply CSS", () => {
  const compiler = createCompiler({ native: NativeCompiler });
  const result = compiler.transformStylesheet(
    "src/app.css",
    ".button { @apply flex p-4 hover:bg-red-500 md:p-8; }",
    "src/app.css"
  );

  assert.match(result.css, /\.button\{display:flex;padding:1rem;\}/);
  assert.match(result.css, /\.button:hover\{background-color:#ef4444;\}/);
  assert.match(result.css, /@media \(min-width: 768px\)\{\.button\{padding:2rem;\}\}/);
  assert.equal(result.diagnostics.length, 0);
});

test("native adapter carries CSS-first config, extraction metadata, and browser diagnostics", () => {
  const compiler = createCompiler({
    native: NativeCompiler,
    browserTarget: "safari-15",
    config: `
      @theme {
        --color-brand-600: oklch(55% 0.2 260);
        --spacing-card: 1.125rem;
      }
      @utility glass-panel { background: color-mix(in srgb, white 12%, transparent); }
      @variant theme-midnight (&:where([data-theme="midnight"] *));
    `
  });
  const source = '<section className="glass-panel p-card theme-midnight:bg-brand-600 hover:bg-brand-600/80!" />';
  const candidates = compiler.extractCandidates(source, "src/Probe.tsx");
  assert.ok(candidates.some(candidate => candidate.extractionMode === "ast"));
  compiler.updateSource("src/Probe.tsx", source, "src/Probe.tsx", candidates);

  const result = compiler.build();
  assert.match(result.css, /\.glass-panel\{background:color-mix/);
  assert.match(result.css, /padding:1\.125rem/);
  assert.ok(result.diagnostics.some(diagnostic => diagnostic.code === "browser.unsupported-feature"));

  const explanation = compiler.explain("hover:bg-brand-600/80!");
  assert.equal(explanation.status, "UnsupportedBrowser");
  assert.match(explanation.css, /color-mix/);
  assert.ok(explanation.provenance.length >= 3);

  const validation = compiler.validate("bg-reed-500");
  assert.notEqual(validation.status, "Valid");
  assert.ok(validation.alternatives.some(alternative => alternative.candidate === "bg-red-500"));

  const capabilities = compiler.capabilities();
  assert.equal(capabilities.grammar_version, 2);
  assert.ok(capabilities.utilities.length >= 400);
  assert.equal(capabilities.browser_target, "safari-15");
});

test("rejects oversized raw N-API candidate arrays before reading their elements", () => {
  const compiler = new NativeCompiler();
  const candidates = new Array(100_001);
  Object.defineProperty(candidates, 0, {
    get() {
      assert.fail("an oversized array must not be read");
    }
  });

  assert.throws(
    () => compiler.updateSource("large", "flex", undefined, candidates),
    /exceeds 100000 candidates/
  );
});
