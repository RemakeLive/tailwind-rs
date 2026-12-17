# Node.js integration

Use `@windrust/node` when your script owns the source files and decides where to write CSS.
It requires Node.js 20+ and a matching native binding. Follow [JavaScript setup](./JAVASCRIPT_SETUP.md)
to install the release packages or build the checkout. For the same workflow without an
addon, use the [WebAssembly adapter](./WASM.md).

## Compile a component

Save this as `compile.mjs` in your project or at the root of a built checkout.
The script compiles a TSX component in memory, prints CSS to stdout, and sends diagnostics
to stderr so you can redirect the CSS to a file.

```js
import { createCompiler } from "@windrust/node";

const compiler = createCompiler();
try {
  const path = "src/Button.tsx";
  const source = 'export const Button = () => <button className="flex p-4">Save</button>';
  compiler.updateSource(path, source, path);

  const result = compiler.build();
  for (const diagnostic of result.diagnostics) {
    console.error(diagnostic.code, diagnostic.message);
  }
  if (result.diagnostics.some(d => (d.severity ?? "error") === "error")) {
    process.exitCode = 1;
  } else {
    console.log(result.css);
  }
} finally {
  compiler.dispose();
}
```

```sh
node compile.mjs
```

Look for both `.flex{display:flex;}` and `.p-4{padding:1rem;}`. The compiler reads the
string you pass to `updateSource`. To compile a real file, import `readFile` from
`node:fs/promises` and replace the source assignment with
`const source = await readFile(path, "utf8")`.

The current checkout also exports `formatDiagnostic(diagnostic)` for command-line tools
that want source locations, help, and suggestions. The v0.2.0 release uses the diagnostic
fields directly as shown above.

## Rebuild after an edit

Keep a compiler alive for the duration of a watch session. In `updateSource(id, content, path)`,
the ID identifies the entry to replace, while the optional path selects the extractor.
Pass the filename for both when possible, especially for TSX and framework files.

Try these calls inside the same `try` block, after the first build.

```js
compiler.updateSource(path, 'export const Button = () => <button className="grid" />', path);
const next = compiler.build();
console.log(next.css);
console.error(next.stats.rulesRemoved);

compiler.removeSource(path);
console.log(compiler.build().css);
```

The second build contains `.grid` and drops the old utilities because no other source uses them.
Removing the only source leaves empty CSS. A host watching files should call `removeSource(id)`
on deletion. After `dispose()`, compiler operations throw.

## Configure and inspect the compiler

Pass [configuration](./CONFIGURATION.md) as CSS or JSON **text**. To try a custom spacing
token, replace `createCompiler()` with this call and change `p-4` to `p-card` in the component.

```js
createCompiler({
  config: "@theme { --spacing-card: 1.125rem; }",
  browserTarget: "safari-15",
  pretty: true
})
```

The result should include `padding: 1.125rem`. The browser target controls compatibility
diagnostics. Recreate the compiler and replay your sources if configuration changes.

| Question | Call |
| --- | --- |
| Which classes did the extractor see? | `compiler.extractCandidates(source, path)` |
| Why did a class resolve this way? | `compiler.explain("p-card")` |
| Is there a likely correction? | `compiler.validate("bg-reed-500").alternatives` |
| Which grammar is active? | `compiler.capabilities().grammar_version` |

If a host already knows the candidates, pass them as a fourth argument to `updateSource`
to bypass extraction. Each entry has `raw`, an inclusive `start`, and an exclusive `end`
in UTF-8 bytes. The limit is 100,000 entries per update.

## Transform an authored stylesheet

Use `transformStylesheet` for [CSS recipes](./APPLY.md). Run this inside the compiler's
lifetime with the default settings.

```js
const sheet = compiler.transformStylesheet(
  "src/app.css",
  ".button { @apply flex p-4; }",
  "src/app.css"
);
for (const diagnostic of sheet.diagnostics) {
  console.error(diagnostic.code, diagnostic.message);
}
console.log(sheet.css);
```

The returned CSS is `.button{display:flex;padding:1rem;}`. Write it alongside the generated
utilities yourself. Check the stylesheet diagnostics separately from `build().diagnostics`.
The result also lists `plugins` and `sources` directives for the host to handle.

See the [adapter reference](./ADAPTERS.md) for extraction and lifecycle details.
