# Release and Versioning

## Versioning

Use semantic versioning.

Before `1.0`, treat minor versions as potentially breaking but document migrations.

After `1.0`:

- patch: bug fixes, no intentional public breakage,
- minor: backward-compatible features,
- major: breaking public API or stabilized grammar changes.

## Version surfaces

Version separately or in a coordinated workspace:

- Rust crates,
- CLI,
- Node/Bun package,
- WASM/Deno package,
- Vite plugin.

The Bun bundler integration uses the package name `@windrust/bun`; it depends on the generic
`@windrust/node` lifecycle adapter and does not publish a second native compiler.

Prefer synchronized core semantic versions to reduce compatibility confusion.

## Protocol compatibility

Bindings/adapters that communicate through serialized data should expose a protocol/schema version.

## Release checklist

- all CI green,
- full test suite,
- adapter conformance suite,
- benchmark comparison,
- changelog,
- migration notes for breaking changes,
- docs match implementation,
- package smoke tests,
- reproducible build checks where practical.

## Artifact validation

The native package uses N-API's platform-package layout. Each advertised target
MUST be built in its native CI job. The CI workflow uploads those artifacts and
assembles them in a separate packaging job. With all four native artifacts in
`packages/windrust-napi`, run the same assembly locally:

```sh
npm exec --offline -- napi artifacts --cwd packages/windrust-napi --output-dir .
npm run prepare:release --workspace=@windrust/napi
```

The first command copies the binaries into the platform packages. The second
updates the optional dependencies in the root package and validates the package
layout. CI uploads the prepared npm tarballs and their SHA-256 checksums.
Publish the verified packages from the same immutable GitHub tag.

The checkout leaves the platform dependencies for the release preparation step
so `npm ci` can run before the platform packages exist on npm. A local
`npm pack --workspace=@windrust/napi` requires a bundled native build. The
assembled release pack MUST declare all four exact optional dependency versions
and pass validation with a nonempty native binary in each platform tarball.

The WASM package MUST include the binary and web bindings verified by the WASM
CI job. The packaging job downloads those bindings alongside the native
artifacts. To build the equivalent package locally, install the
`wasm32-unknown-unknown` Rust target and the version of `wasm-bindgen` pinned by
CI, then run:

```sh
CARGO_PROFILE_RELEASE_PANIC=abort forge build --locked --no-store -p windrust-wasm --release --target wasm32-unknown-unknown
npm run build --workspace=@windrust/wasm
npm run build:bindings --workspace=@windrust/wasm
npm run smoke:packed-wasm
```

Before publishing, run `cargo package --allow-dirty --workspace`,
`npm run validate:packages`, `npm run smoke:packed-node`,
`npm run smoke:packed-bun`, and `npm run smoke:packed-wasm` in a clean
checkout containing the built native and WASM artifacts. The smoke tests MUST
install packed tarballs in separate temporary projects and compile CSS without
workspace symlinks. `@windrust/bun` MUST be packed and installed together with
`@windrust/node`, `@windrust/napi`, and the current platform package.

## Local release sequence

When GitHub Actions is unavailable because of an external account or billing limitation, use the
local release gate and record platform limitations honestly:

```text
npm run release:check
    ↓
cargo package --allow-dirty --workspace
    ↓
npm run validate:packages
    ↓
npm run smoke:packed-node
npm run smoke:packed-bun
npm run smoke:packed-wasm
    ↓
verify current-platform native artifact
    ↓
record SKIP entries for unavailable architectures
    ↓
create an immutable release candidate tag only after all required evidence is collected
```

A GitHub workflow with zero executed steps MUST NOT be described as a green release check. CI
configuration and all required jobs should remain in the repository for later execution.

## Changelog categories

- Added
- Changed
- Fixed
- Performance
- Deprecated
- Removed
- Security

## Deprecation

After `1.0`, deprecated APIs should normally survive at least one minor release before removal in a major release.

## Grammar stability

Class DSL syntax is a public API.

A syntax change can be more disruptive than a Rust API change and must be treated accordingly.

## Release channels

Possible future channels:

- stable,
- beta,
- nightly/next.

Do not create channels until there is a concrete user need.
