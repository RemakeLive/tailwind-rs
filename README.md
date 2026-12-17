# WindRust

WindRust is a utility CSS compiler written in Rust. It turns supported class names into
deterministic CSS through a native CLI and runtime adapters. The project is pre-1.0.

[Documentation](https://remakelive.github.io/windrust/) · [Playground](https://remakelive.github.io/windrust/PLAYGROUND.html) · [Compiler reference](https://remakelive.github.io/windrust/REFERENCE.html)

## Quickstart

From the checkout, compile the included HTML fixture.

```bash
cargo run -p windrust-cli -- build --pretty crates/windrust-cli/tests/fixtures/basic.html
```

The fixture contains `flex`, `gap-4`, `p-4`, a hover color, and a responsive grid variant.
The [CLI quickstart](./docs/GETTING_STARTED.md) covers setup, watch mode, and authored CSS.

## Integrations

The adapters support **Node.js** 20+. The Bun adapter uses **Bun** 1.4+.

- [JavaScript setup](./docs/JAVASCRIPT_SETUP.md) for building the native binding and workspace packages.
- [Vite integration](./docs/VITE.md) for generating CSS from Vue and other supported sources.
- [Bun example](./examples/bun/README.md) for the live Preact component gallery.
- [GitHub releases](https://github.com/RemakeLive/windrust/releases) for prebuilt tarballs.

## Documentation

To contribute guides or preview the site locally, see [the VizePress workflow](./docs/DOCUMENTATION.md).

Upgrading from v0.1.0? See the [WindRust migration guide](./docs/MIGRATION_WINDRUST.md).

- [Documentation index](./docs/README.md) for user guides, technical reference, and release work.
- [Architecture](./docs/ARCHITECTURE.md) and [compatibility](./docs/COMPATIBILITY.md) for compiler behavior.
- [Contributing](./docs/CONTRIBUTING.md) and the [test matrix](./docs/PRODUCTION_TEST_MATRIX.md) for changes.
- [Performance methodology](./docs/PERFORMANCE.md) for Rust benchmarks and CI reports.
- [Roadmap](./docs/ROADMAP.md) for release milestones.
