//! Versioned, runtime-independent transport types for compiler hosts.
//!
//! The protocol keeps bindings and external processes on a compact plain-data surface. It does
//! not expose the compiler's internal AST or CSS IR types.

#![forbid(unsafe_code)]
#![deny(missing_docs)]

use std::{error::Error, fmt};

use serde::{Deserialize, Deserializer, Serialize};
use windrust_compiler::{
    CandidateInput, CompatibilityProfile, Compiler, CompilerConfig, CompilerError, ExplainRequest,
    SourceInput,
};
use windrust_config::{parse_css, parse_json, ConfigError};
use windrust_css_ir::CssSerializationMode;
use windrust_diagnostics::{Diagnostic, Severity};
use windrust_scanner::ExtractionMode;
use windrust_span::{SourceId, Span};

/// Current request/response schema version.
pub const PROTOCOL_VERSION: u16 = 2;

/// Maximum raw JSON request length or combined string payload of a typed request, in bytes.
pub const MAX_REQUEST_BYTES: usize = 16 * 1024 * 1024;

/// Maximum explicitly supplied candidates in one source update.
pub const MAX_REQUEST_CANDIDATES: usize = 100_000;

/// A candidate supplied by an AST-assisted host extractor.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ProtocolCandidate {
    /// Candidate text, which MUST match the source span exactly.
    pub raw: String,
    /// Inclusive start byte offset.
    pub start: u32,
    /// Exclusive end byte offset.
    pub end: u32,
    /// Optional extraction mode supplied by an AST/static host.
    #[serde(rename = "extractionMode", default, skip_serializing_if = "Option::is_none")]
    pub extraction_mode: Option<String>,
}

/// A versioned compiler request.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum ProtocolRequest {
    /// Starts or resets a compiler session.
    Initialize {
        /// Request schema version.
        #[serde(rename = "protocolVersion")]
        protocol_version: u16,
        /// Optional override of CSS formatting from the supplied configuration.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        pretty: Option<bool>,
        /// Optional declarative JSON or CSS configuration text.
        #[serde(rename = "configSource", default, skip_serializing_if = "Option::is_none")]
        config_source: Option<String>,
    },
    /// Inserts or replaces one source unit.
    UpdateSource {
        /// Stable source identity.
        id: String,
        /// Optional path metadata.
        path: Option<String>,
        /// Source content.
        content: String,
        /// Optional statically extracted candidates.
        #[serde(default)]
        candidates: Option<Vec<ProtocolCandidate>>,
    },
    /// Removes one source unit.
    RemoveSource {
        /// Stable source identity.
        id: String,
    },
    /// Builds the current source set.
    #[serde(deserialize_with = "deserialize_empty_payload")]
    Build,
    /// Explains one candidate without mutating the compiler session.
    Explain {
        /// Candidate source text.
        candidate: String,
        /// Optional compatibility profile name.
        #[serde(default)]
        compatibility: Option<String>,
    },
    /// Validates one candidate without emitting a stylesheet.
    Validate {
        /// Candidate source text.
        candidate: String,
        /// Optional compatibility profile name.
        #[serde(default)]
        compatibility: Option<String>,
    },
    /// Returns the active registry, grammar, theme, and diagnostic manifest.
    #[serde(deserialize_with = "deserialize_empty_payload")]
    Capabilities,
    /// Removes all sources and cached semantic results.
    #[serde(deserialize_with = "deserialize_empty_payload")]
    Reset,
}

/// A structured diagnostic transported across process or runtime boundaries.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ProtocolDiagnostic {
    /// Stable severity name.
    pub severity: String,
    /// Stable diagnostic code.
    pub code: String,
    /// Human-readable diagnostic message.
    pub message: String,
    /// Optional source identity.
    pub source: Option<String>,
    /// Optional start byte offset.
    pub start: Option<u32>,
    /// Optional exclusive end byte offset.
    pub end: Option<u32>,
    /// Optional actionable help text.
    pub help: Option<String>,
    /// Optional longer explanation.
    #[serde(default)]
    pub explanation: Option<String>,
    /// Deterministic replacement suggestions.
    #[serde(default)]
    pub suggestions: Vec<String>,
}

