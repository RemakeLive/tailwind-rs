#![allow(missing_docs)]

use std::collections::BTreeMap;

use serde::Deserialize;
use windrust_compiler::{Compiler, CompilerConfig, SourceInput};
use windrust_css_ir::CssSerializationMode;
use windrust_span::SourceId;
use windrust_theme::ThemeBuilder;

#[derive(Debug, Deserialize)]
struct Fixture {
    sources: Vec<FixtureSource>,
    expected_css: String,
    expected_diagnostics: Vec<FixtureDiagnostic>,
    #[serde(default)]
    breakpoints: BTreeMap<String, String>,
}

#[derive(Debug, Deserialize)]
struct FixtureSource {
    id: String,
    content: String,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
struct FixtureDiagnostic {
    code: String,
    source: String,
    start: u32,
    end: u32,
}

fn run_fixture(input: &str) {
    let fixture: Fixture = serde_json::from_str(input).expect("fixture is valid JSON");
    let mut builder = ThemeBuilder::new();
    for (name, value) in &fixture.breakpoints {
        builder = builder.breakpoint(name, value);
    }
    let mut compiler = Compiler::new(CompilerConfig::new().with_theme(builder.build()));
    for source in fixture.sources {
        compiler
            .update_source(SourceInput::new(SourceId::new(source.id), source.content))
            .expect("fixture source is valid");
    }

    let output = compiler.build();
    assert_eq!(output.css(), fixture.expected_css);

    let diagnostics = output
        .diagnostics()
        .iter()
        .map(|diagnostic| FixtureDiagnostic {
            code: diagnostic.code().as_str().to_owned(),
            source: diagnostic.source().expect("fixture diagnostic has source").as_str().to_owned(),
            start: diagnostic.span().expect("fixture diagnostic has span").start(),
            end: diagnostic.span().expect("fixture diagnostic has span").end(),
        })
        .collect::<Vec<_>>();
    assert_eq!(diagnostics, fixture.expected_diagnostics);
}

#[test]
fn basic_utility_fixture() {
    run_fixture(include_str!("fixtures/basic.json"));
}

#[test]
fn variant_and_arbitrary_value_fixture() {
    run_fixture(include_str!("fixtures/variants.json"));
}

#[test]
fn duplicate_occurrences_fixture() {
    run_fixture(include_str!("fixtures/duplicates.json"));
}

#[test]
fn diagnostic_fixture() {
    run_fixture(include_str!("fixtures/diagnostics.json"));
}

#[test]
fn leading_digit_escaping_fixture() {
    run_fixture(include_str!("fixtures/escaping.json"));
}

#[test]
fn incremental_sources_match_clean_builds_and_use_replaced_configuration() {
    let a = SourceId::new("a");
    let b = SourceId::new("b");
    let config = CompilerConfig::new()
        .with_scope(".host")
        .with_serialization_mode(CssSerializationMode::Pretty);
    let mut incremental = Compiler::new(CompilerConfig::new());
    incremental.update_source(SourceInput::new(a.clone(), "p-2")).unwrap();
    incremental.update_source(SourceInput::new(b.clone(), "p-8")).unwrap();
    assert!(incremental.build().css().contains(".p-2"));
    incremental.update_source(SourceInput::new(a, "p-4")).unwrap();
    incremental.replace_config(config.clone());
    let output = incremental.build();
    assert!(output.css().contains(".host .p-4 {\n  padding: 1rem;\n}"));
    assert!(!output.css().contains(".p-2"));

    let mut clean = Compiler::new(config);
    clean.update_source(SourceInput::new(b.clone(), "p-8")).unwrap();
    clean.update_source(SourceInput::new(SourceId::new("a"), "p-4")).unwrap();
    assert_eq!(output.css(), clean.build().css());
    assert!(incremental.remove_source(&b));
    assert!(!incremental.build().css().contains(".p-8"));
}
