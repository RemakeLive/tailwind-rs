import assert from "node:assert/strict";
import test from "node:test";

import { createWasmCompiler, createWasmCompilerAdapter } from "../dist/index.js";

test("forwards the WASM compiler surface", () => {
  const stats = {
    sourcesScanned: 1,
    bytesScanned: 16,
    candidatesFound: 1,
    uniqueCandidates: 1,
    candidatesParsed: 1,
    cacheHits: 0,
    rulesGenerated: 1,
    rulesRemoved: 0
  };
  const constructed = [];
  class FakeCompiler {
    constructor(...args) {
      constructed.push(args);
    }
    updateSource(...args) {
      constructed.push(["updateSource", ...args]);
    }
    updateSourceWithCandidates(...args) {
      constructed.push(["updateSourceWithCandidates", ...args]);
    }
    extractCandidates(content, path) {
      return [{ raw: "flex", start: 0, end: 4, extractionMode: content && path ? "ast" : "static" }];
    }
    explain(candidate) {
      return JSON.stringify({ candidate, status: "Valid" });
    }
    validate(candidate) {
      return JSON.stringify({ candidate, valid: true, status: "Valid" });
    }
    capabilities() {
      return JSON.stringify({ version: 1 });
    }
    mergeClasses(classes) {
      return classes.replace("px-2 p-4", "p-4");
    }
    removeSource() {
      return true;
    }
    build() {
      return {
        css: ".flex{display:flex;}",
        diagnostics: [
          {
            severity: "warning",
            code: "browser.unsupported",
            message: "field-sizing is not supported by the active target",
            source: "src/app.html",
            start: 0,
            end: 4
          }
        ],
        stats
      };
    }
    transformStylesheet() {
      return {
        css: ".button{display:flex;}",
        diagnostics: [],
        plugins: ["./plugin.json"],
        sources: [{ kind: "path", value: "./src" }]
      };
    }
    free() {}
  }

  const compiler = createWasmCompiler({ WasmCompiler: FakeCompiler }, true, "{}", "safari-15");
  assert.deepEqual(constructed[0], [true, "{}", "safari-15"]);
  compiler.updateSource("src/app.html", "flex", "src/app.html");
  compiler.updateSourceWithCandidates("src/app.tsx", "p-4", "src/app.tsx", [
    { raw: "p-4", start: 0, end: 3, extractionMode: "ast" }
  ]);
  assert.deepEqual(constructed[1], ["updateSource", "src/app.html", "flex", "src/app.html"]);
  assert.deepEqual(constructed[2][0], "updateSourceWithCandidates");
  assert.deepEqual(compiler.extractCandidates("<div />", "src/app.tsx"), [
    { raw: "flex", start: 0, end: 4, extractionMode: "ast" }
  ]);
  assert.equal(JSON.parse(compiler.explain("flex")).status, "Valid");
  assert.equal(JSON.parse(compiler.validate("flex")).valid, true);
  assert.equal(JSON.parse(compiler.capabilities()).version, 1);
  assert.equal(compiler.mergeClasses("px-2 p-4"), "p-4");
  assert.equal(compiler.removeSource("src/app.html"), true);
  const result = compiler.build();
  assert.equal(result.css, ".flex{display:flex;}");
  assert.deepEqual(result.diagnostics, [
    {
      severity: "warning",
      code: "browser.unsupported",
      message: "field-sizing is not supported by the active target",
      source: "src/app.html",
      start: 0,
      end: 4
    }
  ]);
  assert.equal(result.stats.sourcesScanned, 1);
  assert.deepEqual(
    compiler.transformStylesheet("styles.css", ".button { @apply flex; }"),
    {
      css: ".button{display:flex;}",
      diagnostics: [],
      plugins: ["./plugin.json"],
      sources: [{ kind: "path", value: "./src" }]
    }
  );
  compiler.free();
});

test("the Node-compatible facade uses explicit or extracted candidates and decodes introspection", () => {
  const calls = [];
  const selected = [{ raw: "flex", start: 0, end: 4, extractionMode: "ast" }];
  class FakeCompiler {
    extractCandidates(...args) {
      calls.push(["extractCandidates", ...args]);
      return selected;
    }
    updateSourceWithCandidates(...args) {
      calls.push(["updateSourceWithCandidates", ...args]);
    }
    explain(candidate) {
      return JSON.stringify({ candidate, status: "Valid", grammar_version: 2 });
    }
    validate(candidate) {
      return JSON.stringify({ candidate, status: "Unresolved", valid: false });
    }
    capabilities() {
      return JSON.stringify({ schema_version: 1, browser_target: "modern" });
    }
    free() {
      calls.push(["free"]);
    }
  }

  const compiler = createWasmCompilerAdapter({ WasmCompiler: FakeCompiler });
  compiler.updateSource("app", "flex", "app.tsx", selected);
  compiler.updateSource("empty", "flex", "empty.tsx", []);
  compiler.updateSource("auto", "flex", "auto.html");

  assert.deepEqual(calls, [
    ["updateSourceWithCandidates", "app", "flex", "app.tsx", selected],
    ["updateSourceWithCandidates", "empty", "flex", "empty.tsx", []],
    ["extractCandidates", "flex", "auto.html"],
    ["updateSourceWithCandidates", "auto", "flex", "auto.html", selected]
  ]);
  assert.deepEqual(compiler.explain("flex"), { candidate: "flex", status: "Valid", grammar_version: 2 });
  assert.deepEqual(compiler.validate("flx"), { candidate: "flx", status: "Unresolved", valid: false });
  assert.deepEqual(compiler.capabilities(), { schema_version: 1, browser_target: "modern" });

  compiler.dispose();
  compiler.dispose();
  assert.deepEqual(calls.at(-1), ["free"]);
  assert.equal(calls.filter(([method]) => method === "free").length, 1);
  assert.throws(() => compiler.build(), /has been disposed/);
});

test("the Node-compatible facade rejects non-object introspection results", () => {
  class FakeCompiler {
    explain() {
      return "[]";
    }
  }
  const compiler = createWasmCompilerAdapter({ WasmCompiler: FakeCompiler });

  assert.throws(() => compiler.explain("flex"), /invalid introspection result/);
});
