import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";

import { createCompiler, validateCompilerOptions } from "../dist/index.js";

test("forwards lifecycle calls and normalizes a native result", () => {
  const calls = [];
  class FakeNativeCompiler {
    updateSource(id, content, path) {
      calls.push(["updateSource", id, content, path]);
    }

    removeSource(id) {
      calls.push(["removeSource", id]);
      return true;
    }

    build() {
      return {
        css: ".flex{display:flex;}",
        diagnostics: [],
        stats: {
          sourcesScanned: 1,
          bytesScanned: 5,
          candidatesFound: 1,
          uniqueCandidates: 1,
          candidatesParsed: 1,
          cacheHits: 0,
          rulesGenerated: 1,
          rulesRemoved: 0
        }
      };
    }
  }

  const compiler = createCompiler({ native: FakeNativeCompiler });
  compiler.updateSource("src/app.html", "flex", "src/app.html");
  assert.equal(compiler.removeSource("src/old.html"), true);
  assert.equal(compiler.build().css, ".flex{display:flex;}");
  assert.deepEqual(calls, [
    ["updateSource", "src/app.html", "flex", "src/app.html"],
    ["removeSource", "src/old.html"]
  ]);
});

test("normalizes the native stylesheet transformation result", () => {
  class StylesheetNativeCompiler {
    updateSource() {}
    removeSource() {
      return false;
    }
    build() {
      return {
        css: "",
        diagnostics: [],
        stats: {
          sourcesScanned: 0,
          bytesScanned: 0,
          candidatesFound: 0,
          uniqueCandidates: 0,
          candidatesParsed: 0,
          cacheHits: 0,
          rulesGenerated: 0,
          rulesRemoved: 0
        }
      };
    }
    transformStylesheet(id, content, path) {
      assert.equal(id, "styles.css");
      assert.equal(path, "styles.css");
      assert.match(content, /@apply/);
      return {
        css: ".button{display:flex;}",
        diagnostics: [{
          severity: "warning",
          code: "apply.fixture",
          message: "fixture warning",
          source: id,
          start: 10,
          end: 16,
          help: "fixture help"
        }],
        plugins: ["./plugin.json"],
        sources: [{ kind: "path", value: "../src" }, { kind: "inline", value: "flex" }]
      };
    }
  }

  const compiler = createCompiler({ native: StylesheetNativeCompiler });
  const result = compiler.transformStylesheet("styles.css", ".button { @apply flex; }", "styles.css");
  assert.equal(result.css, ".button{display:flex;}");
  assert.deepEqual(result.diagnostics, [{
    severity: "warning",
    code: "apply.fixture",
    message: "fixture warning",
    source: "styles.css",
    start: 10,
    end: 16,
    help: "fixture help"
  }]);
  assert.deepEqual(result.plugins, ["./plugin.json"]);
  assert.deepEqual(result.sources, [{ kind: "path", value: "../src" }, { kind: "inline", value: "flex" }]);
});

test("forwards semantic class merging", () => {
  class MergeNativeCompiler {
    updateSource() {}
    removeSource() {
      return false;
    }
    build() {
      return { css: "", diagnostics: [], stats: {} };
    }
    mergeClasses(classes) {
      return classes === "px-2 p-4" ? "p-4" : classes;
    }
  }

  const compiler = createCompiler({ native: MergeNativeCompiler });
  assert.equal(compiler.mergeClasses("px-2 p-4"), "p-4");
});

