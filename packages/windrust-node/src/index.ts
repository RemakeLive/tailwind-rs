import { createRequire } from "node:module";

/** A diagnostic returned by the Rust compiler. */
export interface Diagnostic {
  readonly severity?: "error" | "warning" | "note" | "help";
  readonly code: string;
  readonly message: string;
  readonly source?: string;
  readonly start?: number;
  readonly end?: number;
  readonly help?: string;
  readonly explanation?: string;
  readonly suggestions?: readonly string[];
}

/** Formats compiler diagnostics for build tool adapters. */
export function formatDiagnostic(diagnostic: Diagnostic, location?: string): string {
  const source = diagnostic.source ?? "<windrust>";
  const span = diagnostic.start === undefined
    ? ""
    : `:${diagnostic.start}-${diagnostic.end ?? diagnostic.start}`;
  const severity = diagnostic.severity ?? "error";
  const help = diagnostic.help ? `\n  help: ${diagnostic.help}` : "";
  const explanation = diagnostic.explanation ? `\n  explanation: ${diagnostic.explanation}` : "";
  const suggestions = diagnostic.suggestions?.length
    ? `\n  suggestions: ${diagnostic.suggestions.join(", ")}`
    : "";
  return `${location ?? source + span}: ${diagnostic.message} [${diagnostic.code}] (${severity})${help}${explanation}${suggestions}`;
}

/** Work counters returned by a compiler build. */
export interface CompileStats {
  readonly sourcesScanned: number;
  readonly bytesScanned: number;
  readonly candidatesFound: number;
  readonly uniqueCandidates: number;
  readonly candidatesParsed: number;
  readonly cacheHits: number;
  readonly rulesGenerated: number;
  readonly rulesRemoved: number;
}

/** A normalized result from one compiler build. */
export interface BuildResult {
  readonly css: string;
  readonly diagnostics: readonly Diagnostic[];
  readonly stats: CompileStats;
}

/** Result of transforming authored CSS through the native stylesheet layer. */
export interface StylesheetResult {
  readonly css: string;
  readonly diagnostics: readonly Diagnostic[];
  /** Declarative plugin configuration paths declared by the stylesheet. */
  readonly plugins: readonly string[];
  /** Explicit source-discovery directives declared by the stylesheet. */
  readonly sources: readonly SourceDirective[];
}

/** A source-discovery directive parsed by the native stylesheet layer. */
export interface SourceDirective {
  readonly kind: "path" | "inline";
  readonly value: string;
}

/**
 * JSON-compatible payloads from the compiler bindings. The documented keys here
 * match the existing compiler schema, including its snake_case fields.
 */
export type IntrospectionResult = Readonly<Record<string, unknown>>;

export type ResolutionStatus =
  | "Valid" | "InvalidSyntax" | "Unresolved"
  | "UnsupportedBrowser" | "Deprecated" | "CompatibilityOnly";

export interface RankedSuggestion {
  readonly candidate: string;
  readonly score: number;
  readonly reason: string;
}

export interface IntrospectionDiagnostic {
  readonly severity: NonNullable<Diagnostic["severity"]>;
  readonly code: string;
  readonly message: string;
  readonly span: { readonly start: number; readonly end: number } | null;
  readonly help: string | null;
  readonly explanation: string | null;
  readonly suggestions: readonly RankedSuggestion[];
}

export type ExplanationResult = IntrospectionResult & {
  readonly candidate: string;
  readonly grammar_version: number;
  readonly parsed: Readonly<Record<string, unknown>> | null;
  readonly normalized: string;
  readonly status: ResolutionStatus;
  readonly css: string | null;
  readonly diagnostics: readonly IntrospectionDiagnostic[];
  readonly alternatives: readonly RankedSuggestion[];
  readonly provenance: readonly { readonly kind: string; readonly key: string; readonly detail: string | null }[];
  readonly compatibility: string;
  readonly browser_target: string;
};

export type ValidationResult = IntrospectionResult & {
  readonly candidate: string;
  readonly valid: boolean;
  readonly status: ResolutionStatus;
  readonly diagnostics: readonly IntrospectionDiagnostic[];
  readonly alternatives: readonly RankedSuggestion[];
};

export type CapabilityResult = IntrospectionResult & {
  readonly schema_version: number;
  readonly grammar_version: number;
  readonly grammar: string;
  readonly compiler_version: string;
  readonly active_preset: string;
  readonly utilities: readonly { readonly id: string; readonly names: readonly string[] }[];
  readonly variants: readonly { readonly id: string; readonly names: readonly string[] }[];
  readonly theme: readonly { readonly namespace: string; readonly key: string; readonly value: string }[];
  readonly diagnostics: readonly { readonly code: string; readonly severity: string; readonly explanation: string }[];
  readonly compatibility_profiles: readonly string[];
  readonly extraction_modes: readonly string[];
  readonly browser_target: string;
};

