import { existsSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createCompiler,
  type BuildResult,
  type Compiler,
  type CompilerOptions,
  type Diagnostic,
  type StylesheetResult
} from "@windrust/node";
import type { BunPlugin } from "bun";

const DEFAULT_SPECIFIER = "windrust";
const VIRTUAL_NAMESPACE = "windrust";
const VIRTUAL_PATH = "generated.css";
const SOURCE_FILTER = /\.(?:html?|(?:m|c)?jsx?|(?:m|c)?tsx?|vue|svelte|astro)$/i;
const CSS_FILTER = /\.css$/i;

/** Options for the Bun bundler and fullstack adapter. */
export interface WindRustBunOptions extends CompilerOptions {
  /** The module specifier used by `<link rel="stylesheet" href="...">`. */
  readonly specifier?: string;
  /** Print build lifecycle and HMR recovery details to the Bun console. */
  readonly debug?: boolean;
}

/**
 * Creates a Bun plugin that extracts the current build's source graph and
 * exposes the generated stylesheet as a virtual CSS module.
 *
 * The compiler is recreated for each Bun build cycle and rehydrated from the latest source
 * snapshot. Bun may omit unchanged modules during incremental rebuilds, so source contents are
 * retained independently of callback order.
 */
export function windrust(options: WindRustBunOptions = {}): BunPlugin {
  const specifiers = options.specifier === undefined ? [DEFAULT_SPECIFIER, "utilitycss"] : [options.specifier];
  const specifierFilter = new RegExp(`^(?:${specifiers.map(escapeRegExp).join("|")})$`);
  const virtualSpecifiers = new Set(specifiers);
  let compiler: Compiler | undefined;
  let buildNumber = 0;
  let lastSuccessfulBuild = 0;
  const moduleSources = new Map<string, string>();
  const moduleImports = new Map<string, readonly string[] | undefined>();
  const observedThisBuild = new Set<string>();

  const createBuildCompiler = (): void => {
    buildNumber += 1;
    const previous = compiler;
    compiler = undefined;
    previous?.dispose();
    const next = createCompiler({
      pretty: options.pretty,
      config: options.config,
      browserTarget: options.browserTarget,
      native: options.native
    });
    try {
      for (const [id, source] of moduleSources) {
        next.updateSource(id, source, id);
      }
    } catch (error) {
      next.dispose();
      throw error;
    }
    compiler = next;
    if (options.debug) {
      const moduleCount = moduleSources.size;
      const moduleLabel = moduleCount === 1 ? "source module" : "source modules";
      console.info(`[windrust] build #${buildNumber} started (${moduleCount} retained ${moduleLabel})`);
    }
  };

  const requireCompiler = (): Compiler => {
    if (!compiler) {
      createBuildCompiler();
    }
    const current = compiler;
    if (!current) {
      throw new Error("windrust Bun plugin failed to create a compiler");
    }
    return current;
  };

  const pruneSourceGraph = (entrypoints: readonly string[] | undefined): void => {
    // Bun's serve/static lifecycle may omit bundler entrypoints. In that mode the live
    // graph is authoritative and there is no safe root set from which to prune.
    if (!entrypoints?.length) {
      return;
    }
    const roots = entrypoints
      .map((entrypoint) => {
        try {
          return normalizeModuleId(Bun.resolveSync(entrypoint, process.cwd()));
        } catch {
          return normalizeModuleId(entrypoint);
        }
      });
    if (roots.some((entrypoint) => !moduleSources.has(entrypoint))) {
      // The root may be loaded by another adapter. An unobserved root cannot
      // safely prove that any retained source is unreachable.
      return;
    }
    const reachable = reachableModules(moduleImports, [...roots, ...observedThisBuild], virtualSpecifiers);
    if (!reachable) {
      // A reachable module may have dependencies known only to Bun or another plugin.
      return;
    }
    for (const id of moduleSources.keys()) {
      if (!reachable.has(id)) {
        moduleSources.delete(id);
        moduleImports.delete(id);
        compiler?.removeSource(id);
      }
    }
  };

  return {
    name: "windrust-bun",
    setup(build): void {
      build.onStart(() => {
        observedThisBuild.clear();
        createBuildCompiler();
      });

      build.onResolve({ filter: specifierFilter }, () => ({
        namespace: VIRTUAL_NAMESPACE,
        path: VIRTUAL_PATH
      }));

      build.onLoad({ filter: SOURCE_FILTER, namespace: "file" }, async ({ path }) => {
        const sourceId = normalizeModuleId(path);
        const source = await Bun.file(path).text();
        if (moduleSources.get(sourceId) !== source) {
          // Bun reports parser errors. An incomplete scan prevents unsafe pruning.
          const imports = await moduleSpecifiers(sourceId, source).catch(() => undefined);
          moduleImports.set(sourceId, imports);
        }
        moduleSources.set(sourceId, source);
        observedThisBuild.add(sourceId);
        requireCompiler().updateSource(sourceId, source, sourceId);

        // Returning undefined preserves Bun's native loader and parser for the
        // module. The adapter only observes source content for extraction.
        return undefined;
      });

      build.onLoad({ filter: CSS_FILTER, namespace: "file" }, async ({ path }) => {
        const sourceId = normalizeModuleId(path);
        const source = await Bun.file(path).text();
        const result: StylesheetResult = requireCompiler().transformStylesheet(sourceId, source, path);
        reportDiagnostics(result, (diagnosticSource) => {
          return diagnosticSource && normalizeModuleId(diagnosticSource) === sourceId ? source : undefined;
        });
        return { contents: result.css, loader: "css" };
      });

      build.onEnd((result) => {
        pruneSourceGraph(build.config.entrypoints);
        if (!options.debug) {
          return;
        }
        if (result.success) {
          lastSuccessfulBuild = buildNumber;
          console.info(`[windrust] build #${buildNumber} succeeded`);
          return;
        }
        const lastBuild = lastSuccessfulBuild === 0 ? "none" : `#${lastSuccessfulBuild}`;
        console.error(
          `[windrust] build #${buildNumber} failed; Bun HMR keeps the last successful bundle (${lastBuild}) active. ` +
          "Fix the diagnostic below and save again."
        );
      });

      build.onLoad({ filter: /^generated\.css$/, namespace: VIRTUAL_NAMESPACE }, async ({ defer }) => {
        await defer();
        pruneSourceGraph(build.config.entrypoints);
        const result = requireCompiler().build();
        reportDiagnostics(result, (diagnosticSource) => {
          return diagnosticSource ? moduleSources.get(normalizeModuleId(diagnosticSource)) : undefined;
        });
        return { contents: result.css, loader: "css" };
      });
    }
  };
}

