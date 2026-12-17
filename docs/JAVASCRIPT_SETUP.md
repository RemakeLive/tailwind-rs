# JavaScript setup

Choose where WindRust should compile your CSS. The Node, Vite, and Bun packages share a native
Node-API binding. The WebAssembly package ships its own compiler.

| Goal | Start here | What loads the compiler |
| --- | --- | --- |
| Build CSS from a script or editor | [Node.js](./NODE.md) | `@windrust/node` |
| Generate a stylesheet in a Vite app | [Vite](./VITE.md) | `@windrust/vite` in the dev server or build process |
| Bundle HTML or serve it with hot reload | [Bun](./BUN.md) | `@windrust/bun` in Bun's bundler |
| Compile in a browser or without a native addon | [WebAssembly](./WASM.md) | `@windrust/wasm` in your own code |

Choose **one** setup below. Use a release for a separate project, or build a checkout to try
the examples against the current source. The packages expose ES modules and TypeScript declarations.

## Install a release

Download matching tarballs from a single [GitHub release](https://github.com/RemakeLive/windrust/releases).
Check the release notes for that version's API and [verify the downloads](./RELEASE.md).
Registry publication is separate. The older v0.1.0 packages use a [different scope](./MIGRATION_WINDRUST.md).

For a native integration, install the Node wrapper, the N-API loader, and **one** platform package
for the machine running the build. Choose the architecture of the running process. For example,
`node -p "process.platform + ' ' + process.arch"` prints `linux x64` on x64 Linux.

| Build machine | Platform package |
| --- | --- |
| Linux x64 with glibc | `@windrust/napi-linux-x64-gnu` |
| Windows x64 with MSVC | `@windrust/napi-win32-x64-msvc` |
| macOS on Apple silicon | `@windrust/napi-darwin-arm64` |
| macOS on Intel | `@windrust/napi-darwin-x64` |

For example, with the v0.2.0 tarballs in your project's `vendor/` directory, this installs
the Vite integration on Linux x64 with glibc. Adjust the version and platform to your files.

```sh
npm install --save-dev ./vendor/windrust-node-0.2.0.tgz \
  ./vendor/windrust-napi-0.2.0.tgz \
  ./vendor/windrust-napi-linux-x64-gnu-0.2.0.tgz \
  ./vendor/windrust-vite-0.2.0.tgz
```

- For a Node script, omit the last tarball. If your server compiles CSS at runtime,
  install its dependencies without `--save-dev`.
- For Bun, replace the last tarball with `./vendor/windrust-bun-0.2.0.tgz`.
- For WebAssembly, install **only** `npm install ./vendor/windrust-wasm-0.2.0.tgz`.
  Neither bundler plugin automatically switches to WASM when a native binding is missing.

Keep the local tarballs available to subsequent installs, including CI.

## Build from a checkout

For native development, use Node.js 24, npm, stable Rust 1.88 or later, and a platform C
toolchain. On Windows, install LLVM with `winget install -e --id LLVM.LLVM` and put
`lld-link` on `PATH`. For a WASM-only build, follow the [WASM build steps](./WASM.md#build-from-source).

Run these commands from the WindRust repository root.

```sh
npm ci
npm run build:native
npm run build
npm run test:native --workspace=@windrust/node
```

The native build puts a platform-specific `.node` file in `packages/windrust-napi`.
The TypeScript build writes the adapters to each package's `dist/` directory. It compiles
the WASM wrapper only. The last command loads the real native compiler and tests TSX
extraction, CSS transforms, and diagnostics.

Run examples in the checkout or a subdirectory so imports resolve through the npm workspace.
Rebuild the native binding after Rust changes and the adapters after TypeScript changes.

## Check a failing installation

- **Missing `dist/index.js`** — run `npm run build` at the workspace root.
- **Cannot load the native binding** — rerun `npm run build:native` in a checkout. In a
  release install, check the loader, wrapper, and platform versions together with
  `npm ls @windrust/node @windrust/napi` and verify the platform package from the table.
- **Tests pass but the addon fails to load** — `npm test` uses test doubles for adapter coverage
  and includes Bun tests requiring Bun 1.4+. Use the native test command above to check the binary.

See the [adapter reference](./ADAPTERS.md) for lifecycle details and the
[test matrix](./PRODUCTION_TEST_MATRIX.md) for packed-package checks.
