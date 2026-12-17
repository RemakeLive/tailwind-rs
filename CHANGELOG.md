# Changelog

All notable changes to this pre-1.0 project are documented here. Minor
versions MAY contain breaking API or grammar changes until 1.0.

## [Unreleased]

### Added

- Scope generated selectors and authored rules to a host selector while preserving keyframe offsets.
- Compose custom classes with `@apply`, including variant-prefixed recipes and
  [cross-file references](docs/APPLY.md#cross-file-composition-with-reference).
- Preview CSS for class lists and supported JavaScript helper calls.

### Fixed

- Treat a leading UTF-8 byte order mark as trivia while preserving stylesheet byte offsets.
- Resolve static Vue class bindings declared in `<script setup>` and include template utilities in Vite production builds.
- Apply variants to each selector in a list and report custom classes that cannot be recomposed.

- Evict semantic candidate cache entries when their last source reference is removed.
- Ignore generated, binary, and common dependency/build directories during CLI collection.
- Process watch events incrementally and remove deleted or renamed source files.
- Normalize Vite module IDs and remove deleted modules from compiler state.
- Publish N-API platform package metadata instead of relying on a private runtime package.

### Changed

- Build and verify Rust artifacts with pinned Forge tooling in CI. Assemble native package
  tarballs before release validation.

- Adopted WindRust as the project name, with the `windrust` CLI and `@windrust/*` packages. See
  the [migration guide](docs/MIGRATION_WINDRUST.md) for the commands and imports to update.
- Bumped the transport protocol to version 2 for structured diagnostic severity and help fields.

### Security

- Added a private vulnerability reporting policy and explicit MIT/Apache-2.0 licensing.