/** The zero-options plugin used by Bun's `bunfig.toml` loader. */
const defaultPlugin = windrust();

export default defaultPlugin;

function reportDiagnostics(
  result: Pick<BuildResult | StylesheetResult, "diagnostics">,
  sourceLookup?: (source: string | undefined) => string | undefined
): void {
  const errors: string[] = [];
  const nonErrors: string[] = [];

  for (const diagnostic of result.diagnostics) {
    const formatted = formatDiagnostic(diagnostic, sourceLookup?.(diagnostic.source));
    if (diagnostic.severity === "error" || diagnostic.severity === undefined) {
      errors.push(formatted);
    } else {
      nonErrors.push(formatted);
    }
  }

  for (const diagnostic of nonErrors) {
    console.warn(diagnostic);
  }

  if (errors.length > 0) {
    const count = errors.length === 1 ? "1 error" : `${errors.length} errors`;
    throw new Error([
      `windrust compilation failed (${count})`,
      ...errors.map((error, index) => `${index + 1}. ${error}`),
      "",
      "Bun HMR keeps the last successful bundle active while this rebuild is invalid.",
      "Fix the diagnostic and save again; a successful rebuild will replace it."
    ].join("\n"));
  }
}

function formatDiagnostic(diagnostic: Diagnostic, sourceText?: string): string {
  const source = diagnostic.source ?? "<windrust>";
  const span = diagnostic.start === undefined
    ? ""
    : `:${diagnostic.start}-${diagnostic.end ?? diagnostic.start}`;
  const location = sourceText !== undefined && diagnostic.start !== undefined
    ? formatSourceLocation(sourceText, diagnostic.start, diagnostic.end)
    : "";
  const help = diagnostic.help ? `\n  help: ${diagnostic.help}` : "";
  const explanation = diagnostic.explanation ? `\n  explanation: ${diagnostic.explanation}` : "";
  const suggestions = diagnostic.suggestions && diagnostic.suggestions.length > 0
    ? `\n  suggestions: ${diagnostic.suggestions.join(", ")}`
    : "";
  return `${source}${span}${location}: ${diagnostic.message} [${diagnostic.code}]${help}${explanation}${suggestions}`;
}