test("dispose releases the native handle and blocks further use", () => {
  const calls = [];
  class FakeNativeCompiler {
    updateSource() {
      calls.push("updateSource");
    }
    extractCandidates() {
      calls.push("extractCandidates");
      return [];
    }
    removeSource() {
      calls.push("removeSource");
      return true;
    }
    build() {
      calls.push("build");
      return {
        css: "",
        diagnostics: [],
        stats: {
          sourcesScanned: 0,
          bytesScanned: 0,
          candidatesFound: 0,
          uniqueCandidates: 0,
          candidatesParsed: 0,
          cacheHits: 0,
          rulesGenerated: 0,
          rulesRemoved: 0
        }
      };
    }
    explain() {
      calls.push("explain");
      return {};
    }
    validate() {
      calls.push("validate");
      return {};
    }
    capabilities() {
      calls.push("capabilities");
      return {};
    }
    mergeClasses() {
      calls.push("mergeClasses");
      return "";
    }
    transformStylesheet() {
      calls.push("transformStylesheet");
      return { css: "", diagnostics: [] };
    }
  }

  const compiler = createCompiler({ native: FakeNativeCompiler });
  compiler.updateSource("src/app.html", "flex", "src/app.html", []);
  compiler.dispose();
  compiler.dispose();

  assert.equal(compiler.native, undefined);
  assert.throws(() => compiler.updateSource("src/app.html", "flex"), /has been disposed/);
  assert.throws(() => compiler.removeSource("src/app.html"), /has been disposed/);
  assert.throws(() => compiler.extractCandidates("flex"), /has been disposed/);
  assert.throws(() => compiler.build(), /has been disposed/);
  assert.throws(() => compiler.explain("p-4"), /has been disposed/);
  assert.throws(() => compiler.validate("p-4"), /has been disposed/);
  assert.throws(() => compiler.capabilities(), /has been disposed/);
  assert.throws(() => compiler.mergeClasses("p-2 p-4"), /has been disposed/);
  assert.throws(() => compiler.transformStylesheet("a.css", "b"), /has been disposed/);
  assert.deepEqual(calls, ["updateSource"]);
});

test("requests host extraction when candidates are not supplied", () => {
  const calls = [];
  class ExtractingCompiler {
    extractCandidates(content, path) {
      assert.equal(path, "src/App.tsx");
      assert.match(content, /className/);
      return [{ raw: "flex", start: 16, end: 20 }];
    }

    updateSource(...args) {
      calls.push(args);
    }

    removeSource() {
      return false;
    }

    build() {
      return {
        css: "",
        diagnostics: [],
        stats: {
          sourcesScanned: 1,
          bytesScanned: 0,
          candidatesFound: 1,
          uniqueCandidates: 1,
          candidatesParsed: 1,
          cacheHits: 0,
          rulesGenerated: 0,
          rulesRemoved: 0
        }
      };
    }
  }

  const compiler = createCompiler({ native: ExtractingCompiler });
  compiler.updateSource("src/App.tsx", '<div className="flex" />', "src/App.tsx");
  assert.deepEqual(calls[0][3], [{ raw: "flex", start: 16, end: 20 }]);
});

test("rejects malformed introspection JSON and unexpected nested values", () => {
  class FakeNativeCompiler {
    explain() {
      return "{";
    }
    validate() {
      return { candidate: "flex", status: "Valid", valid: true, diagnostics: [false], alternatives: [] };
    }
  }
  const compiler = createCompiler({ native: FakeNativeCompiler });

  assert.throws(() => compiler.explain("flex"), { name: "SyntaxError", message: /introspection JSON/ });
  assert.throws(() => compiler.validate("flex"), { name: "TypeError", message: /introspection result/ });
});

test("rejects misspelled browser targets and candidate fields before calling native code", () => {
  class FakeNativeCompiler {
    updateSource() {
      assert.fail("unexpected native source update");
    }
  }
  assert.throws(
    () => createCompiler({ native: FakeNativeCompiler, browserTarget: "legcay" }),
    /unknown browser target/
  );
  const compiler = createCompiler({ native: FakeNativeCompiler });
  assert.throws(
    () => compiler.updateSource("app", "flex", undefined, [{ raw: "flex", start: 0, end: 4, extractionmode: "ast" }]),
    /unknown candidate input field/
  );
});