/** The native compiler surface consumed by this adapter. */
export interface NativeCompiler {
  updateSource(id: string, content: string, path?: string, candidates?: readonly CandidateInput[]): void;
  extractCandidates?(content: string, path?: string): readonly CandidateInput[];
  removeSource(id: string): boolean;
  build(): unknown;
  explain?(candidate: string): unknown;
  validate?(candidate: string): unknown;
  capabilities?(): unknown;
  mergeClasses?(classes: string): string;
  transformStylesheet?(id: string, content: string, path?: string): unknown;
}

/** A statically extracted candidate accepted by the native update API. */
export interface CandidateInput {
  readonly raw: string;
  readonly start: number;
  readonly end: number;
  /** Extraction mode that produced this candidate. */
  readonly extractionMode?: "text" | "static" | "ast" | "hybrid";
}

/** Browser capability targets supported by the compiler adapter. */
export const BROWSER_TARGETS = ["modern", "evergreen", "safari-15", "legacy"] as const;

/** Selects which browser compatibility diagnostics the compiler reports. */
export type BrowserTarget = typeof BROWSER_TARGETS[number] | "safari15";

/** A native compiler constructor, injectable for tests and alternate loaders. */
export type NativeCompilerFactory = new (
  pretty?: boolean,
  configSource?: string,
  browserTarget?: BrowserTarget
) => NativeCompiler;

/** Options for creating a Node adapter. */
export interface CompilerOptions {
  readonly pretty?: boolean;
  /** Declarative JSON or CSS-first configuration source. */
  readonly config?: string;
  /** Browser support target used for structured compatibility diagnostics. */
  readonly browserTarget?: BrowserTarget;
  readonly native?: NativeCompilerFactory;
}

/** A thin lifecycle adapter over the native Rust compiler. */
export class Compiler {
  private native: NativeCompiler | undefined;
  private disposed = false;

  /** Creates an adapter around one native compiler instance. */
  public constructor(native: NativeCompiler) {
    this.native = native;
  }

  /** Inserts or replaces source content. */
  public updateSource(
    id: string,
    content: string,
    path?: string,
    candidates?: readonly CandidateInput[]
  ): void {
    const native = this.activeNative();
    if (candidates !== undefined) {
      validateCandidateInputs(candidates);
    }
    const extracted = candidates ?? native.extractCandidates?.(content, path);
    native.updateSource(id, content, path, extracted);
  }

  /** Removes source content and returns whether the source existed. */
  public removeSource(id: string): boolean {
    return this.activeNative().removeSource(id);
  }

  /** Extracts candidates through the native host-language extractor. */
  public extractCandidates(content: string, path?: string): readonly CandidateInput[] {
    const native = this.activeNative();
    if (!native.extractCandidates) {
      throw new Error("native compiler does not expose candidate extraction");
    }
    return native.extractCandidates(content, path).map(candidate => ({
      raw: candidate.raw,
      start: candidate.start,
      end: candidate.end,
      extractionMode: candidate.extractionMode
    }));
  }

  /** Builds CSS and normalizes the native result shape. */
  public build(): BuildResult {
    return normalizeBuildResult(this.activeNative().build());
  }

  /** Explains one candidate through the native registry-backed introspection API. */
  public explain(candidate: string): ExplanationResult {
    const native = this.activeNative();
    if (!native.explain) {
      throw new Error("native compiler does not expose candidate explanation");
    }
    return parseIntrospection(native.explain(candidate), isExplanation);
  }

  /** Validates one candidate through the native registry-backed introspection API. */
  public validate(candidate: string): ValidationResult {
    const native = this.activeNative();
    if (!native.validate) {
      throw new Error("native compiler does not expose candidate validation");
    }
    return parseIntrospection(native.validate(candidate), isValidation);
  }

  /** Returns the active machine-readable capability manifest. */
  public capabilities(): CapabilityResult {
    const native = this.activeNative();
    if (!native.capabilities) {
      throw new Error("native compiler does not expose capability metadata");
    }
    return parseIntrospection(native.capabilities(), isCapabilities);
  }

  /** Merges conflicting classes through the native semantic registry. */
  public mergeClasses(classes: string): string {
    const native = this.activeNative();
    if (!native.mergeClasses) {
      throw new Error("native compiler does not expose class merging");
    }
    return native.mergeClasses(classes);
  }

