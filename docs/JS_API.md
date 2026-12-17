# JavaScript compiler API

The [Node.js compiler](./NODE.md) and the [WebAssembly adapter](./WASM.md) expose the
same operations. Use the adapter factories below when you want one implementation of
a build script, editor preview, or validation tool across both runtimes.

## Create a compiler

| Package | Factory | Returns |
| --- | --- | --- |
| `@windrust/node` | `createCompiler(options?)` | `Compiler` |
| `@windrust/wasm` | `createBundledWasmCompilerAdapter(options?)` | `Promise<WasmCompilerAdapter>` |

Await the bundled WASM factory. Once the compiler is ready, all methods are synchronous.
The raw WASM factory `createBundledWasmCompiler()` has a [different API](./WASM.md#choose-a-binding).

| Shared option | Meaning |
| --- | --- |
| `config?: string` | [Configuration](./CONFIGURATION.md) supplied as CSS or JSON text. Read files in the host. |
| `pretty?: boolean` | Pass `true` for readable CSS. Output is compact by default. |
| `browserTarget` (optional) | Use `modern`, `evergreen`, `safari-15`, or `legacy` for compatibility diagnostics. |

WASM also accepts [`moduleSource`](./WASM.md) to control binary loading. Keep a compiler
per project and configuration. To change the configuration, create a new instance and
submit the current sources again.

## Update sources and build

These signatures use the types shared by both adapters.

```ts
interface SourceOperations {
  updateSource(id: string, content: string, path?: string, candidates?: readonly CandidateInput[]): void;
  extractCandidates(content: string, path?: string): readonly CandidateInput[];
  removeSource(id: string): boolean;
  build(): BuildResult;
  transformStylesheet(id: string, content: string, path?: string): StylesheetResult;
  dispose(): void;
}
```

- **`updateSource`** inserts or replaces one entry. Keep the ID stable across edits. Pass
  the filename as `path` to select the extractor for TSX, Vue, or another supported language.
- **`extractCandidates`** returns the detected classes and spans without storing a source.
  Omit the fourth argument to `updateSource` for automatic extraction. Pass a list to
  supply the entire selection yourself, including an empty list to select nothing.
- **`removeSource`** returns `true` if the entry existed. Rebuild after a deletion to drop
  any rules no remaining source uses.
- **`build`** returns `{ css, diagnostics, stats }`. The CSS covers all active sources.
  Counters such as `sourcesScanned`, `cacheHits`, and `rulesRemoved` describe the work
  done for that build.
- **`transformStylesheet`** resolves [`@apply`](./APPLY.md) in authored CSS. Its separate
  result contains `css`, `diagnostics`, plugin paths in `plugins`, and source directives
  in `sources`. The host decides how to handle those directives and combine the CSS.
- **`dispose`** releases the instance. Calling it again is safe. Other methods throw after disposal.

In the current checkout, both native and WASM compiler instances accept at most
4,096 active sources and 128 MiB of source payload. The payload counts UTF-8 bytes
for source IDs, paths, contents and explicitly supplied candidate text, plus 64
bytes per explicit candidate for span and indexing overhead. Explicit candidate
lists are also limited to 100,000 items per update. Replacing a source reuses its
budget; removing one releases it. Rejected updates leave the previous source
unchanged. These limits apply to the adapters, not the Rust core compiler.

### Supply candidate spans

Each `CandidateInput` has `raw`, `start`, `end`, and optionally `extractionMode`
(`text`, `static`, `ast`, or `hybrid`). The half-open span must match `raw` exactly.
Offsets count UTF-8 bytes. For example, `é` occupies two bytes, so `p-4` starts at byte 8.

```js
compiler.updateSource("card", "é flex p-4", "card.html", [
  { raw: "p-4", start: 8, end: 11, extractionMode: "static" }
]);
console.log(compiler.build().css);
```

On a fresh default compiler this prints `.p-4{padding:1rem;}`. The selection excludes `flex`.

## Inspect or merge classes

| Method | What to read |
| --- | --- |
| `validate(candidate: string): ValidationResult` | Check `valid` and `status`. For `flx`, the ranked `alternatives` include `flex`. |
| `explain(candidate: string): ExplanationResult` | Inspect `parsed`, `normalized`, `provenance`, and `css`. The CSS can be `null`. |
| `capabilities(): CapabilityResult` | Read the active [capability manifest](./CAPABILITIES.md), including `grammar_version`, `utilities`, and `variants`. |
| `mergeClasses(classes: string): string` | Resolve conflicts in a class list. For example, `p-2 p-4 flex` becomes `p-4 flex`. |

The inspection methods return decoded objects. They preserve fields such as
`browser_target`, while build statistics use camelCase. Check `status` even when an
explanation contains CSS, since a rule can use an unsupported browser feature.

## Handle errors and clean up

Compiler creation can fail if the binding cannot load or the configuration is invalid.
Bad candidate spans can throw during an update. Catch these failures at your host's
error boundary and use `finally` to release a compiler you own.

A successful method call can still report diagnostics. Check both build and stylesheet
results before publishing CSS. The following helper treats missing severity as an error,
matching the Vite and Bun plugins.

```js
function checkedCss({ css, diagnostics }) {
  for (const item of diagnostics) {
    console.warn(item.code, item.message, item.source, item.help);
  }
  if (diagnostics.some(item => (item.severity ?? "error") === "error")) {
    throw new Error("WindRust reported a compilation error");
  }
  return css;
}
```

## v0.2.0 and the current checkout

- For v0.2.0 under Node, [pass WASM bytes explicitly](./WASM.md#compile-a-preview).
  The checkout also reads local file URLs automatically and rejects changes to
  `moduleSource` after initialization.
- The checkout validates introspection results more strictly and limits explicit
  candidate lists to 100,000 per update. Use the documented fields and target names
  for compatibility with both versions.
- The checkout adds `formatDiagnostic(diagnostic, location?)` to `@windrust/node`.
  Read diagnostic fields directly when sharing code with WASM or v0.2.0.