test("validates options before constructing the native compiler", () => {
  let constructed = 0;
  class FakeNativeCompiler { constructor() { constructed++; } }
  for (const options of [
    null, [], { native: FakeNativeCompiler, pretty: "yes" }, { native: FakeNativeCompiler, config: null },
    { native: 1 }, { native: FakeNativeCompiler, scope: "x" },
    { native: FakeNativeCompiler, extractionMode: "ast" }, { native: FakeNativeCompiler, browserTarget: null }
  ]) {
    assert.throws(() => createCompiler(options));
  }
  assert.equal(constructed, 0);
  createCompiler({ native: FakeNativeCompiler, browserTarget: "safari15" });
  assert.equal(constructed, 1);
  for (const moduleSource of [
    new URL("https://example.test/module.wasm"), "module.wasm", new ArrayBuffer(1),
    new Uint8Array(1), new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])),
    new Request("https://example.test/module.wasm"), new Response()
  ]) validateCompilerOptions({ moduleSource }, "wasm");
  const wasm = globalThis.WebAssembly;
  try {
    globalThis.WebAssembly = {};
    assert.throws(() => validateCompilerOptions({ moduleSource: {} }, "wasm"), /invalid WASM compiler moduleSource/);
  } finally {
    globalThis.WebAssembly = wasm;
  }
});

test("accepts genuine cross-realm builtins and rejects forged prototypes", () => {
  const foreign = runInNewContext(`({
    buffer: new ArrayBuffer(4),
    module: new WebAssembly.Module(new Uint8Array([0,97,115,109,1,0,0,0])),
    pattern: /\\.html$/
  })`);
  validateCompilerOptions({ moduleSource: foreign.buffer }, "wasm");
  validateCompilerOptions({ moduleSource: foreign.module }, "wasm");
  validateCompilerOptions({ include: [foreign.pattern] }, "vite");
  for (const moduleSource of [Object.create(ArrayBuffer.prototype), Object.create(WebAssembly.Module.prototype)]) {
    assert.throws(() => validateCompilerOptions({ moduleSource }, "wasm"), /moduleSource/);
  }
  assert.throws(() => validateCompilerOptions({ include: [Object.create(RegExp.prototype)] }, "vite"), /include/);
  assert.throws(() => validateCompilerOptions({ include: [RegExp.prototype] }, "vite"), /include/);
  assert.throws(() => validateCompilerOptions({ include: [runInNewContext("RegExp.prototype")] }, "vite"), /include/);
});

test("standalone extraction permits large results while updates remain bounded", () => {
  const candidates = Array(100_001).fill({ raw: "x", start: 0, end: 1 });
  class FakeNativeCompiler {
    extractCandidates() { return candidates; }
    updateSource() { assert.fail("oversized update reached native"); }
  }
  const compiler = createCompiler({ native: FakeNativeCompiler });
  assert.equal(compiler.extractCandidates("x").length, 100_001);
  assert.throws(() => compiler.updateSource("x", "x"), /exceeds 100000/);
  assert.throws(() => compiler.updateSource("x", "x", undefined, candidates), /exceeds 100000/);
});

test("matches Rust's replacement of lone UTF-16 surrogates in candidate echoes", () => {
  const explanation = candidate => ({
    candidate, grammar_version: 2, parsed: null, normalized: candidate, status: "InvalidSyntax",
    css: null, diagnostics: [], alternatives: [], provenance: [], compatibility: "native", browser_target: "modern"
  });
  const validation = candidate => ({ candidate, valid: false, status: "InvalidSyntax", diagnostics: [], alternatives: [] });
  class FakeNativeCompiler {
    explain(value) { return explanation(value.replace(/[\uD800-\uDFFF]/gu, "\uFFFD")); }
    validate(value) { return validation(value.replace(/[\uD800-\uDFFF]/gu, "\uFFFD")); }
    updateSource() {}
  }
  const compiler = createCompiler({ native: FakeNativeCompiler });
  for (const value of ["p-😀", "p-\uD800", "p-\uDC00"]) {
    const expected = value.replace(/[\uD800-\uDFFF]/gu, "\uFFFD");
    assert.equal(compiler.explain(value).candidate, expected);
    assert.equal(compiler.validate(value).candidate, expected);
  }
  compiler.updateSource("unicode", "😀\uD800", undefined, [{ raw: "\uD800", start: 4, end: 7 }]);
  assert.throws(() => compiler.updateSource("unicode", "😀\uD800", undefined,
    [{ raw: "\uD800", start: 4, end: 8 }]), /invalid candidate input/);
});

