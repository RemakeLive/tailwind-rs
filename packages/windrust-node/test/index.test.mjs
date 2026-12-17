import assert from "node:assert/strict";
import test from "node:test";

import { createCompiler } from "../dist/index.js";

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
      return [{ raw: "flex", start: 24, end: 28 }];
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
  assert.deepEqual(calls[0][3], [{ raw: "flex", start: 24, end: 28 }]);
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