  /** Transforms authored CSS and normalizes native stylesheet diagnostics. */
  public transformStylesheet(id: string, content: string, path?: string): StylesheetResult {
    const native = this.activeNative();
    if (!native.transformStylesheet) {
      throw new Error("native compiler does not expose stylesheet transformation");
    }
    return normalizeStylesheetResult(native.transformStylesheet(id, content, path));
  }

  /**
   * Releases this adapter's native compiler handle. The native reference is
   * dropped so the runtime can reclaim it; every later call throws.
   */
  public dispose(): void {
    this.native = undefined;
    this.disposed = true;
  }

  private activeNative(): NativeCompiler {
    const native = this.disposed ? undefined : this.native;
    if (!native) {
      throw new Error("windrust compiler has been disposed");
    }
    return native;
  }
}

/** Creates a Node adapter using the installed native binding or an injected factory. */
export function createCompiler(options: CompilerOptions = {}): Compiler {
  if (options.browserTarget !== undefined && options.browserTarget !== "safari15"
    && !BROWSER_TARGETS.includes(options.browserTarget)) {
    throw new TypeError(`unknown browser target \`${options.browserTarget}\``);
  }
  const factory = options.native ?? loadNativeFactory();
  return new Compiler(new factory(options.pretty, options.config, options.browserTarget));
}

const CANDIDATE_KEYS = new Set(["raw", "start", "end", "extractionMode"]);
const EXTRACTION_MODES = new Set(["text", "static", "ast", "hybrid"]);

function validateCandidateInputs(candidates: readonly CandidateInput[]): void {
  if (!Array.isArray(candidates)) {
    throw new TypeError("candidate inputs must be an array");
  }
  if (candidates.length > 100_000) {
    throw new RangeError("source update exceeds 100000 candidates");
  }
  for (const candidate of candidates) {
    if (!isRecord(candidate) || typeof candidate.raw !== "string"
      || !Number.isInteger(candidate.start) || !Number.isInteger(candidate.end)
      || (candidate.extractionMode !== undefined
        && (typeof candidate.extractionMode !== "string" || !EXTRACTION_MODES.has(candidate.extractionMode)))) {
      throw new TypeError("invalid candidate input");
    }
    const unexpectedKey = Object.keys(candidate).find(key => !CANDIDATE_KEYS.has(key));
    if (unexpectedKey !== undefined) {
      throw new TypeError(`unknown candidate input field \`${unexpectedKey}\``);
    }
  }
}

function loadNativeFactory(): NativeCompilerFactory {
  const require = createRequire(import.meta.url);
  const moduleValue: unknown = require("@windrust/napi");
  if (!isRecord(moduleValue) || typeof moduleValue.Compiler !== "function") {
    throw new Error("@windrust/napi does not export a Compiler constructor");
  }
  return moduleValue.Compiler as NativeCompilerFactory;
}

function normalizeBuildResult(value: unknown): BuildResult {
  if (!isRecord(value) || typeof value.css !== "string" || !Array.isArray(value.diagnostics)) {
    throw new Error("native compiler returned an invalid build result");
  }
  const stats = normalizeStats(value.stats);
  const diagnostics = value.diagnostics.map(normalizeDiagnostic);
  return { css: value.css, diagnostics, stats };
}

function normalizeStylesheetResult(value: unknown): StylesheetResult {
  if (!isRecord(value) || typeof value.css !== "string" || !Array.isArray(value.diagnostics)) {
    throw new Error("native compiler returned an invalid stylesheet result");
  }
  return {
    css: value.css,
    diagnostics: value.diagnostics.map(normalizeDiagnostic),
    plugins: normalizeStringArray(value.plugins),
    sources: normalizeSourceDirectives(value.sources)
  };
}

function normalizeStringArray(value: unknown): readonly string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some(item => typeof item !== "string")) {
    throw new Error("native compiler returned invalid stylesheet build directives");
  }
  return value;
}

function normalizeSourceDirectives(value: unknown): readonly SourceDirective[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some(item => {
    return !isRecord(item)
      || (item.kind !== "path" && item.kind !== "inline")
      || typeof item.value !== "string";
  })) {
    throw new Error("native compiler returned invalid stylesheet source directives");
  }
  return value as SourceDirective[];
}

function normalizeDiagnostic(value: unknown): Diagnostic {
  if (!isRecord(value) || typeof value.code !== "string" || typeof value.message !== "string") {
    throw new Error("native compiler returned an invalid diagnostic");
  }
  const diagnostic: {
    severity?: Diagnostic["severity"];
    code: string;
    message: string;
    source?: string;
    start?: number;
    end?: number;
    help?: string;
    explanation?: string;
    suggestions?: string[];
  } = {
    severity: optionalSeverity(value.severity),
    code: value.code,
    message: value.message,
    source: optionalString(value.source),
    start: optionalNumber(value.start),
    end: optionalNumber(value.end),
    help: optionalString(value.help)
  };
  const explanation = optionalString(value.explanation);
  if (explanation !== undefined) {
    diagnostic.explanation = explanation;
  }
  if (value.suggestions !== undefined && value.suggestions !== null) {
    if (!Array.isArray(value.suggestions) || !value.suggestions.every(item => typeof item === "string")) {
      throw new Error("native compiler returned invalid diagnostic suggestions");
    }
    diagnostic.suggestions = value.suggestions as string[];
  }
  return diagnostic;
}