/// Build counters transported across process or runtime boundaries.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ProtocolStats {
    /// Number of source units scanned on updates.
    pub sources_scanned: u64,
    /// Number of source bytes scanned on updates.
    pub bytes_scanned: u64,
    /// Number of candidate occurrences found on updates.
    pub candidates_found: u64,
    /// Number of unique active candidates.
    pub unique_candidates: u64,
    /// Number of candidates parsed on this build.
    pub candidates_parsed: u64,
    /// Number of active candidates served from cache.
    pub cache_hits: u64,
    /// Number of active rules emitted.
    pub rules_generated: u64,
    /// Number of cached candidate rules removed from active references.
    pub rules_removed: u64,
}

/// A compiler build result transported across process or runtime boundaries.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ProtocolBuildResult {
    /// Serialized CSS output.
    pub css: String,
    /// Structured diagnostics.
    pub diagnostics: Vec<ProtocolDiagnostic>,
    /// Build counters.
    pub stats: ProtocolStats,
}

/// A versioned compiler response.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum ProtocolResponse {
    /// Session initialization succeeded.
    Initialized {
        /// Active schema version.
        #[serde(rename = "protocolVersion")]
        protocol_version: u16,
    },
    /// Source update succeeded.
    #[serde(deserialize_with = "deserialize_empty_payload")]
    Updated,
    /// Source removal completed.
    Removed {
        /// Whether a source with that identity existed.
        existed: bool,
    },
    /// Build completed.
    Build {
        /// Build result.
        result: ProtocolBuildResult,
    },
    /// Candidate explanation completed.
    Explained {
        /// Serialized explanation payload.
        result: serde_json::Value,
    },
    /// Candidate validation completed.
    Validated {
        /// Serialized validation payload.
        result: serde_json::Value,
    },
    /// Capability manifest returned.
    Capabilities {
        /// Serialized capability payload.
        result: serde_json::Value,
    },
    /// All sources and caches were cleared.
    #[serde(deserialize_with = "deserialize_empty_payload")]
    Reset,
}

// Serde's internally tagged unit variants otherwise ignore extra fields even
// when the enum denies unknown fields.
fn deserialize_empty_payload<'de, D: Deserializer<'de>>(deserializer: D) -> Result<(), D::Error> {
    #[derive(Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Empty {}
    Empty::deserialize(deserializer).map(|_| ())
}

/// Errors raised while decoding or handling protocol messages.
#[derive(Debug)]
pub enum ProtocolError {
    /// The input JSON was invalid.
    InvalidJson(String),
    /// The requested schema version is unsupported.
    UnsupportedVersion(u16),
    /// A request requiring a compiler arrived before initialization.
    NotInitialized,
    /// The initialization configuration could not be parsed or validated.
    InvalidConfig(ConfigError),
    /// The JSON message or typed string payload exceeded the request byte limit.
    RequestTooLarge {
        /// Rejected request length in bytes.
        length: usize,
    },
    /// A source update supplied too many candidates.
    TooManyCandidates {
        /// Number of supplied candidates.
        count: usize,
    },
    /// The compiler rejected a request.
    Compiler(CompilerError),
    /// A candidate used an invalid half-open span.
    InvalidCandidateSpan {
        /// Inclusive start byte offset.
        start: u32,
        /// Exclusive end byte offset.
        end: u32,
    },
    /// A host supplied an unknown extraction mode.
    InvalidExtractionMode(String),
    /// A response could not be serialized.
    Serialization(String),
}

