//! Explicit, opt-in compatibility profiles for WindRust.
//!
//! Compatibility is represented as data and reporting. Native compiler semantics remain the
//! default, and this package does not claim 1:1 compatibility with another implementation.

#![forbid(unsafe_code)]
#![deny(missing_docs)]

use serde::{Deserialize, Serialize};
use windrust_compiler::{CompilerConfig, ExplainRequest, ResolutionStatus};

pub use windrust_compiler::{CompatibilityProfile, CompatibilityProfileError};
pub use windrust_config::{CompatibilityPreset, Preset};

/// A single expected compatibility behavior described as portable fixture data.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct CompatibilityFixture {
    /// Profile name used to evaluate the candidate.
    pub profile: String,
    /// Candidate text to explain.
    pub candidate: String,
    /// Expected serialized CSS. `None` means that validity alone is asserted.
    pub expected_css: Option<String>,
}

impl CompatibilityFixture {
    /// Creates a fixture with an expected CSS string.
    #[must_use]
    pub fn new(
        profile: impl Into<String>,
        candidate: impl Into<String>,
        expected_css: impl Into<String>,
    ) -> Self {
        Self {
            profile: profile.into(),
            candidate: candidate.into(),
            expected_css: Some(expected_css.into()),
        }
    }

    /// Creates a fixture that asserts only successful resolution.
    #[must_use]
    pub fn valid(profile: impl Into<String>, candidate: impl Into<String>) -> Self {
        Self { profile: profile.into(), candidate: candidate.into(), expected_css: None }
    }
}

/// Result for one executed compatibility fixture.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct CompatibilityCaseResult {
    /// Profile evaluated for this case.
    pub profile: String,
    /// Candidate evaluated for this case.
    pub candidate: String,
    /// Whether the actual result matched the fixture.
    pub passed: bool,
    /// Actual compiler CSS, when resolution succeeded.
    pub actual_css: Option<String>,
    /// Expected CSS from the fixture.
    pub expected_css: Option<String>,
    /// Semantic resolution status.
    pub status: ResolutionStatus,
    /// Stable diagnostic codes returned by the compiler.
    pub diagnostic_codes: Vec<String>,
}

/// Deterministic report produced by the compatibility fixture harness.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct CompatibilityReport {
    /// Report schema version.
    pub schema_version: u16,
    /// Number of fixture cases.
    pub total: usize,
    /// Number of passing cases.
    pub passed: usize,
    /// Number of failing cases.
    pub failed: usize,
    /// Results in fixture input order.
    pub cases: Vec<CompatibilityCaseResult>,
}

/// Builds compiler configuration for a named compatibility preset.
///
/// The preset supplies its documented baseline theme while retaining the native utility and
/// variant registries; callers may layer their own extensions on the returned configuration.
#[must_use]
pub fn compiler_config_for_preset(preset: CompatibilityPreset) -> CompilerConfig {
    let file = windrust_config::ConfigFile::for_preset(preset);
    CompilerConfig::new()
        .with_theme(file.theme().clone())
        .with_utility_registry(file.utilities().clone())
        .with_variant_registry(file.variants().clone())
        .with_preset_name(file.preset().name())
        .with_browser_target(file.browser_target())
        .with_serialization_mode(file.serialization_mode())
}

/// Converts a portable profile name to the compiler profile enum.
pub fn profile_from_name(name: &str) -> Result<CompatibilityProfile, CompatibilityProfileError> {
    CompatibilityProfile::parse(name)
}

/// Parses a JSON array of compatibility fixtures.
pub fn parse_fixtures_json(input: &str) -> Result<Vec<CompatibilityFixture>, serde_json::Error> {
    serde_json::from_str(input)
}