test("validates explicit and extracted candidate bounds in UTF-8 bytes", () => {
  let extracted = [{ raw: "flex", start: 3, end: 7 }];
  let calls = 0;
  class FakeNativeCompiler {
    extractCandidates() { return extracted; }
    updateSource() { calls++; }
  }
  const compiler = createCompiler({ native: FakeNativeCompiler });
  compiler.updateSource("source", "é flex", undefined, extracted);
  compiler.updateSource("source", "é flex");
  assert.deepEqual(compiler.extractCandidates("é flex"), [{
    raw: "flex", start: 3, end: 7, extractionMode: undefined
  }]);
  const oversized = new Array(100_001);
  Object.defineProperty(oversized, 0, { get() { assert.fail("must not read oversized input"); } });
  assert.throws(() => compiler.updateSource("source", "é flex", undefined, oversized), /exceeds 100000/);
  for (const candidates of [
    null, [null], new Array(1), [Object.create({ raw: "flex", start: 3, end: 7 })],
    [{ raw: "flex", start: -1, end: 4 }],
    [{ raw: "flex", start: 0.5, end: 4 }], [{ raw: "flex", start: 4, end: 3 }],
    [{ raw: "flex", start: 3, end: 8 }], [{ raw: "flex", start: 0, end: 4, extra: true }]
  ]) assert.throws(() => compiler.updateSource("source", "é flex", undefined, candidates));
  extracted = [{ raw: "flex", start: 0, end: 99 }];
  assert.throws(() => compiler.updateSource("source", "é flex"), /invalid candidate/);
  assert.throws(() => compiler.extractCandidates("é flex"), /invalid candidate/);
  assert.equal(calls, 2);
});

test("rejects malformed build, stylesheet and introspection data", () => {
  const stats = {
    sourcesScanned: 0, bytesScanned: 0, candidatesFound: 0, uniqueCandidates: 0,
    candidatesParsed: 0, cacheHits: 0, rulesGenerated: 0, rulesRemoved: 0
  };
  let build = { css: "", diagnostics: [], stats };
  let stylesheet = { css: "", diagnostics: [], plugins: [], sources: [] };
  let validation = { candidate: "flex", valid: true, status: "Valid", diagnostics: [], alternatives: [] };
  class FakeNativeCompiler {
    build() { return build; }
    transformStylesheet() { return stylesheet; }
    validate() { return validation; }
  }
  const compiler = createCompiler({ native: FakeNativeCompiler });
  assert.equal(compiler.validate("flex").valid, true);
  validation = { ...validation, candidate: "grid" };
  assert.throws(() => compiler.validate("flex"), /invalid introspection/);
  validation = { ...validation, candidate: "flex", extra: 1 };
  assert.throws(() => compiler.validate("flex"), /invalid introspection/);
  build = { css: "", diagnostics: [], stats: { ...stats, cacheHits: 0.5 } };
  assert.throws(() => compiler.build(), /stat/);
  for (const span of [{ start: 2 }, { start: 3, end: 2 }, { start: -1, end: 1 }]) {
    build = { css: "", diagnostics: [{ code: "x", message: "x", ...span }], stats };
    assert.throws(() => compiler.build(), /diagnostic span/);
  }
  stylesheet = { css: "", diagnostics: [{ code: "x", message: "x", severity: "fatal" }], plugins: [], sources: [] };
  assert.throws(() => compiler.transformStylesheet("x", ""), /severity/);
});