impl fmt::Display for ProtocolError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidJson(message) => write!(formatter, "invalid protocol JSON: {message}"),
            Self::UnsupportedVersion(version) => {
                write!(formatter, "unsupported protocol version {version}")
            }
            Self::NotInitialized => formatter.write_str("protocol session is not initialized"),
            Self::InvalidConfig(error) => write!(formatter, "invalid protocol configuration: {error}"),
            Self::RequestTooLarge { length } => {
                write!(formatter, "protocol request exceeds {MAX_REQUEST_BYTES} bytes ({length} bytes)")
            }
            Self::TooManyCandidates { count } => write!(
                formatter,
                "protocol source update exceeds {MAX_REQUEST_CANDIDATES} candidates ({count} supplied)"
            ),
            Self::Compiler(error) => error.fmt(formatter),
            Self::InvalidCandidateSpan { start, end } => {
                write!(formatter, "candidate span {start}..{end} does not identify the supplied text as a valid source byte range")
            }
            Self::InvalidExtractionMode(mode) => {
                write!(formatter, "unknown extraction mode `{mode}`")
            }
            Self::Serialization(message) => {
                write!(formatter, "protocol serialization failed: {message}")
            }
        }
    }
}

impl Error for ProtocolError {
    fn source(&self) -> Option<&(dyn Error + 'static)> {
        match self {
            Self::InvalidConfig(error) => Some(error),
            Self::Compiler(error) => Some(error),
            _ => None,
        }
    }
}

impl From<CompilerError> for ProtocolError {
    fn from(error: CompilerError) -> Self {
        match error {
            CompilerError::InvalidCandidateSpan { span, .. } => {
                Self::InvalidCandidateSpan { start: span.start(), end: span.end() }
            }
            error => Self::Compiler(error),
        }
    }
}

/// A stateful request handler for line-oriented or embedded protocol users.
#[derive(Debug, Default)]
pub struct ProtocolSession {
    compiler: Option<Compiler>,
}

impl ProtocolSession {
    /// Creates an uninitialized protocol session.
    #[must_use]
    pub const fn new() -> Self {
        Self { compiler: None }
    }

