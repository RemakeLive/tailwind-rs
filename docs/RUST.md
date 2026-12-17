# Embed WindRust in Rust

Use `windrust-compiler` when your application already owns the source text and
decides when to rebuild. Keep one `Compiler` per independent project or widget.
For directory discovery and file watching, see the [CLI](./CLI.md).

## Compile in memory

With Rust 1.88 or later, create a binary crate **beside** your WindRust checkout.

```bash
git clone https://github.com/RemakeLive/windrust.git
cargo new --bin css-demo
cd css-demo
```

Add these entries under the existing `[dependencies]` section in `Cargo.toml`.
The paths keep all WindRust crates on the same revision.

```toml
windrust-compiler = { path = "../windrust/crates/windrust-compiler" }
windrust-diagnostics = { path = "../windrust/crates/windrust-diagnostics" }
windrust-span = { path = "../windrust/crates/windrust-span" }
```

Replace `src/main.rs` with the following program.

```rust
use windrust_compiler::{Compiler, CompilerConfig, SourceInput};
use windrust_diagnostics::Severity;
use windrust_span::SourceId;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let config = CompilerConfig::new().with_scope(".widget");
    let mut compiler = Compiler::new(config);
    let panel = SourceId::new("panel");

    compiler.update_source(SourceInput::new(panel.clone(), "flex p-4"))?;
    let first = compiler.build();
    assert!(first.css().contains(".widget .p-4"));

    compiler.update_source(SourceInput::new(panel.clone(), "flex p-8"))?;
    let output = compiler.build();
    assert!(!output.css().contains(".p-4"));
    assert_eq!(output.stats().cache_hits(), 1);

    let mut failed = false;
    for diagnostic in output.diagnostics().iter() {
        let id = diagnostic.source().map_or("project", SourceId::as_str);
        eprintln!("{id} [{}] {}", diagnostic.code(), diagnostic.message());
        failed |= diagnostic.severity() == Severity::Error;
    }
    if failed {
        return Err("CSS compilation failed".into());
    }
    println!("{}", output.css());

    compiler.remove_source(&panel);
    assert!(compiler.build().css().is_empty());
    Ok(())
}
```

Run `cargo run`. The second build reuses `flex`, drops `p-4` and generates `p-8`.
The printed CSS targets descendants of `.widget`. Put the class `widget` on a
wrapper around the elements that carry the utilities.

## Keep updates incremental

| Host event | Compiler operation |
| --- | --- |
| Open or edit a file | Call `update_source` with the same nonempty `SourceId` and the complete new text. Identical content skips rescanning. |
| Delete a file | Call `remove_source(&id)`. Shared utilities stay active until their last reference disappears. |
| Rename a file | Keep the ID and refresh `SourceInput::with_path` metadata, or remove the old ID before registering a new path-based ID. |
| Change a theme or scope | Call `replace_config`. The compiler keeps sources and clears cached semantic results. |
| Close a project | Drop the compiler or call `reset()` to clear sources and caches while keeping configuration. |

Batch related edits before calling `build()`. Each result contains **all active CSS**.
Replace the previous stylesheet on success. Use `stats().sources_scanned()` to count
source updates since the previous build and `stats().unique_candidates()` to count
currently active candidate strings.

## Handle diagnostics

An update can return `CompilerError` for an empty ID, an input beyond the 32-bit
byte range, or an invalid extractor span. A successful update can still produce
diagnostics during `build()`. Inspect `diagnostics()` before publishing CSS, since
valid rules can coexist with errors.

Use `code()` for program logic and `message()` and optional `help()` for display.
A source and span are optional. When present, `span.start()..span.end()` is a
half-open range of UTF-8 **bytes** in that source. Convert to your editor's position
encoding before highlighting it.

## Choose an extraction strategy

- `update_source` uses the generic text scanner. A path is metadata. Adding a
  `.tsx` path alone does not select a JavaScript parser.
- For syntax-aware extraction, use `windrust-swc` or `windrust-extractor` and
  call `update_source_with_candidates` with the full source and its complete list
  of `CandidateInput` values. Each candidate MUST match its original byte slice.
  Inspect `candidate_origins(&id)` for spans and extraction modes.
- To preview a class list without modifying project state, call
  `compiler.preview_class_list("flex p-4")?`. For a single candidate report, use
  `compiler.explain(windrust_compiler::ExplainRequest::new("p-4"))`. Use the
  preview to see the final scoped selectors.

For example, an extractor that found `flex` in a quoted string can pass this
update just before the final `Ok(())` in `main`.

```rust
use windrust_compiler::CandidateInput;
use windrust_span::Span;

let source = SourceInput::new(SourceId::new("label"), "\"flex\"");
let span = Span::new(1, 5).ok_or("invalid offsets")?;
compiler.update_source_with_candidates(source, [CandidateInput::new("flex", span)])?;
assert!(compiler.build().css().contains(".widget .flex"));
```

## Configure and scope output

To load the same [configuration](./CONFIGURATION.md) as the CLI, add
`windrust-config` from `../windrust/crates/windrust-config` as a path dependency.
Replace the example's `let config` line with this block and run from the directory
containing `windrust.json`.

```rust
let file = windrust_config::load("windrust.json")?;
let config = CompilerConfig::new()
    .with_theme(file.theme().clone())
    .with_utility_registry(file.utilities().clone())
    .with_variant_registry(file.variants().clone())
    .with_preset_name(file.preset().name())
    .with_browser_target(file.browser_target())
    .with_serialization_mode(file.serialization_mode())
    .with_scope(".widget");
```

`with_scope` prefixes ordinary selectors and maps document selectors such as
`:root`, `html` and `body` onto the scope. Keyframe names remain global. For an
unlayered host that disallows global cascade layers, `with_layerless_scope` emits
scoped resets before utilities. Use this only with unlayered stylesheets, because
unlayered declarations take precedence over layered declarations.

## Transform authored CSS

For [`@apply`](./APPLY.md), use the separate `windrust-stylesheet` crate.
Call `extract_build_directives` to discover paths. Your host resolves sources,
plugins and references. Supply resolved reference contents with
`StylesheetInput::with_references`, then call `transform_stylesheet(&mut compiler, input)`.
Check the returned stylesheet diagnostics alongside the utility build diagnostics.
The [CLI implementation](https://github.com/RemakeLive/windrust/blob/main/crates/windrust-cli/src/main.rs)
shows how to combine both outputs and preserve reset layer order.
