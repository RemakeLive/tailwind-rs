//! Workloads for ordering responsive variants and serializing rules that share a cascade rank.

use std::hint::black_box;

use windrust_css_ir::{CssDeclaration, CssDocument, CssRule, CssSerializationMode, OrderKey};
use windrust_theme::Theme;
use windrust_variants::VariantRegistry;

pub fn measure(report: &mut super::Report) {
    let mut document = CssDocument::new();
    for group in (0..100).rev() {
        let children = (0..24)
            .rev()
            .map(|index| {
                CssRule::style(
                    OrderKey::default(),
                    format!(".item-{index}"),
                    vec![CssDeclaration::new("opacity", "0.5")],
                )
            })
            .collect();
        document.push(CssRule::at_rule(
            OrderKey::default(),
            "media",
            format!("(min-width: {group}px)"),
            children,
        ));
    }
    report.measure("serialize_tied_rule_trees", 30, |_| {
        black_box(document.to_css(CssSerializationMode::Minified));
    });

    let theme = (0..100)
        .fold(Theme::builder(), |builder, index| {
            builder.breakpoint(format!("bp-{index}"), format!("calc({index}rem + 1px)"))
        })
        .build();
    let variants = VariantRegistry::new();
    let candidate = windrust_syntax::parse("bp-20:max-bp-50:min-[64rem]:p-4")
        .expect("benchmark candidate parses");
    report.measure("responsive_variant_order", 1_500, |_| {
        black_box(variants.order(black_box(&candidate), black_box(&theme)));
    });
}
