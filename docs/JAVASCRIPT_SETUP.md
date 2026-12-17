# JavaScript setup

Use Node.js 22 for workspace development. The JavaScript adapters support Node.js 20+. The Bun
adapter and component gallery require Bun 1.4 or later. Native builds use the platform's C toolchain
and Rust. On Windows, install LLVM with `winget install -e --id LLVM.LLVM` and add `lld-link` to
`PATH` as required by [the workspace linker configuration](../.cargo/config.toml).

## Build from a checkout

From the repository root, install workspace dependencies, build the platform's Node-API binary,
and compile the TypeScript adapters.

```bash
npm ci
npm run build:native
npm run build
```

The native step uses `@napi-rs/cli` to compile `crates/utilitycss-napi` and places a platform
`.node` file in `packages/utilitycss-napi`. Rerun that step if the loader reports a missing
binding. The TypeScript step builds the Node, Bun, Vite, and WASM wrappers. The root scripts
also run through `bun run`.

The CI release matrix builds Linux x64 GNU, Windows x64 MSVC, macOS ARM64, and macOS x64. The
[release guide](./RELEASE.md) covers packaging those targets. See the
[GitHub release notes](https://github.com/RemakeLive/tailwind-rs/releases) for installing
prebuilt tarballs into another project.

## Connect an adapter

- [Vite integration](./VITE.md) shows the plugin and virtual stylesheet imports.
- [Node, Bun, and Deno adapter reference](./ADAPTERS.md) describes the shared compiler lifecycle.
- [Bun and Preact example](../examples/bun/README.md) covers its setup, dev server, and verification.

The [test matrix](./PRODUCTION_TEST_MATRIX.md) lists JavaScript checks and native smoke tests.
