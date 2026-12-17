//! Shared `@apply` fixture conformance for the Rust stylesheet layer.

use std::{fs, path::Path};

use serde::Deserialize;
use windrust_compiler::{Compiler, CompilerConfig};
use windrust_span::SourceId;
use windrust_stylesheet::{transform_stylesheet, StylesheetInput};

#[derive(Debug, Deserialize)]
struct Fixture {
    input: String,
    expected: String,
    diagnostics: Vec<String>,
}

#[test]
fn shared_apply_fixtures_match_the_rust_semantic_layer() {
    let fixture_directory = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/apply");
    let mut paths = fs::read_dir(fixture_directory)
        .expect("shared apply fixture directory exists")
        .map(|entry| entry.expect("fixture entry is readable").path())
        .filter(|path| path.extension().is_some_and(|extension| extension == "json"))
        .collect::<Vec<_>>();
    paths.sort();
    let basenames = paths
        .iter()
        .map(|path| path.file_name().unwrap().to_string_lossy().into_owned())
        .collect::<Vec<_>>();
    assert_eq!(
        basenames,
        [
            "arbitrary.json",
            "basic.json",
            "diagnostics.json",
            "important.json",
            "ordering.json",
            "variants.json"
        ]
    );

    for path in paths {
        let fixture: Fixture =
            serde_json::from_str(&fs::read_to_string(&path).expect("fixture source is readable"))
                .expect("fixture JSON is valid");
        let mut compiler = Compiler::new(CompilerConfig::new());
        let output = transform_stylesheet(
            &mut compiler,
            StylesheetInput::new(SourceId::new(path.to_string_lossy()), fixture.input.clone()),
        );
        let diagnostics = output
            .diagnostics()
            .iter()
            .map(|diagnostic| diagnostic.code().to_string())
            .collect::<Vec<_>>();

        assert_eq!(output.css(), fixture.expected, "fixture {} CSS", path.display());
        assert_eq!(diagnostics, fixture.diagnostics, "fixture {} diagnostics", path.display());
        if path.file_name().is_some_and(|name| name == "diagnostics.json") {
            assert_eq!(output.diagnostics().len(), 1);
            let diagnostic = &output.diagnostics()[0];
            assert_eq!(diagnostic.source().unwrap().as_str(), path.to_string_lossy());
            let span = diagnostic.span().expect("diagnostic span");
            assert_eq!(&fixture.input[span.start() as usize..span.end() as usize], "unknown-thing");
            assert_eq!(format!("{:?}", diagnostic.severity()), "Error");
        }
    }
}
