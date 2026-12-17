# Changelog

All notable changes to this pre-1.0 project are documented here. Minor
versions MAY contain breaking API or grammar changes until 1.0.

## [Unreleased]

### Changed

- Preserve authored composition order, follow static Vue class expressions, validate adapter responses, and verify packed native binaries before release.
- Share strict JavaScript adapter validation, bound adapter source storage, and verify WASM packages before release.

### Fixed

- Correct negative padding policy, parse diagnostic positions, important-marker
  validation, mixed-case static class extraction, compatibility fixture strictness,
  warning-only validation, and benchmark median-noise comparison.
- Fix rootless editor configuration, batched Unicode locations, WASM source identity,
  and Vite plugin cleanup.

## [0.2.0] - 2026-12-17

### Added

- Ship the WebAssembly binary and web bindings with the WASM adapter.
- Offer a typed camelCase protocol v3 alongside the default v2 wire format.
- Support an optional CLI project root for stylesheet dependencies.

- Scope generated selectors and authored rules to a host selector while preserving keyframe offsets.
- Compose custom classes with `@apply`, including variant-prefixed recipes and
  [cross-file references](docs/APPLY.md#cross-file-composition-with-reference).
- Preview CSS for class lists and supported JavaScript helper calls.

### Fixed

- Preserve stacked variant ordering, scoped keyframes and arbitrary value boundaries.
- Respect helper shadowing and static framework bindings during class extraction.
- Keep the last valid CLI output across failed builds and recover from edited dependencies.
- Refresh incremental Bun dependencies, batch Vite diagnostics and serialize LSP publication.

- Treat a leading UTF-8 byte order mark as trivia while preserving stylesheet byte offsets.
- Resolve static Vue class bindings declared in `<script setup>` and include template utilities in Vite production builds.
- Apply variants to each selector in a list and report custom classes that cannot be recomposed.

- Evict semantic candidate cache entries when their last source reference is removed.
- Ignore generated, binary, and common dependency/build directories during CLI collection.
- Process watch events incrementally and remove deleted or renamed source files.
- Normalize Vite module IDs and remove deleted modules from compiler state.
- Publish N-API platform package metadata instead of relying on a private runtime package.

### Changed

- Limit nested CSS blocks and variant chains to 32 levels. Limit individual CLI inputs to
  64 MiB and protocol requests to 16 MiB.
- Validate theme namespaces, compatibility labels and protocol fields.

- Build and verify Rust artifacts with pinned Forge tooling in CI. Assemble native package
  tarballs before release validation.

- Adopted WindRust as the project name, with the `windrust` CLI and `@windrust/*` packages. See
  the [migration guide](docs/MIGRATION_WINDRUST.md) for the commands and imports to update.
- Keep custom-property resets inside scoped stylesheets without creating a global layer.

### Security

- Added a private vulnerability reporting policy and explicit MIT/Apache-2.0 licensing.
