# CLI quickstart

Clone the repository and install stable Rust. The workspace uses edition 2021 and supports Rust 1.88 or later.

```bash
git clone https://github.com/RemakeLive/tailwind-rs.git
cd tailwind-rs
```

## Compile the example

From the repository root, build CSS from the included HTML fixture.

```bash
cargo run -p utilitycss-cli -- build --pretty crates/utilitycss-cli/tests/fixtures/basic.html
```

The fixture contains this element.

```html
<main class="flex gap-4 p-4 hover:bg-red-500 md:grid"></main>
```

## Build, watch, and inspect

```bash
# Write CSS to a file
cargo run -p utilitycss-cli -- build --pretty -o dist/utilitycss.css path/to/src

# Watch inputs and rebuild
cargo run -p utilitycss-cli -- watch --pretty -o dist/utilitycss.css path/to/src

# Transform authored CSS that uses @apply
cargo run -p utilitycss-cli -- build --pretty --stylesheet src/app.css path/to/src

# Optional JSON or CSS-first config
cargo run -p utilitycss-cli -- build --config path/to/config.json path/to/src

# Inspect one candidate
cargo run -p utilitycss-cli -- explain flex
cargo run -p utilitycss-cli -- validate hover:bg-red-500
```

Install a local binary with `cargo install --path crates/utilitycss-cli`. The binary name is
`utilitycss-cli`.

See the [configuration reference](./CONFIGURATION.md) for theme and token settings, and the
[apply guide](./APPLY.md) for CSS recipes. For JavaScript hosts, start with [JavaScript setup](./JAVASCRIPT_SETUP.md).