    /// Handles one typed request.
    pub fn handle(&mut self, request: ProtocolRequest) -> Result<ProtocolResponse, ProtocolError> {
        validate_request_size(&request)?;
        match request {
            ProtocolRequest::Initialize { protocol_version, pretty, config_source } => {
                if protocol_version != PROTOCOL_VERSION {
                    return Err(ProtocolError::UnsupportedVersion(protocol_version));
                }
                let mut config = CompilerConfig::new();
                if let Some(source) = config_source.as_deref() {
                    let parsed = if source.trim_start().starts_with('{') {
                        parse_json(source)
                    } else {
                        parse_css(source)
                    }
                    .map_err(ProtocolError::InvalidConfig)?;
                    config = config
                        .with_serialization_mode(parsed.serialization_mode())
                        .with_browser_target(parsed.browser_target())
                        .with_theme(parsed.theme().clone())
                        .with_utility_registry(parsed.utilities().clone())
                        .with_variant_registry(parsed.variants().clone())
                        .with_preset_name(parsed.preset().name());
                }
                if let Some(pretty) = pretty {
                    let mode = if pretty {
                        CssSerializationMode::Pretty
                    } else {
                        CssSerializationMode::Minified
                    };
                    config = config.with_serialization_mode(mode);
                }
                self.compiler = Some(Compiler::new(config));
                Ok(ProtocolResponse::Initialized { protocol_version })
            }
            ProtocolRequest::UpdateSource { id, path, content, candidates } => {
                let compiler = self.compiler.as_mut().ok_or(ProtocolError::NotInitialized)?;
                let source_id = SourceId::new(id);
                let source = match path {
                    Some(path) => SourceInput::new(source_id, content).with_path(path),
                    None => SourceInput::new(source_id, content),
                };
                if let Some(candidates) = candidates {
                    let candidates = candidates
                        .into_iter()
                        .map(|candidate| {
                            let span = Span::new(candidate.start, candidate.end).ok_or(
                                ProtocolError::InvalidCandidateSpan {
                                    start: candidate.start,
                                    end: candidate.end,
                                },
                            )?;
                            let mode = match candidate.extraction_mode.as_deref() {
                                None => None,
                                Some(name) => {
                                    Some(ExtractionMode::parse(name).ok_or_else(|| {
                                        ProtocolError::InvalidExtractionMode(name.to_owned())
                                    })?)
                                }
                            };
                            let input = CandidateInput::new(candidate.raw, span);
                            Ok(match mode {
                                Some(mode) => input.with_extraction_mode(mode),
                                None => input,
                            })
                        })
                        .collect::<Result<Vec<_>, ProtocolError>>()?;
                    compiler.update_source_with_candidates(source, candidates)?;
                } else {
                    compiler.update_source(source)?;
                }
                Ok(ProtocolResponse::Updated)
            }
            ProtocolRequest::RemoveSource { id } => {
                let compiler = self.compiler.as_mut().ok_or(ProtocolError::NotInitialized)?;
                let existed = compiler.remove_source(&SourceId::new(id));
                Ok(ProtocolResponse::Removed { existed })
            }
            ProtocolRequest::Build => {
                let compiler = self.compiler.as_mut().ok_or(ProtocolError::NotInitialized)?;
                Ok(ProtocolResponse::Build { result: build_result(compiler) })
            }
            ProtocolRequest::Explain { candidate, compatibility } => {
                let compiler = self.compiler.as_ref().ok_or(ProtocolError::NotInitialized)?;
                let request = ExplainRequest::new(&candidate)
                    .with_compatibility(parse_compatibility(compatibility));
                let result = serde_json::to_value(compiler.explain(request))
                    .map_err(|error| ProtocolError::Serialization(error.to_string()))?;
                Ok(ProtocolResponse::Explained { result })
            }
            ProtocolRequest::Validate { candidate, compatibility } => {
                let compiler = self.compiler.as_ref().ok_or(ProtocolError::NotInitialized)?;
                let request = ExplainRequest::new(&candidate)
                    .with_compatibility(parse_compatibility(compatibility));
                let result = serde_json::to_value(compiler.validate(request))
                    .map_err(|error| ProtocolError::Serialization(error.to_string()))?;
                Ok(ProtocolResponse::Validated { result })
            }
            ProtocolRequest::Capabilities => {
                let compiler = self.compiler.as_ref().ok_or(ProtocolError::NotInitialized)?;
                let result = serde_json::to_value(compiler.capability_manifest())
                    .map_err(|error| ProtocolError::Serialization(error.to_string()))?;
                Ok(ProtocolResponse::Capabilities { result })
            }
            ProtocolRequest::Reset => {
                let compiler = self.compiler.as_mut().ok_or(ProtocolError::NotInitialized)?;
                compiler.reset();
                Ok(ProtocolResponse::Reset)
            }
        }
    }

    /// Decodes one JSON request and encodes its typed response.
    ///
    /// Hosts that read a transport stream SHOULD enforce [MAX_REQUEST_BYTES]
    /// while framing incoming messages to avoid buffering oversized requests.
    pub fn handle_json(&mut self, input: &str) -> Result<String, ProtocolError> {
        validate_request_bytes(input.len())?;
        let request = serde_json::from_str(input)
            .map_err(|error| ProtocolError::InvalidJson(error.to_string()))?;
        let response = self.handle(request)?;
        serde_json::to_string(&response)
            .map_err(|error| ProtocolError::Serialization(error.to_string()))
    }
}

fn validate_request_bytes(length: usize) -> Result<(), ProtocolError> {
    if length > MAX_REQUEST_BYTES {
        return Err(ProtocolError::RequestTooLarge { length });
    }
    Ok(())
}