function formatSourceLocation(source: string, start: number, end?: number): string {
  const startIndex = utf8OffsetToStringIndex(source, start);
  const endIndex = utf8OffsetToStringIndex(source, end ?? start + 1);
  const lineStart = source.lastIndexOf("\n", Math.max(0, startIndex - 1)) + 1;
  const lineEnd = source.indexOf("\n", startIndex) === -1
    ? source.length
    : source.indexOf("\n", startIndex);
  const lineNumber = 1 + countNewlines(source, lineStart);
  const line = source.slice(lineStart, lineEnd);
  const maximumExcerptLength = 140;
  const excerptStart = line.length > maximumExcerptLength
    ? Math.max(0, Math.min(startIndex - lineStart - 60, line.length - maximumExcerptLength))
    : 0;
  const excerptEnd = Math.min(line.length, excerptStart + maximumExcerptLength);
  const prefix = excerptStart > 0 ? "…" : "";
  const suffix = excerptEnd < line.length ? "…" : "";
  const excerpt = `${prefix}${line.slice(excerptStart, excerptEnd)}${suffix}`;
  const caretStart = prefix.length + visibleLength(line.slice(excerptStart, startIndex));
  const highlightEnd = Math.max(startIndex + 1, Math.min(endIndex, lineEnd));
  const caretLength = Math.max(1, visibleLength(line.slice(startIndex, highlightEnd)));
  const gutter = String(lineNumber).length;
  return ` (line ${lineNumber}, column ${visibleLength(line.slice(lineStart, startIndex)) + 1})` +
    `\n${" ".repeat(gutter + 3)}| ${lineNumber} | ${excerpt}` +
    `\n${" ".repeat(gutter + 3)}| ${" ".repeat(caretStart)}${"^".repeat(caretLength)}`;
}

function utf8OffsetToStringIndex(source: string, offset: number): number {
  const target = Math.max(0, Math.trunc(offset));
  let bytes = 0;
  let index = 0;
  while (index < source.length) {
    const codePoint = source.codePointAt(index);
    if (codePoint === undefined) {
      break;
    }
    const character = String.fromCodePoint(codePoint);
    const characterBytes = Buffer.byteLength(character, "utf8");
    if (bytes + characterBytes > target) {
      break;
    }
    bytes += characterBytes;
    index += character.length;
  }
  return index;
}

function countNewlines(source: string, end: number): number {
  let count = 0;
  for (let index = 0; index < end; index += 1) {
    if (source[index] === "\n") {
      count += 1;
    }
  }
  return count;
}

function visibleLength(value: string): number {
  return [...value].length;
}

