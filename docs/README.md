# WindRust documentation

[Open the documentation site](https://remakelive.github.io/windrust/) or [run it locally](./DOCUMENTATION.md).

## Start here

| I want to | Guide |
| --- | --- |
| Try classes in a browser | [Playground](https://remakelive.github.io/windrust/PLAYGROUND.html) and [generated reference](./REFERENCE.md) |
| Learn the syntax | [Utilities](./UTILITIES.md), [variants](./VARIANTS.md) and [recipes](./RECIPES.md) |
| Understand missing CSS | [Source extraction](./EXTRACTION.md) and [troubleshooting](./TROUBLESHOOTING.md) |
| Look up commands and flags | [CLI](./CLI.md) |
| Integrate a tool or editor | [JavaScript API](./JS_API.md) and [protocol and editor tools](./PROTOCOL.md) |
| Embed the compiler | [Rust](./RUST.md), [Node.js](./NODE.md) and [WebAssembly](./WASM.md) |
| Compile a source file or watch a directory | [CLI quickstart](./GETTING_STARTED.md) |
| Build the Node or Bun bindings locally | [JavaScript setup](./JAVASCRIPT_SETUP.md) |
| Generate Vue utility CSS in Vite | [Vite integration](./VITE.md) |
| Upgrade from v0.1.0 | [WindRust migration](./MIGRATION_WINDRUST.md) |
| Bundle HTML or run the gallery | [Bun](./BUN.md) and [Bun and Preact example](https://github.com/RemakeLive/windrust/blob/main/examples/bun/README.md) |
| Validate or release a change | [Test matrix](./PRODUCTION_TEST_MATRIX.md) and [release guide](./RELEASE.md) |

Start with a runnable guide, then use the reference sections to look up compiler behavior or
contribution requirements.

## Repository guidance

- [`README.md`](https://github.com/RemakeLive/windrust/blob/main/README.md) — project overview and quickstart.
- [`AGENTS.md`](https://github.com/RemakeLive/windrust/blob/main/AGENTS.md) — repository rules for contributors and coding agents.
- [`LLMS.md`](https://github.com/RemakeLive/windrust/blob/main/LLMS.md) — instructions and priorities for autonomous coding agents.
- [`MANIFEST.json`](https://github.com/RemakeLive/windrust/blob/main/MANIFEST.json) — machine-readable inventory of git-tracked repository files (see its `manifest_scope`; freshness is enforced by `scripts/repo-consistency.test.mjs`).

## Compiler reference

- [`VISION.md`](./VISION.md) — product vision, principles, goals, and v1 non-goals.
- [`SPECS.md`](./SPECS.md) — functional and non-functional requirements.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — layers and responsibilities.
- [`CLASS_DSL_SPEC.md`](./CLASS_DSL_SPEC.md) — candidate grammar and parsing rules.
- [`CLASS_DSL.ebnf`](https://github.com/RemakeLive/windrust/blob/main/docs/CLASS_DSL.ebnf) — normative versioned grammar productions.
- [`COMPILER_PIPELINE.md`](./COMPILER_PIPELINE.md) — scan-to-CSS pipeline.
- [`CONFIGURATION.md`](./CONFIGURATION.md) — configuration, merging, and validation.
- [`CAPABILITIES.md`](./CAPABILITIES.md) — generated manifests and LLM/IDE metadata.
- [`MIGRATION_VNEXT.md`](./MIGRATION_VNEXT.md) — vNext grammar and API migration notes.
- [`CRATE_LAYOUT.md`](./CRATE_LAYOUT.md) — Rust workspace boundaries.
- [`API_DESIGN.md`](./API_DESIGN.md) — core API and serialized type guidance.

## Integrations and verification

- [`ADAPTERS.md`](./ADAPTERS.md) — Node.js, Bun, Deno, Vite, and SWC adapter plans.
- [`APPLY.md`](./APPLY.md) — `@apply` composition.
- [`COMPATIBILITY.md`](./COMPATIBILITY.md) — compatibility and conformance policy.
- [`OBSERVABILITY.md`](./OBSERVABILITY.md) — optional statistics, tracing, and privacy rules.
- [`PERFORMANCE.md`](./PERFORMANCE.md) — performance targets and benchmark guidance.
- [`TESTING.md`](./TESTING.md) — unit, integration, snapshot, fuzz, and conformance strategy.
- [`PRODUCTION_CONTRACT.md`](./PRODUCTION_CONTRACT.md) — compiler and adapter release requirements.
- [`PRODUCTION_TEST_MATRIX.md`](./PRODUCTION_TEST_MATRIX.md) — executable local and CI test gates.
- [`SECURITY.md`](./SECURITY.md) — threat model and safe handling of untrusted input.
- [`CODE_STYLE.md`](./CODE_STYLE.md) — Rust, TypeScript, and JavaScript conventions.

## Project maintenance

- [`ROADMAP.md`](./ROADMAP.md) — phases, exit criteria, and release milestones.
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — change, review, and RFC/ADR expectations.
- [`DECISIONS.md`](./DECISIONS.md) — accepted architectural decisions.
- [`RELEASE.md`](./RELEASE.md) — versioning, protocols, and release checklist.
- [`GLOSSARY.md`](./GLOSSARY.md) — canonical terminology.

## Roadmap phases

- [`roadmap/PHASE_0_FOUNDATION.md`](./roadmap/PHASE_0_FOUNDATION.md)
- [`roadmap/PHASE_1_SCANNER_PARSER.md`](./roadmap/PHASE_1_SCANNER_PARSER.md)
- [`roadmap/PHASE_2_UTILITY_COMPILER.md`](./roadmap/PHASE_2_UTILITY_COMPILER.md)
- [`roadmap/PHASE_3_VARIANTS_INCREMENTAL.md`](./roadmap/PHASE_3_VARIANTS_INCREMENTAL.md)
- [`roadmap/PHASE_4_BINDINGS_CLI.md`](./roadmap/PHASE_4_BINDINGS_CLI.md)
- [`roadmap/PHASE_5_ADAPTERS.md`](./roadmap/PHASE_5_ADAPTERS.md)
- [`roadmap/PHASE_6_ECOSYSTEM.md`](./roadmap/PHASE_6_ECOSYSTEM.md)

## Reusable templates

- [`templates/ADR_TEMPLATE.md`](./templates/ADR_TEMPLATE.md)
- [`templates/RFC_TEMPLATE.md`](./templates/RFC_TEMPLATE.md)
- [`templates/PR_CHECKLIST.md`](./templates/PR_CHECKLIST.md)
