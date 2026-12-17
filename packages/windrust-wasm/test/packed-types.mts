import type { RankedSuggestion, SourceDirective, WasmCompiler, WasmCompilerAdapter } from "@windrust/wasm";

export function getBuildDirectives(compiler: WasmCompiler): {
  plugins: readonly string[];
  sources: readonly SourceDirective[];
} {
  const { plugins, sources } = compiler.transformStylesheet("src/app.css", "");
  return { plugins, sources };
}

export function inspectCandidate(compiler: WasmCompilerAdapter): {
  grammarVersion: number;
  alternatives: readonly RankedSuggestion[];
  capabilitiesVersion: number;
} {
  compiler.updateSource("src/app.html", "flex", undefined, [
    { raw: "flex", start: 0, end: 4, extractionMode: "static" }
  ]);
  return {
    grammarVersion: compiler.explain("flex").grammar_version,
    alternatives: compiler.validate("flx").alternatives,
    capabilitiesVersion: compiler.capabilities().schema_version
  };
}