fn validate_request_size(request: &ProtocolRequest) -> Result<(), ProtocolError> {
    let optional_len = |text: &Option<String>| text.as_deref().map_or(0, str::len);
    let length = match request {
        ProtocolRequest::Initialize { config_source, .. } => optional_len(config_source),
        ProtocolRequest::UpdateSource { id, path, content, candidates } => {
            let candidates = candidates.as_deref().unwrap_or_default();
            if candidates.len() > MAX_REQUEST_CANDIDATES {
                return Err(ProtocolError::TooManyCandidates { count: candidates.len() });
            }
            let length = id.len().saturating_add(optional_len(path)).saturating_add(content.len());
            candidates.iter().fold(length, |length, candidate| {
                length
                    .saturating_add(candidate.raw.len())
                    .saturating_add(optional_len(&candidate.extraction_mode))
            })
        }
        ProtocolRequest::RemoveSource { id } => id.len(),
        ProtocolRequest::Explain { candidate, compatibility }
        | ProtocolRequest::Validate { candidate, compatibility } => {
            candidate.len().saturating_add(optional_len(compatibility))
        }
        _ => 0,
    };
    validate_request_bytes(length)
}

fn parse_compatibility(name: Option<String>) -> CompatibilityProfile {
    match name.as_deref() {
        None | Some("native") => CompatibilityProfile::Native,
        Some("tailwind-v4-like") | Some("tailwind-v4-subset") => {
            CompatibilityProfile::TailwindV4Like
        }
        Some("tailwind-v3-like") | Some("tailwind-v3-subset") => {
            CompatibilityProfile::TailwindV3Like
        }
        Some(name) => CompatibilityProfile::Custom(name.to_owned()),
    }
}

fn build_result(compiler: &mut Compiler) -> ProtocolBuildResult {
    let output = compiler.build();
    let diagnostics = output.diagnostics().iter().map(protocol_diagnostic).collect();
    let stats = output.stats();
    ProtocolBuildResult {
        css: output.css().to_owned(),
        diagnostics,
        stats: ProtocolStats {
            sources_scanned: saturating_u64(stats.sources_scanned()),
            bytes_scanned: saturating_u64(stats.bytes_scanned()),
            candidates_found: saturating_u64(stats.candidates_found()),
            unique_candidates: saturating_u64(stats.unique_candidates()),
            candidates_parsed: saturating_u64(stats.candidates_parsed()),
            cache_hits: saturating_u64(stats.cache_hits()),
            rules_generated: saturating_u64(stats.rules_generated()),
            rules_removed: saturating_u64(stats.rules_removed()),
        },
    }
}

fn protocol_diagnostic(diagnostic: &Diagnostic) -> ProtocolDiagnostic {
    ProtocolDiagnostic {
        severity: match diagnostic.severity() {
            Severity::Error => "error".to_owned(),
            Severity::Warning => "warning".to_owned(),
            Severity::Note => "note".to_owned(),
            Severity::Help => "help".to_owned(),
        },
        code: diagnostic.code().to_string(),
        message: diagnostic.message().to_owned(),
        source: diagnostic.source().map(ToString::to_string),
        start: diagnostic.span().map(|span| span.start()),
        end: diagnostic.span().map(|span| span.end()),
        help: diagnostic.help().map(str::to_owned),
        explanation: diagnostic.explanation().map(str::to_owned),
        suggestions: diagnostic
            .suggestions()
            .iter()
            .map(|suggestion| suggestion.replacement.clone())
            .collect(),
    }
}

fn saturating_u64(value: usize) -> u64 {
    u64::try_from(value).unwrap_or(u64::MAX)
}

#[cfg(test)]
mod tests {
    use serde_json::{json, Value};
    use windrust_diagnostics::{Diagnostic, DiagnosticCode, DiagnosticSuggestion, Severity};
    use windrust_span::{SourceId, Span};

    use super::{
        protocol_diagnostic, ProtocolCandidate, ProtocolError, ProtocolRequest, ProtocolResponse,
        ProtocolSession, MAX_REQUEST_BYTES, MAX_REQUEST_CANDIDATES, PROTOCOL_VERSION,
    };

