// Page ids match tracked Markdown paths, including case on Linux hosts.
const groups = [
  ['Start here', [
    ['GETTING_STARTED', 'Quickstart'], ['PLAYGROUND', 'Playground'], ['CLI', 'Command line'],
    ['TROUBLESHOOTING', 'Troubleshooting'], ['MIGRATION_WINDRUST', 'Upgrade from 0.1.0'], ['README', 'All guides']
  ]],
  ['Write styles', [
    ['UTILITIES', 'Utilities'], ['VARIANTS', 'Variants'], ['EXTRACTION', 'Source extraction'],
    ['CONFIGURATION', 'Configuration'], ['APPLY', 'Compose with @apply'], ['RECIPES', 'Recipes']
  ]],
  ['Integrations', [
    ['JAVASCRIPT_SETUP', 'JavaScript setup'], ['VITE', 'Vite and Vue'], ['NODE', 'Node.js'],
    ['BUN', 'Bun'], ['WASM', 'WebAssembly'], ['RUST', 'Rust']
  ]],
  ['Reference', [
    ['REFERENCE', 'Compiler reference'], ['JS_API', 'JavaScript API'], ['PROTOCOL', 'Protocol and editor tools'], ['CAPABILITIES', 'Capability manifests'],
    ['CLASS_DSL_SPEC', 'Class grammar'], ['COMPATIBILITY', 'Compatibility'],
    ['MIGRATION_VNEXT', 'Grammar changes'], ['GLOSSARY', 'Glossary']
  ]],
  ['Compiler design', [
    ['ARCHITECTURE', 'Architecture'], ['COMPILER_PIPELINE', 'Compiler pipeline'],
    ['CRATE_LAYOUT', 'Crate layout'], ['API_DESIGN', 'API design'], ['ADAPTERS', 'Adapter contracts'],
    ['DECISIONS', 'Decisions'], ['OBSERVABILITY', 'Observability'], ['SECURITY', 'Security']
  ]],
  ['Contribute', [
    ['CONTRIBUTING', 'Contributor guide'], ['DOCUMENTATION', 'Documentation site'],
    ['CODE_STYLE', 'Code style'], ['TESTING', 'Testing'], ['PERFORMANCE', 'Performance'],
    ['PRODUCTION_CONTRACT', 'Production contract'], ['PRODUCTION_TEST_MATRIX', 'Test matrix'],
    ['RELEASE', 'Release process'], ['templates/PR_CHECKLIST', 'PR checklist'],
    ['templates/RFC_TEMPLATE', 'RFC template'], ['templates/ADR_TEMPLATE', 'Decision template']
  ]],
  ['Project plans', [
    ['VISION', 'Vision'], ['SPECS', 'Requirements'], ['ROADMAP', 'Roadmap'],
    ['roadmap/PHASE_0_FOUNDATION', '0. Foundation'], ['roadmap/PHASE_1_SCANNER_PARSER', '1. Scanner and parser'],
    ['roadmap/PHASE_2_UTILITY_COMPILER', '2. Utilities'], ['roadmap/PHASE_3_VARIANTS_INCREMENTAL', '3. Incremental builds'],
    ['roadmap/PHASE_4_BINDINGS_CLI', '4. Bindings and CLI'], ['roadmap/PHASE_5_ADAPTERS', '5. Adapters'],
    ['roadmap/PHASE_6_ECOSYSTEM', '6. Ecosystem']
  ]]
]

export const sidebar = groups.map(([text, pages], index) => ({
  text, collapsed: index > 2, items: pages.map(([id, text]) => ({ text, link: '/' + id }))
}))
