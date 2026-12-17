# Troubleshooting

Start with one class and the smallest file that uses it. Compare the candidate
report, the emitted CSS and the styles the browser actually loads.

## A class has no effect

For a page with `class="flex p-4"`, run these commands from the project root.
If the build uses `--config`, pass the same file to both commands.

```bash
windrust explain p-4 --json
windrust build --pretty --stats index.html
```

1. **The report has no CSS.** Check the diagnostic code and suggested alternatives.
   If the class comes from a stylesheet's `@plugin`, test with the full stylesheet
   build too. `explain` only loads its explicit configuration and built-ins.
2. **The report has CSS but the build omits it.** Check the
   [supported extensions and skipped directories](./CLI.md#input-discovery).
   Try a literal class in the affected file. A build can succeed while skipping
   unknown names, since your application may define its own classes.
3. **The output contains the rule.** Check the browser's Network panel for the
   stylesheet and inspect the element's computed styles. Look for a later
   declaration, a media query that is inactive, or a missing ancestor for a
   [scoped build](./RUST.md#configure-and-scope-output). In [Vite](./VITE.md),
   verify the entry imports `virtual:windrust.css` or your custom module ID.

### Dynamic class names

An [extractor](./EXTRACTION.md) cannot infer every possible value of a runtime
expression such as `"p-" + size`. Write complete class names in the source.

```tsx
export function Panel({ compact }: { compact: boolean }) {
  return <div className={compact ? "p-2" : "p-4"} />;
}
```

For a fixed list supplied by external data, add the candidates to a stylesheet
included in the CLI build.

```css
@source inline("p-2 p-4");
```

```bash
windrust build --pretty --stylesheet styles/app.css
```

## Read a diagnostic

Run `windrust validate 'p-[]' --json` to see a failing report. The command returns
a nonzero status and writes JSON to stdout. A file build prints diagnostics to
stderr, with a source path and a `start..end` range when available. These are
zero-based UTF-8 byte offsets with an exclusive end. An empty range can point to
the position where a value is missing.

| Code | What to check |
| --- | --- |
| `syntax.empty-arbitrary-value` | Supply a value such as `p-[12px]`, or use a theme utility such as `p-4`. |
| `utility.unknown` or `variant.unknown` | Check the spelling and active registry with `windrust capabilities --config windrust.json`. |
| `utility.unknown-theme-value` | Check that the token exists in the right [theme namespace](./CONFIGURATION.md) and the build loads that configuration. |
| `utility.unsupported-negative` | Check the utility's negative-value support. For example, `-mt-4` is valid and `-w-4` produces this error. |
| `apply.unknown-utility` | Check the applied name. Define a reusable class earlier in the stylesheet or load it with [`@reference`](./APPLY.md#cross-file-composition-with-reference). |
| `apply.invalid-context` | Move `@apply` into a style rule. Avoid stylesheet root, declaration-only at-rules and nested style rules. |
| `browser.unsupported-feature` | Check the [browser target](./COMPATIBILITY.md). The CSS can still be emitted. Provide a fallback if the target needs one. |

A validation failure can accompany a successful build. For example,
`field-sizing-content` produces a warning with `"browserTarget": "legacy"`.
Validation treats that warning as a failure. See [CLI exit codes](./CLI.md#exit-codes)
for the difference between `validate` and `explain`.

## The output file is missing or stale

- Create the parent directory first. For `-o dist/site.css`, run `mkdir -p dist`.
  Check that both the directory and any existing file are writable.
- Use `windrust watch --once --stats src` with your normal input and configuration
  flags to check a single build. Then run `watch` without `--once` to observe edits.
  A running watcher keeps the last valid file when compilation reports errors.
- If a dependency is missing or outside `--project-root`, resolve its path from
  the **declaring stylesheet**. Check symlink destinations and nested references.
  Fix the path or move the dependency inside the intended project root.
- If a watch process exited during startup, fix the reported input, configuration
  or filesystem error and restart it. Reload the page after a successful rebuild.

During a watch session, `sources_scanned` and `candidates_found` count updates
since the last build. `unique_candidates` counts active candidate strings across
all sources. A low scan count can be normal. Compare `cache_hits` with
`candidates_parsed` to see how much work was reused.

## Editor completion, hover and diagnostics

The language server is a separate executable. From the WindRust checkout, install
it with Cargo.

```bash
cargo install --locked --path crates/windrust-lsp
```

1. Register `windrust-lsp` in your editor's LSP client as a **stdio** server
   with no arguments. Use the installed executable's absolute path if the editor
   cannot find it. Running it in a terminal waits for protocol messages.
2. Enable it for the source types you use, such as HTML, Vue, Svelte, Astro, JSX
   or TSX. Open a project folder so the editor sends its workspace root.
3. In an HTML file, type `fl` inside `class="grid fl"` and request completion.
   Expect `flex`. Complete the word and hover over it to see CSS. Try `p-[]`
   inside the class list to check diagnostics. Completion is limited to recognized
   class contexts, including supported JavaScript helper calls.

The server reads `windrust.json` at the workspace root, falling back to
`utilitycss.json` and then built-in defaults. The CLI requires an explicit
`--config` to use that same file. Check the editor's language-server log for
the loaded path and any configuration errors. With multiple workspace folders,
the most specific matching root wins.

On the development branch, clients without file-watching support trigger
configuration checks on document activity. If an older server still shows stale
results after a config edit, restart the server.