    fn receive(session: &mut ProtocolSession, request: Value) -> Value {
        let response = session.handle_json(&request.to_string()).expect("request succeeds");
        serde_json::from_str(&response).expect("response is valid JSON")
    }

    #[test]
    fn configured_initialization_loads_json_and_css_and_preserves_legacy_defaults() {
        let mut session = ProtocolSession::new();
        for (config, pretty, css) in [
            (None, None, ".p-4{padding:1rem;}"),
            (
                Some(r#"{"mode":"pretty","theme":{"spacing":{"4":"1.25rem"}}}"#),
                Some(false),
                ".p-4{padding:1.25rem;}",
            ),
            (Some("@theme { --spacing-4: 1.5rem; }"), Some(false), ".p-4{padding:1.5rem;}"),
        ] {
            let mut initialize = json!({ "type":"initialize", "protocolVersion":2 });
            if let Some(config) = config {
                initialize["configSource"] = json!(config);
            }
            if let Some(pretty) = pretty {
                initialize["pretty"] = json!(pretty);
            }
            assert_eq!(
                receive(&mut session, initialize),
                json!({ "type": "initialized", "protocolVersion": 2 })
            );
            receive(&mut session, json!({ "type":"updateSource", "id":"app", "content":"p-4" }));
            let response = receive(&mut session, json!({ "type": "build" }));
            assert_eq!(response["result"]["css"], css);
            // The v2 stats keys are unchanged for existing clients.
            assert_eq!(response["result"]["stats"]["sources_scanned"], 1);
        }
    }

    #[test]
    fn configured_formatting_is_used_when_no_pretty_override_is_supplied() {
        let mut session = ProtocolSession::new();
        receive(
            &mut session,
            json!({
                "type":"initialize", "protocolVersion":2, "configSource": r#"{"mode":"pretty"}"#
            }),
        );
        receive(&mut session, json!({ "type":"updateSource", "id":"app", "content":"flex" }));
        let response = receive(&mut session, json!({ "type":"build" }));
        let css = response["result"]["css"].as_str().expect("CSS string");
        assert!(css.contains("\n  display: flex;"), "{css}");
    }

    #[test]
    fn rejects_unknown_fields_in_requests_and_nested_candidates() {
        let mut session = ProtocolSession::new();
        let invalid = [
            r#"{"type":"initialize","protocolVersion":2,"configSorce":"{}"}"#,
            r#"{"type":"capabilities","misspelled":true}"#,
            r#"{"type":"build","misspelled":true}"#,
            r#"{"type":"reset","misspelled":true}"#,
            r#"{"type":"updateSource","id":"app","content":"flex","candidates":[{"raw":"flex","start":0,"end":4,"mode":"ast"}]}"#,
            r#"{"type":"#,
        ];
        for request in invalid {
            let error = session.handle_json(request).expect_err("malformed request fails decoding");
            assert!(matches!(error, ProtocolError::InvalidJson(_)), "{error}");
        }
        assert!(
            serde_json::from_str::<ProtocolResponse>(r#"{"type":"updated","extra":1}"#).is_err()
        );
    }

    #[test]
    fn unsupported_versions_and_malformed_config_do_not_replace_the_session() {
        let mut session = ProtocolSession::new();
        for request in [
            ProtocolRequest::Build,
            ProtocolRequest::Reset,
            ProtocolRequest::RemoveSource { id: "missing".to_owned() },
            ProtocolRequest::Capabilities,
        ] {
            let error = session.handle(request).expect_err("session is uninitialized");
            assert!(matches!(error, ProtocolError::NotInitialized));
        }
        receive(&mut session, json!({ "type":"initialize", "protocolVersion":2 }));
        receive(&mut session, json!({ "type":"updateSource", "id":"app", "content":"flex" }));
        assert!(matches!(
            session.handle_json(r#"{"type":"initialize","protocolVersion":1}"#),
            Err(ProtocolError::UnsupportedVersion(1))
        ));
        assert!(matches!(
            session
                .handle_json(r#"{"type":"initialize","protocolVersion":2,"configSource":"{oops"}"#),
            Err(ProtocolError::InvalidConfig(_))
        ));
        let response = receive(&mut session, json!({ "type": "build" }));
        assert_eq!(response["result"]["css"], ".flex{display:flex;}");
    }

    #[test]
    fn reset_and_reinitialization_clear_sources_and_missing_removal_reports_false() {
        let mut session = ProtocolSession::new();
        let initialize = json!({ "type":"initialize", "protocolVersion":2 });
        let update = json!({ "type":"updateSource", "id":"app", "content":"flex" });
        let build = json!({ "type":"build" });

        receive(&mut session, initialize.clone());
        assert_eq!(
            receive(&mut session, json!({ "type":"removeSource", "id":"missing" })),
            json!({ "type":"removed", "existed":false })
        );
        receive(&mut session, update.clone());
        assert_eq!(receive(&mut session, json!({ "type":"reset" })), json!({ "type":"reset" }));
        assert_eq!(receive(&mut session, build.clone())["result"]["css"], "");
        receive(&mut session, update);
        receive(&mut session, initialize);
        assert_eq!(receive(&mut session, build)["result"]["css"], "");
    }

    #[test]
    fn all_invalid_candidate_ranges_use_the_protocol_span_error() {
        let mut session = ProtocolSession::new();
        receive(&mut session, json!({ "type":"initialize", "protocolVersion":2 }));
        for (raw, start, end) in [("p-4", 6, 3), ("p-4", 3, 99), ("é", 1, 3), ("p-8", 3, 6)] {
            let request = json!({
                "type":"updateSource", "id":"app", "content":"é p-4",
                "candidates":[{ "raw":raw, "start":start, "end":end }]
            });
            let error = session.handle_json(&request.to_string()).expect_err("span is invalid");
            assert!(
                matches!(
                    error,
                    ProtocolError::InvalidCandidateSpan { start: actual_start, end: actual_end }
                        if actual_start == start && actual_end == end
                ),
                "{error}"
            );
        }
        let response = receive(
            &mut session,
            json!({
                "type":"updateSource", "id":"app", "content":"é p-4",
                "candidates":[{ "raw":"p-4", "start":3, "end":6 }]
            }),
        );
        assert_eq!(response, json!({ "type":"updated" }));
    }

    #[test]
    fn rejects_oversized_json_before_decoding_and_bounds_typed_requests() {
        let mut session = ProtocolSession::new();
        let length = MAX_REQUEST_BYTES + 1;
        let oversized = " ".repeat(length);
        assert!(matches!(
            session.handle_json(&oversized),
            Err(ProtocolError::RequestTooLarge { length: actual }) if actual == length
        ));
        assert!(matches!(
            session.handle(ProtocolRequest::UpdateSource {
                id: "app".to_owned(),
                path: None,
                content: oversized,
                candidates: None,
            }),
            Err(ProtocolError::RequestTooLarge { length: actual }) if actual == length + 3
        ));
        let count = MAX_REQUEST_CANDIDATES + 1;
        let candidate =
            ProtocolCandidate { raw: String::new(), start: 0, end: 0, extraction_mode: None };
        assert!(matches!(
            session.handle(ProtocolRequest::UpdateSource {
                id: "app".to_owned(),
                path: None,
                content: String::new(),
                candidates: Some(vec![candidate; count]),
            }),
            Err(ProtocolError::TooManyCandidates { count: actual }) if actual == count
        ));
    }

    #[test]
    fn maps_structured_diagnostic_fields_to_the_v2_wire_shape() {
        let diagnostic = Diagnostic::new(Severity::Warning, DiagnosticCode::new("test"), "details")
            .with_source(SourceId::new("app"))
            .with_span(Span::new(1, 4).expect("valid span"))
            .with_help("fix it")
            .with_explanation("more details")
            .with_suggestion(DiagnosticSuggestion::new("flex", "use a known utility"));

        let encoded =
            serde_json::to_value(protocol_diagnostic(&diagnostic)).expect("diagnostic serializes");
        assert_eq!(
            encoded,
            json!({
                "severity":"warning", "code":"test", "message":"details", "source":"app",
                "start":1, "end":4, "help":"fix it", "explanation":"more details", "suggestions":["flex"]
            })
        );
    }

    #[test]
    fn typed_session_builds_one_source() {
        let mut session = ProtocolSession::new();
        assert_eq!(
            session
                .handle(ProtocolRequest::Initialize {
                    protocol_version: PROTOCOL_VERSION,
                    pretty: Some(false),
                    config_source: None,
                })
                .expect("version is supported"),
            ProtocolResponse::Initialized { protocol_version: PROTOCOL_VERSION }
        );
        session
            .handle(ProtocolRequest::UpdateSource {
                id: "src/app.html".to_owned(),
                path: None,
                content: r#"<div class="p-4"></div>"#.to_owned(),
                candidates: None,
            })
            .expect("source update succeeds");

        let ProtocolResponse::Build { result } =
            session.handle(ProtocolRequest::Build).expect("build succeeds")
        else {
            panic!("expected build response");
        };
        assert!(result.css.contains(".p-4{"));
    }

    #[test]
    fn json_round_trip_uses_stable_field_names() {
        let mut session = ProtocolSession::new();
        let response = session
            .handle_json(r#"{"type":"initialize","protocolVersion":2,"pretty":true}"#)
            .expect("request is valid");

        assert_eq!(response, r#"{"type":"initialized","protocolVersion":2}"#);
    }

    #[test]
    fn introspection_requests_are_runtime_neutral() {
        let mut session = ProtocolSession::new();
        session
            .handle(ProtocolRequest::Initialize {
                protocol_version: PROTOCOL_VERSION,
                pretty: Some(false),
                config_source: None,
            })
            .expect("version is supported");

        let ProtocolResponse::Explained { result } = session
            .handle(ProtocolRequest::Explain {
                candidate: "hover:bg-red-500/50!".to_owned(),
                compatibility: None,
            })
            .expect("explanation succeeds")
        else {
            panic!("expected explanation response");
        };
        assert_eq!(result["status"], "Valid");
        assert_eq!(result["grammar_version"], 2);

        let ProtocolResponse::Capabilities { result } =
            session.handle(ProtocolRequest::Capabilities).expect("capabilities succeed")
        else {
            panic!("expected capabilities response");
        };
        assert!(result["utilities"].as_array().is_some_and(|items| !items.is_empty()));
    }

    #[test]
    fn candidate_transport_preserves_optional_extraction_mode() {
        let candidate = ProtocolCandidate {
            raw: "p-4".to_owned(),
            start: 0,
            end: 3,
            extraction_mode: Some("ast".to_owned()),
        };
        let encoded = serde_json::to_string(&candidate).expect("candidate serializes");
        assert!(encoded.contains("\"extractionMode\":\"ast\""));

        let decoded: ProtocolCandidate = serde_json::from_str(r#"{"raw":"p-4","start":0,"end":3}"#)
            .expect("legacy candidate payload remains valid");
        assert_eq!(decoded.extraction_mode, None);

        let mut session = ProtocolSession::new();
        session
            .handle(ProtocolRequest::Initialize {
                protocol_version: PROTOCOL_VERSION,
                pretty: Some(false),
                config_source: None,
            })
            .expect("version is supported");
        let error = session
            .handle(ProtocolRequest::UpdateSource {
                id: "src/app.tsx".to_owned(),
                path: None,
                content: "p-4".to_owned(),
                candidates: Some(vec![ProtocolCandidate {
                    extraction_mode: Some("unknown".to_owned()),
                    ..candidate
                }]),
            })
            .expect_err("unknown extraction modes are rejected");
        assert!(matches!(error, ProtocolError::InvalidExtractionMode(mode) if mode == "unknown"));
    }
}