test("validates complete Rust introspection shapes and rejects nested corruption", () => {
  const candidate = "data-[state=open]:[&>*]:[@media(x)]:[color:red]";
  let result = {
    candidate, grammar_version: 2, normalized: candidate, status: "Valid",
    css: ".x{color:red}", diagnostics: [], alternatives: [], compatibility: "native",
    browser_target: "modern", provenance: [{ kind: "utility", key: "[arbitrary-property]", detail: null }],
    parsed: {
      raw: candidate, important: "None",
      variants: [
        { raw: "data-[state=open]", kind: { Named: {
          name: "data", value: { Arbitrary: { raw: "[state=open]", content: "state=open" } }, modifier: null
        } } },
        { raw: "[&>*]", kind: { ArbitrarySelector: { selector: "&>*" } } },
        { raw: "[@media(x)]", kind: { ArbitraryAtRule: { name: "media", prelude: "(x)" } } }
      ],
      utility: { raw: "[color:red]", negative: false, family: "", value: null, modifier: null,
        arbitrary_property: { raw: "color:red", property: "color", value: { Named: "red" } } }
    }
  };
  let capabilities = {
    schema_version: 1, grammar_version: 2, grammar: "candidate", compiler_version: "0.2.0", active_preset: "windrust",
    utilities: [{
      id: "p", names: ["p"], category: "Spacing", description: "padding",
      value_schema: { namespace: "Spacing", required: true, arbitrary: "Allowed", allowed_values: [], description: "spacing" },
      modifier_schema: { supported: false, required: false, namespace: "Raw", kind: "Unsupported", arbitrary: "Unsupported", description: "" },
      negative_policy: "Unsupported", arbitrary_policy: "Allowed", theme_namespaces: ["spacing"],
      emitted_properties: ["padding"], dependencies: [], ordering_group: 1,
      examples: [{ candidate: "p-4", description: "padding" }], docs_key: "utility.p", stability: "Stable"
    }],
    variants: [{ id: "hover", names: ["hover"], description: "hover", composable: true, ordering: 120,
      allowed_nesting: ["named"], compatibility_profile: "native", examples: ["hover:p-4"], category: "Pseudo" }],
    theme: [{ namespace: "spacing", key: "4", value: "1rem" }],
    diagnostics: [{ code: "syntax.empty", severity: "error", explanation: "empty" }],
    compatibility_profiles: ["native"], extraction_modes: ["text"], browser_target: "modern"
  };
  class FakeNativeCompiler {
    explain() { return result; }
    capabilities() { return capabilities; }
  }
  const compiler = createCompiler({ native: FakeNativeCompiler });
  assert.equal(compiler.explain(candidate).parsed.utility.arbitrary_property.value.Named, "red");
  assert.equal(compiler.capabilities().utilities[0].value_schema.namespace, "Spacing");
  const valid = structuredClone(result);
  for (const value of [
    { Named: "open" },
    { TypedArbitrary: { raw: "[length:2px]", hint: "length", content: "2px" } },
    { CustomProperty: { raw: "(--state)", hint: null, name: "--state" } },
    { Fraction: { numerator: "1", denominator: "2" } }
  ]) {
    result = structuredClone(valid);
    result.parsed.variants[0].kind.Named.value = value;
    assert.doesNotThrow(() => compiler.explain(candidate));
  }
  for (const mutate of [
    value => { value.grammar_version = 2.5; },
    value => { value.parsed.utility.arbitrary_property.extra = true; },
    value => { value.parsed.variants[0].kind.Named.value.Arbitrary.extra = true; },
    value => { value.parsed.variants[1].kind.ArbitrarySelector.selector = 7; },
    value => { value.alternatives = [{ candidate: "x", score: 1.5, reason: "x" }]; },
    value => { value.diagnostics = [{ severity: "error", code: "x", message: "x",
      span: { start: 3, end: 2 }, help: null, explanation: null, suggestions: [] }]; }
  ]) {
    result = structuredClone(valid);
    mutate(result);
    assert.throws(() => compiler.explain(candidate), /invalid introspection/);
  }
  const validCapabilities = structuredClone(capabilities);
  for (const mutate of [
    value => { value.schema_version = 0; },
    value => { value.utilities[0].value_schema.extra = true; },
    value => { value.utilities[0].examples[0].candidate = 4; },
    value => { value.variants[0].ordering = 0.5; },
    value => { value.diagnostics[0].severity = "fatal"; }
  ]) {
    capabilities = structuredClone(validCapabilities);
    mutate(capabilities);
    assert.throws(() => compiler.capabilities(), /invalid introspection/);
  }
});