/// Runs portable compatibility fixtures against one compiler configuration.
pub fn run_fixtures(
    compiler: &windrust_compiler::Compiler,
    fixtures: &[CompatibilityFixture],
) -> Result<CompatibilityReport, CompatibilityProfileError> {
    let cases = fixtures
        .iter()
        .map(|fixture| {
            let explanation = compiler.explain(
                ExplainRequest::new(&fixture.candidate)
                    .with_compatibility(profile_from_name(&fixture.profile)?),
            );
            let actual_css = explanation.css.clone();
            let passed = explanation.status == ResolutionStatus::Valid
                && fixture
                    .expected_css
                    .as_deref()
                    .is_none_or(|expected| actual_css.as_deref() == Some(expected));
            Ok(CompatibilityCaseResult {
                profile: fixture.profile.clone(),
                candidate: fixture.candidate.clone(),
                passed,
                actual_css,
                expected_css: fixture.expected_css.clone(),
                status: explanation.status,
                diagnostic_codes: explanation
                    .diagnostics
                    .iter()
                    .map(|diagnostic| diagnostic.code.clone())
                    .collect(),
            })
        })
        .collect::<Result<Vec<_>, CompatibilityProfileError>>()?;
    let passed = cases.iter().filter(|case| case.passed).count();
    Ok(CompatibilityReport {
        schema_version: 1,
        total: cases.len(),
        passed,
        failed: cases.len().saturating_sub(passed),
        cases,
    })
}

/// Serializes a compatibility fixture report as deterministic pretty JSON.
pub fn run_fixtures_json(
    compiler: &windrust_compiler::Compiler,
    fixtures: &[CompatibilityFixture],
) -> Result<String, FixtureReportError> {
    let report = run_fixtures(compiler, fixtures).map_err(FixtureReportError::Profile)?;
    serde_json::to_string_pretty(&report).map_err(FixtureReportError::Serialization)
}

/// A fixture report could not be generated.
#[derive(Debug)]
pub enum FixtureReportError {
    /// A fixture supplied an invalid compatibility profile.
    Profile(CompatibilityProfileError),
    /// The report could not be encoded as JSON.
    Serialization(serde_json::Error),
}

impl std::fmt::Display for FixtureReportError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Profile(error) => write!(formatter, "{error}"),
            Self::Serialization(error) => {
                write!(formatter, "fixture report serialization failed: {error}")
            }
        }
    }
}

impl std::error::Error for FixtureReportError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        Some(match self {
            Self::Profile(error) => error,
            Self::Serialization(error) => error,
        })
    }
}

/// Returns the deterministic compatibility report for a compiler configuration.
#[must_use]
pub fn report(compiler: &windrust_compiler::Compiler) -> String {
    compiler.generated_artifacts().compatibility_report_json
}

#[cfg(test)]
mod tests {
    use super::{parse_fixtures_json, run_fixtures, CompatibilityFixture};
    use windrust_compiler::{Compiler, CompilerConfig};

    #[test]
    fn rejects_misspelled_profiles_instead_of_running_a_native_fixture() {
        let compiler = Compiler::new(CompilerConfig::new());
        let fixtures = [CompatibilityFixture::valid("tailwind-v4-liek", "flex")];
        assert!(run_fixtures(&compiler, &fixtures).is_err());
        assert!(matches!(
            super::run_fixtures_json(&compiler, &fixtures),
            Err(super::FixtureReportError::Profile(_))
        ));
    }

    #[test]
    fn rejects_unknown_fixture_fields() {
        let error = parse_fixtures_json(
            r#"[{"profile":"native","candidate":"p-4","expected-css":".p-4{padding:1rem;}"}]"#,
        )
        .expect_err("the misspelled expected-css field must not be ignored");
        assert!(error.to_string().contains("unknown field"));
    }

    #[test]
    fn fixture_harness_reports_css_mismatches_deterministically() {
        let compiler = Compiler::new(CompilerConfig::new());
        let report = run_fixtures(
            &compiler,
            &[
                CompatibilityFixture::new("native", "p-4", ".p-4{padding:1rem;}"),
                CompatibilityFixture::new("native", "p-4", ".p-4{padding:2rem;}"),
            ],
        )
        .expect("valid profiles");

        assert_eq!((report.total, report.passed, report.failed), (2, 1, 1));
        assert!(report.cases[0].passed);
        assert!(!report.cases[1].passed);
    }
}
