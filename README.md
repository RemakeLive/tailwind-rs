# utilitycss

`utilitycss` is a utility CSS compiler written in Rust. It turns supported class names into
deterministic CSS through a native CLI and runtime adapters. The project is pre-1.0.

## Quickstart

From the checkout, compile the included HTML fixture.

```bash
cargo run -p utilitycss-cli -- build --pretty crates/utilitycss-cli/tests/fixtures/basic.html
```

The fixture contains `flex`, `gap-4`, `p-4`, a hover color, and a responsive grid variant.
The [CLI quickstart](./docs/GETTING_STARTED.md) covers setup, watch mode, and authored CSS.

## Integrations

The adapters support **Node.js** 20+. The Bun adapter uses **Bun** 1.4+.

- [JavaScript setup](./docs/JAVASCRIPT_SETUP.md) for building the native binding and workspace packages.
- [Vite integration](./docs/VITE.md) for generating CSS from Vue and other supported sources.
- [Bun example](./examples/bun/README.md) for the live Preact component gallery.
- [GitHub releases](https://github.com/RemakeLive/tailwind-rs/releases) for prebuilt tarballs.

## Documentation

The [documentation index](./docs/README.md) links the guides, compiler references, and project
processes. Use the [architecture guide](./docs/ARCHITECTURE.md) for crate boundaries, the
[compatibility policy](./docs/COMPATIBILITY.md) for supported behavior, and the
[roadmap](./docs/ROADMAP.md) for release milestones.

See [contributing](./docs/CONTRIBUTING.md) and the [test matrix](./docs/PRODUCTION_TEST_MATRIX.md)
before opening a change.
