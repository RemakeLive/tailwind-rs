# Migrate from v0.1.0 to WindRust

Use this guide when moving from the [v0.1.0 release](https://github.com/RemakeLive/windrust/releases/tag/v0.1.0)
to the current WindRust checkout. The v0.1.0 tag and its tarballs keep their original names,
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

Update Git dependencies to use the commit containing the package rename. Cargo consumers that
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
- Candidate grammar and transport protocol versions stay the same. The existing
  `utilitycss-reset` CSS layer name and capability schema identifier remain stable for consumers
  that reference generated CSS or parse capability data.
