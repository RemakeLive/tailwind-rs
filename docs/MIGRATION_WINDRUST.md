# Migrate from v0.1.0 to WindRust

Use this guide when moving from the [v0.1.0 release](https://github.com/RemakeLive/windrust/releases/tag/v0.1.0)
to WindRust v0.2.0. The v0.1.0 tag and its tarballs keep their original names,
including the `@utilitycss/*` package scope. Use that release's instructions when installing its
tarballs.

## Update repository and package references

| Surface | v0.1.0 | WindRust |
| --- | --- | --- |
| Git repository | `RemakeLive/tailwind-rs` | `RemakeLive/windrust` |
| Cargo dependencies | `utilitycss-*` | `windrust-*` |
| Rust imports | `utilitycss_*` | `windrust_*` |
| Installed CLI | `utilitycss-cli` | `windrust` |
| Language server | `utilitycss-lsp` | `windrust-lsp` |
| Language server workspace configuration | `utilitycss.json` | `windrust.json` |
| Native preset in JSON configuration | `utilitycss` | `windrust` |
| JavaScript package scope | `@utilitycss/*` | `@windrust/*` |
| Vite virtual stylesheet | `virtual:utilitycss.css` | `virtual:windrust.css` |
| Bun virtual stylesheet | `utilitycss` | `windrust` |

To update an existing clone's remote, run:

```bash
git remote set-url origin https://github.com/RemakeLive/windrust.git
git fetch origin
```

Pin Git dependencies to the release with `tag = "v0.2.0"`. Cargo consumers that
use local dependency aliases can keep those aliases while updating the target package names.

## Rebuild your integration

Use the [CLI quickstart](./GETTING_STARTED.md) to install or run the renamed CLI. For JavaScript
consumers building from source, follow [JavaScript setup](./JAVASCRIPT_SETUP.md) to compile the
native binding and TypeScript packages together. The [Vite guide](./VITE.md) and
[Bun adapter reference](./ADAPTERS.md#bun) show the current import and stylesheet paths.

## Compatibility during migration

- With default plugin configuration, Vite still resolves `virtual:utilitycss.css` and Bun still
  resolves `utilitycss`. Use the WindRust specifiers for new imports.
- The language server checks for `windrust.json` first and falls back to `utilitycss.json`.
- The native preset accepts `utilitycss` as an alias. Compiler metadata reports its canonical
  name, `windrust`.
- The default `utilitycss-reset` layer remains available. Hosts that forbid global layers
  can use `CompilerConfig::with_layerless_scope` with unlayered stylesheets.
  The capability schema identifier stays the same.

## Rust and protocol changes in v0.2.0

- Match `ValueAst::Fraction` with `..` or include the new `raw` field. Handle
  `ParseErrorKind::TooManyVariants` when matching parser errors exhaustively.
- When constructing `Initialize` in Rust, pass an optional `pretty` and a
  `config_source`. Set both to `None` to use the defaults. JSON clients can omit them.
- The default protocol response is v2. Request `protocolVersion: 3` for typed camelCase
  responses. Remove unknown request fields and use `custom:<name>` for custom profiles.
- Keep variant chains and CSS block nesting within 32 levels. The CLI limits individual
  source files and stylesheets to 64 MiB. Protocol requests are limited to 16 MiB.
  A single source update accepts up to 100,000 explicitly supplied candidates.
