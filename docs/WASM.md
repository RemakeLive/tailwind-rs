# WebAssembly integration

Use `@windrust/wasm` to compile CSS in a browser playground or a script without a native
addon. The package includes JavaScript bindings and a WebAssembly binary. Install the
[release tarball](./JAVASCRIPT_SETUP.md#install-a-release) or [build from source](#build-from-source).
You can use this package independently of the [Vite](./VITE.md) and [Bun](./BUN.md) plugins.

## Compile a preview

For a quick check with Node.js 24, save this as `preview.mjs` and run `node preview.mjs`.
Read the installed asset as bytes so the example works with both the v0.2.0 release and
the current checkout. For a browser app, swap the initialization as shown below.

```js
import { readFile } from "node:fs/promises";
import { createBundledWasmCompilerAdapter } from "@windrust/wasm";

const url = new URL(import.meta.resolve("@windrust/wasm/module.wasm"));
const moduleSource = await readFile(url);
const compiler = await createBundledWasmCompilerAdapter({ moduleSource });
try {
  const path = "preview.html";
  compiler.updateSource(path, '<main class="p-4">Preview</main>', path);
  const { css, diagnostics } = compiler.build();
  for (const diagnostic of diagnostics) {
    console.warn(diagnostic.code, diagnostic.message);
  }
  if (diagnostics.some(d => (d.severity ?? "error") === "error")) {
    throw new Error("Preview failed");
  }
  console.log(css);
  console.log(compiler.explain("p-4").status);
} finally {
  compiler.dispose();
}
```

Expect `.p-4{padding:1rem;}` and `Valid` in the console. Only initialization is asynchronous.
For a live editor, keep the compiler between edits, update the same source ID on each change,
and dispose it when the editor closes. Keep the last valid preview if a build reports errors.
The [Node.js guide](./NODE.md) shows how to replace and remove sources.

## Load the binary in a browser

In your browser entry module, replace everything before `try` with this code.

```js
import { createBundledWasmCompilerAdapter } from "@windrust/wasm";

const compiler = await createBundledWasmCompilerAdapter();
```

The generated bindings resolve `windrust_wasm_bg.wasm` relative to their own
URL by default. Deploy the emitted asset with the JavaScript and serve it as
`application/wasm`. Check the browser's Network panel if initialization fails. A missing
asset may return the HTML application shell even with a successful HTTP status.

To control the URL in Vite, use this initialization instead. The `?url` import asks Vite to emit the package's binary as an asset.

```js
import { createBundledWasmCompilerAdapter } from "@windrust/wasm";
import wasmUrl from "@windrust/wasm/module.wasm?url";

const compiler = await createBundledWasmCompilerAdapter({ moduleSource: wasmUrl });
```

## Troubleshoot initialization

If Node reports `fetch failed` for a local file, use the explicit bytes from the first
example. The v0.2.0 browser loader tries to fetch the file by default. The current
checkout adds direct reads of local file URLs in Node.

Each call creates a separate compiler, but the bundled factories share one initialized
module. **Use the same source on every call**. In the checkout, omitting `moduleSource`
is equivalent to explicitly passing the bundled asset URL. URL objects and equivalent
file URL strings compare by their canonical URL. Buffers and views compare by bytes;
the first call snapshots its bytes, so later mutations do not change the initialized
module. Compiled modules, requests and responses compare by object identity. The checkout
rejects a different source with a `TypeError`; the v0.2.0 release continues using the
first module.

## Choose a binding

| API | Node-compatible adapter | Raw bindings |
| --- | --- | --- |
| Bundled factory | `createBundledWasmCompilerAdapter()` | `createBundledWasmCompiler()` |
| Already initialized bindings | `createWasmCompilerAdapter(module)` | `createWasmCompiler(module)` |
| Explicit candidates | `updateSource(id, text, path, candidates)` | `updateSourceWithCandidates(id, text, path, candidates)` |
| `explain`, `validate`, `capabilities` | Decoded objects | JSON strings |
| Cleanup | `dispose()` | `free()` |

Both bundled factories accept `config` text, `pretty`, and `browserTarget` alongside
`moduleSource`. Both APIs return `{ css, diagnostics, stats }` from `build()`. See the
[adapter reference](./ADAPTERS.md) for extraction and candidate limits.

## Build from source

Use Node.js 24, npm, and stable Rust with rustup. Run these commands at the repository root
in a POSIX shell. The `wasm-bindgen-cli` version must match the crate in `Cargo.lock`.

```sh
npm ci
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.127 --locked
CARGO_PROFILE_RELEASE_PANIC=abort cargo build --locked -p windrust-wasm --release --target wasm32-unknown-unknown
npm run build --workspace=@windrust/wasm
npm run build:bindings --workspace=@windrust/wasm
npm run smoke:packed-wasm
```

The bindings step creates the JavaScript loader and binary under
`packages/windrust-wasm/dist/bindings/`. If the import fails there, check that the Rust build
wrote to the default `target/` directory and that the bindings step ran. The smoke test
installs a packed copy, checks its types and runs it in Node. Look for
`Packed WASM runtime and types passed`.