function normalizeModuleId(id: string): string {
  let normalized = id.replaceAll("\\", "/");
  const queryStart = normalized.search(/[?#]/);
  if (queryStart !== -1) {
    normalized = normalized.slice(0, queryStart);
  }
  if (normalized.startsWith("file://")) {
    try {
      normalized = fileURLToPath(normalized).replaceAll("\\", "/");
    } catch {
      // Preserve a normalized non-file URL when Bun supplies a virtual ID.
    }
  }
  if (normalized.startsWith("/@fs/")) {
    normalized = normalized.slice(5);
  }
  if (!normalized.startsWith("\0") && !normalized.startsWith("bun:")) {
    try {
      normalized = realpathSync(normalized).replaceAll("\\", "/");
    } catch {
      // Bun may expose a virtual or just-created module before realpath works.
    }
  }
  return normalized;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type ScriptLoader = "js" | "jsx" | "ts" | "tsx";
const transpilers = new Map<ScriptLoader, Bun.Transpiler>();

async function moduleSpecifiers(id: string, source: string): Promise<readonly string[] | undefined> {
  if (/\.html?$/i.test(id)) {
    const specifiers: string[] = [];
    let hasInlineScript = false;
    const rewriter = new HTMLRewriter().on("script", {
      element(element) {
        const src = element.getAttribute("src");
        if (src) {
          specifiers.push(src);
        } else {
          // Inline code may import modules that the HTML tag scan cannot see.
          hasInlineScript = true;
        }
      }
    });
    await rewriter.transform(new Response(source)).text();
    return hasInlineScript ? undefined : specifiers.filter((path) => !isSkippableResourceReference(path));
  }

  let loader: ScriptLoader;
  if (/\.(?:m|c)?tsx$/i.test(id)) {
    loader = "tsx";
  } else if (/\.(?:m|c)?jsx$/i.test(id)) {
    loader = "jsx";
  } else if (/\.(?:m|c)?ts$/i.test(id)) {
    loader = "ts";
  } else if (/\.(?:m|c)?js$/i.test(id)) {
    loader = "js";
  } else {
    // Other plugins can synthesize imports for Vue, Svelte and Astro files.
    return undefined;
  }
  let transpiler = transpilers.get(loader);
  if (!transpiler) {
    transpiler = new Bun.Transpiler({ loader });
    transpilers.set(loader, transpiler);
  }
  return transpiler.scanImports(source).map((entry) => entry.path);
}

const STATIC_RESOURCE_PATTERN =
  /\.(?:avif|bmp|css|eot|flac|gif|ico|jpe?g|map|mp3|mp4|ogg|ogv|otf|pdf|png|svg|ttf|txt|wav|webm|woff2?|xml)$/i;

/**
 * Returns whether an HTML href/src value can never be a Bun module: fragments,
 * external or data URLs, and ordinary static-resource references.
 */
function isSkippableResourceReference(specifier: string): boolean {
  const reference = specifier.trim();
  if (reference === "" || reference.startsWith("#")) {
    return true;
  }
  const isWindowsPath = /^[a-zA-Z]:[\\/]/.test(reference);
  if (
    !isWindowsPath &&
    (/^[a-z][a-z\d+.-]*:/i.test(reference) || reference.startsWith("//"))
  ) {
    return true;
  }
  const path = reference.split(/[?#]/, 1)[0] ?? "";
  return STATIC_RESOURCE_PATTERN.test(path);
}

function reachableModules(
  imports: ReadonlyMap<string, readonly string[] | undefined>,
  roots: readonly string[],
  ignoredSpecifiers: ReadonlySet<string>
): Set<string> | undefined {
  // Bun.resolveSync can retain a directory index across rebuilds even after Bun
  // loads a sibling file with higher precedence. Only override an index when
  // there is one unambiguous file in the observed source graph.
  const siblings = new Map<string, string | undefined>();
  for (const id of imports.keys()) {
    const stem = id.replace(/\.[cm]?[jt]sx?$/i, "");
    if (stem !== id) {
      siblings.set(stem, siblings.has(stem) ? undefined : id);
    }
  }
  const reachable = new Set<string>();
  const pending = [...roots];
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || reachable.has(current) || !imports.has(current)) {
      continue;
    }
    reachable.add(current);
    const specifiers = imports.get(current);
    if (!specifiers) {
      return undefined;
    }
    for (const specifier of specifiers) {
      if (
        ignoredSpecifiers.has(specifier) ||
        /^(?:node|bun):/i.test(specifier) ||
        /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(specifier)
      ) {
        continue;
      }
      try {
        // The filesystem and resolution can change even when the importer was not replayed.
        const dependency = normalizeModuleId(Bun.resolveSync(specifier, dirname(current)));
        if (/^\.{1,2}\//.test(specifier) && !specifier.endsWith("/") && /\/index\.[cm]?[jt]sx?$/i.test(dependency)) {
          const stem = resolve(dirname(current), specifier).replaceAll("\\", "/");
          const sibling = siblings.get(stem);
          if (sibling && dirname(dependency) === stem && existsSync(sibling)) {
            pending.push(sibling);
            continue;
          }
        }
        pending.push(dependency);
      } catch {
        // Keep retained CSS when aliases or plugins make the reachable graph incomplete.
        return undefined;
      }
    }
  }
  return reachable;
}