function normalizeStats(value: unknown): CompileStats {
  if (!isRecord(value)) {
    throw new Error("native compiler returned invalid build stats");
  }
  return {
    sourcesScanned: requiredNumber(value.sourcesScanned),
    bytesScanned: requiredNumber(value.bytesScanned),
    candidatesFound: requiredNumber(value.candidatesFound),
    uniqueCandidates: requiredNumber(value.uniqueCandidates),
    candidatesParsed: requiredNumber(value.candidatesParsed),
    cacheHits: requiredNumber(value.cacheHits),
    rulesGenerated: requiredNumber(value.rulesGenerated),
    rulesRemoved: requiredNumber(value.rulesRemoved)
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function requiredNumber(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("native compiler returned a non-numeric stat");
  }
  return value;
}

function optionalNumber(value: unknown): number | undefined {
  return value === undefined || value === null ? undefined : requiredNumber(value);
}

function optionalString(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new Error("native compiler returned a non-string diagnostic field");
  }
  return value;
}

function optionalSeverity(value: unknown): Diagnostic["severity"] {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (value === "error" || value === "warning" || value === "note" || value === "help") {
    return value;
  }
  throw new Error("native compiler returned an invalid diagnostic severity");
}

function parseIntrospection<T>(value: unknown, validShape: (value: unknown) => value is T): T {
  let result: unknown = value;
  if (typeof value === "string") {
    try {
      result = JSON.parse(value);
    } catch (error) {
      throw new SyntaxError("native compiler returned invalid introspection JSON", { cause: error });
    }
  }
  if (!validShape(result)) {
    throw new TypeError("native compiler returned an invalid introspection result");
  }
  return result;
}

function arrayOf(value: unknown, validItem: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.every(validItem);
}

function text(value: unknown): value is string {
  return typeof value === "string";
}

function number(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function nullableText(value: unknown): boolean {
  return value === null || text(value);
}

function rankedSuggestion(value: unknown): boolean {
  return isRecord(value) && text(value.candidate) && number(value.score) && text(value.reason);
}

function introspectionDiagnostic(value: unknown): boolean {
  return isRecord(value)
    && ["error", "warning", "note", "help"].some(severity => value.severity === severity)
    && text(value.code) && text(value.message) && nullableText(value.help) && nullableText(value.explanation)
    && (value.span === null || (isRecord(value.span) && number(value.span.start) && number(value.span.end)))
    && arrayOf(value.suggestions, rankedSuggestion);
}

function candidateResult(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && text(value.candidate)
    && ["Valid", "InvalidSyntax", "Unresolved", "UnsupportedBrowser", "Deprecated", "CompatibilityOnly"]
      .some(status => value.status === status)
    && arrayOf(value.diagnostics, introspectionDiagnostic) && arrayOf(value.alternatives, rankedSuggestion);
}

function isExplanation(value: unknown): value is ExplanationResult {
  return candidateResult(value) && number(value.grammar_version)
    && (value.parsed === null || isRecord(value.parsed)) && text(value.normalized)
    && nullableText(value.css) && text(value.compatibility) && text(value.browser_target)
    && arrayOf(value.provenance, entry => isRecord(entry)
      && text(entry.kind) && text(entry.key) && nullableText(entry.detail));
}

function isValidation(value: unknown): value is ValidationResult {
  return candidateResult(value) && typeof value.valid === "boolean";
}

function isCapabilities(value: unknown): value is CapabilityResult {
  const hasNames = (item: unknown): boolean => isRecord(item) && text(item.id) && arrayOf(item.names, text);
  return isRecord(value) && number(value.schema_version) && number(value.grammar_version)
    && text(value.grammar) && text(value.compiler_version) && text(value.active_preset)
    && arrayOf(value.utilities, hasNames) && arrayOf(value.variants, hasNames)
    && arrayOf(value.theme, item => isRecord(item) && text(item.namespace) && text(item.key) && text(item.value))
    && arrayOf(value.diagnostics, item => isRecord(item)
      && text(item.code) && text(item.severity) && text(item.explanation))
    && arrayOf(value.compatibility_profiles, text) && arrayOf(value.extraction_modes, text)
    && text(value.browser_target);
}
