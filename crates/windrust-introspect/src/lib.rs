//! Stable introspection helpers for editor, agent, and protocol integrations.
//!
//! This crate is intentionally thin. The compiler owns parsing and semantic meaning; this crate
//! only provides a small discoverable package boundary for consumers that do not need the source
//! indexing APIs.

#![forbid(unsafe_code)]
#![deny(missing_docs)]

pub use windrust_compiler::{
    BrowserSupportReport, BrowserTarget, CapabilityManifest, CompletionItem, CssFeature,
    DiagnosticDescriptor, ExplainDiagnostic, ExplainRequest, ExplainResult, ExplainSuggestion,
    GeneratedArtifacts, HoverInfo, ProvenanceEntry, ResolutionStatus, ValidationResult,
};

/// Explains one candidate using a compiler instance's active configuration.
#[must_use]
pub fn explain(compiler: &windrust_compiler::Compiler, candidate: &str) -> ExplainResult {
    compiler.explain_candidate(candidate)
}

/// Validates one candidate using a compiler instance's active configuration.
#[must_use]
pub fn validate(compiler: &windrust_compiler::Compiler, candidate: &str) -> ValidationResult {
    compiler.validate(ExplainRequest::new(candidate))
}

/// Returns the complete generated artifact set for a compiler configuration.
#[must_use]
pub fn artifacts(compiler: &windrust_compiler::Compiler) -> GeneratedArtifacts {
    compiler.generated_artifacts()
}

#[cfg(test)]
mod tests {
    use super::{artifacts, explain, validate, ResolutionStatus};
    use windrust_compiler::{Compiler, CompilerConfig};

    #[test]
    fn explain_and_validate_expose_matching_resolution_and_diagnostics() {
        let compiler = Compiler::default();
        let resolved = explain(&compiler, "flex");
        assert_eq!(resolved.status, ResolutionStatus::Valid);
        assert!(resolved.css.is_some_and(|css| css.contains("display:flex")));
        assert!(validate(&compiler, "flex").valid);

        let explanation = explain(&compiler, "p-[]");
        let validation = validate(&compiler, "p-[]");
        assert!(!validation.valid);
        assert_eq!(explanation.status, ResolutionStatus::InvalidSyntax);
        assert_eq!(validation.status, explanation.status);
        assert_eq!(validation.diagnostics, explanation.diagnostics);
        assert!(validation
            .diagnostics
            .iter()
            .any(|diagnostic| diagnostic.code == "syntax.empty-arbitrary-value"));
    }

    #[test]
    fn generated_artifacts_are_deterministic_and_use_the_active_preset() {
        let compiler = Compiler::new(CompilerConfig::new().with_preset_name("example-preset"));
        let output = artifacts(&compiler);

        assert_eq!(output, artifacts(&compiler));
        assert!(output.capabilities_json.contains("example-preset"));
        assert!(output.reference_markdown.contains("example-preset"));
        assert!(output.llms_txt.contains("example-preset"));
    }
}
