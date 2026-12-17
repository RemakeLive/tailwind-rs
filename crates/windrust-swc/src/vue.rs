use std::collections::{BTreeMap, BTreeSet};
use std::ops::Range;

use swc_common::{BytePos, Span};
use swc_ecma_ast::{
    ArrowFunctionBody, BinaryOp, Callee, Decl, Expr, Function, Lit, MemberProp, Pat, Program, Prop,
    PropName, PropOrSpread, Stmt,
};

use crate::{parse_program, strip_literal_delimiters, ExtractionError, SourceKind};

const MAX_STATIC_DEPTH: usize = 64;

/// The source fragment that failed to parse during Vue class extraction.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum VueClassSource {
    /// The script setup block.
    Script,
    /// The zero-based index of the template binding supplied to the extractor.
    Binding(usize),
}

/// A typed parse failure and the source fragment to which its offset belongs.
#[derive(Debug, Eq, PartialEq)]
pub struct VueClassExtractionError {
    /// The fragment containing the reported byte location.
    pub source: VueClassSource,
    /// The underlying extraction error.
    pub error: ExtractionError,
}

impl std::fmt::Display for VueClassExtractionError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        self.error.fmt(formatter)
    }
}

impl std::error::Error for VueClassExtractionError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        Some(&self.error)
    }
}

/// Finds script literals used by class bindings in a Vue script-setup block.
///
/// The returned byte ranges point into the script, excluding the quote delimiters.
pub fn vue_class_literal_ranges<'a>(
    script: &str,
    template_bindings: impl IntoIterator<Item = &'a str>,
) -> Result<Vec<Range<usize>>, VueClassExtractionError> {
    let (program, base) = parse_program(script, SourceKind::TypeScript)
        .or_else(|error| {
            if error.kind() == &crate::ExtractionErrorKind::Parse {
                parse_program(script, SourceKind::Tsx)
            } else {
                Err(error)
            }
        })
        .map_err(|error| VueClassExtractionError { source: VueClassSource::Script, error })?;
    let mut expressions = Vec::new();
    for (index, binding) in template_bindings.into_iter().enumerate() {
        let wrapped = format!("({binding})");
        let (program, _) =
            parse_program(&wrapped, SourceKind::TypeScript).map_err(|mut error| {
                // The opening parenthesis is added by the extractor to disambiguate object literals.
                error.offset = error.offset.map(|offset| offset.saturating_sub(1));
                VueClassExtractionError { source: VueClassSource::Binding(index), error }
            })?;
        expressions.push(program);
    }
    let mut resolver = Resolver {
        script,
        base,
        declarations: declarations(&program),
        visited: BTreeMap::new(),
        ranges: BTreeSet::new(),
    };
    for binding in &expressions {
        for statement in top_level_statements(binding) {
            if let Stmt::Expr(statement) = statement {
                resolver.visit(&statement.expr, 0, false);
            }
        }
    }
    Ok(resolver.ranges.into_iter().map(|(start, end)| start..end).collect())
}

#[derive(Clone, Copy)]
enum Binding<'a> {
    Value(&'a Expr),
    Function(&'a Function),
}

#[derive(Clone, Copy, Eq, Ord, PartialEq, PartialOrd)]
enum Usage<'a> {
    Value,
    Call,
    Property(&'a str),
}

#[derive(Eq, Ord, PartialEq, PartialOrd)]
enum VisitKind {
    Value,
    Call,
    Property(Box<str>),
}

struct Resolver<'a> {
    script: &'a str,
    base: BytePos,
    declarations: BTreeMap<&'a str, Binding<'a>>,
    visited: BTreeMap<(&'a str, VisitKind), usize>,
    ranges: BTreeSet<(usize, usize)>,
}

impl Resolver<'_> {
    fn visit(&mut self, expression: &Expr, depth: usize, from_script: bool) {
        if depth >= MAX_STATIC_DEPTH {
            return;
        }
        let mut next = |value: &Expr| self.visit(value, depth + 1, from_script);
        match expression {
            Expr::Paren(value) => next(&value.expr),
            Expr::TsAs(value) => next(&value.expr),
            Expr::TsConstAssertion(value) => next(&value.expr),
            Expr::TsSatisfies(value) => next(&value.expr),
            Expr::TsNonNull(value) => next(&value.expr),
            Expr::Cond(value) => {
                next(&value.cons);
                next(&value.alt);
            }
            Expr::Bin(value)
                if matches!(value.op, BinaryOp::LogicalOr | BinaryOp::NullishCoalescing) =>
            {
                next(&value.left);
                next(&value.right);
            }
            Expr::Bin(value) if value.op == BinaryOp::LogicalAnd => next(&value.right),
            Expr::Array(array) => {
                for value in array.elems.iter().flatten() {
                    next(&value.expr);
                }
            }
            Expr::Object(object) => {
                for property in &object.props {
                    match property {
                        PropOrSpread::Spread(spread) => {
                            self.visit(&spread.expr, depth + 1, from_script)
                        }
                        PropOrSpread::Prop(property) if from_script => {
                            if let Prop::KeyValue(property) = property.as_ref() {
                                match &property.key {
                                    PropName::Str(key) => self.record(key.span, true),
                                    PropName::Ident(key) => self.record(key.span, false),
                                    PropName::Computed(key) => {
                                        self.visit(&key.expr, depth + 1, true)
                                    }
                                    _ => {}
                                }
                            }
                        }
                        _ => {}
                    }
                }
            }
            Expr::Ident(identifier) => {
                self.resolve(identifier.sym.as_ref(), Usage::Value, depth + 1)
            }
            Expr::Member(member) => {
                if let (Expr::Ident(object), Some(property)) =
                    (member.obj.as_ref(), member_name(&member.prop))
                {
                    self.resolve(object.sym.as_ref(), Usage::Property(property), depth + 1);
                }
            }
            Expr::Call(call) => {
                if let Callee::Expr(callee) = &call.callee {
                    if let Expr::Ident(identifier) = callee.as_ref() {
                        let name = identifier.sym.as_ref();
                        if self.declarations.contains_key(name) {
                            self.resolve(name, Usage::Call, depth + 1);
                        } else if let Some(argument) =
                            call.args.first().filter(|arg| arg.spread.is_none())
                        {
                            match name {
                                "ref" | "shallowRef" => {
                                    self.visit(&argument.expr, depth + 1, from_script)
                                }
                                "computed" => {
                                    self.visit_callable(&argument.expr, depth + 1, from_script)
                                }
                                _ => {}
                            }
                        }
                    }
                }
            }
            Expr::Lit(Lit::Str(value)) if from_script => self.record(value.span, true),
            Expr::Tpl(value) if from_script && value.exprs.is_empty() => {
                self.record(value.span, true)
            }
            _ => {}
        }
    }

    fn resolve(&mut self, name: &str, usage: Usage<'_>, depth: usize) {
        if depth >= MAX_STATIC_DEPTH {
            return;
        }
        let Some((&name, &binding)) = self.declarations.get_key_value(name) else { return };
        let kind = match usage {
            Usage::Value => VisitKind::Value,
            Usage::Call => VisitKind::Call,
            Usage::Property(property) => VisitKind::Property(property.into()),
        };
        // Stop cycles and duplicate expansion, but revisit a binding reached by a shorter
        // path because more of its descendants then fit within the depth limit.
        let best_depth = self.visited.entry((name, kind)).or_insert(MAX_STATIC_DEPTH);
        if depth >= *best_depth {
            return;
        }
        *best_depth = depth;
        match (binding, usage) {
            (Binding::Value(value), Usage::Value) => self.visit(value, depth, true),
            (Binding::Value(value), Usage::Call) => self.visit_callable(value, depth, true),
            (Binding::Function(function), Usage::Call) => {
                self.visit_function(function, depth, true)
            }
            (Binding::Value(value), Usage::Property(property)) => {
                self.visit_property(value, property, depth);
            }
            _ => {}
        }
    }

    fn visit_property(&mut self, value: &Expr, name: &str, depth: usize) {
        if depth >= MAX_STATIC_DEPTH {
            return;
        }
        match value {
            Expr::Ident(alias) => {
                self.resolve(alias.sym.as_ref(), Usage::Property(name), depth + 1)
            }
            Expr::Paren(value) => self.visit_property(&value.expr, name, depth + 1),
            Expr::TsAs(value) => self.visit_property(&value.expr, name, depth + 1),
            Expr::TsConstAssertion(value) => self.visit_property(&value.expr, name, depth + 1),
            Expr::Object(object) => {
                for property in &object.props {
                    let PropOrSpread::Prop(property) = property else { continue };
                    match property.as_ref() {
                        Prop::KeyValue(property) if property_name(&property.key) == Some(name) => {
                            self.visit(&property.value, depth + 1, true);
                        }
                        Prop::Shorthand(identifier) if identifier.sym.as_ref() == name => {
                            self.resolve(name, Usage::Value, depth + 1);
                        }
                        _ => {}
                    }
                }
            }
            _ if name == "value" => self.visit(value, depth + 1, true),
            _ => {}
        }
    }

    fn visit_callable(&mut self, value: &Expr, depth: usize, from_script: bool) {
        match value {
            Expr::Ident(identifier) => {
                self.resolve(identifier.sym.as_ref(), Usage::Call, depth + 1)
            }
            Expr::Arrow(arrow) if !arrow.is_async && !arrow.is_generator => {
                match arrow.body.as_ref() {
                    ArrowFunctionBody::Expr(value) => self.visit(value, depth + 1, from_script),
                    ArrowFunctionBody::FunctionBody(body) => {
                        for statement in &body.stmts {
                            self.visit_return(statement, depth + 1, from_script);
                        }
                    }
                }
            }
            Expr::Fn(function) => self.visit_function(&function.function, depth + 1, from_script),
            _ => {}
        }
    }

    fn visit_function(&mut self, function: &Function, depth: usize, from_script: bool) {
        if !function.is_async && !function.is_generator {
            if let Some(body) = &function.body {
                for statement in &body.stmts {
                    self.visit_return(statement, depth + 1, from_script);
                }
            }
        }
    }

    fn visit_return(&mut self, statement: &Stmt, depth: usize, from_script: bool) {
        if depth >= MAX_STATIC_DEPTH {
            return;
        }
        let mut visit = |statement: &Stmt| self.visit_return(statement, depth + 1, from_script);
        match statement {
            Stmt::Return(statement) => {
                if let Some(value) = &statement.arg {
                    self.visit(value, depth + 1, from_script);
                }
            }
            Stmt::If(statement) => {
                visit(&statement.cons);
                if let Some(alternative) = &statement.alt {
                    visit(alternative);
                }
            }
            Stmt::Block(block) => block.stmts.iter().for_each(visit),
            Stmt::Switch(statement) => {
                statement.cases.iter().flat_map(|case| case.cons.iter()).for_each(visit);
            }
            Stmt::Try(statement) => {
                statement.block.stmts.iter().for_each(&mut visit);
                if let Some(handler) = &statement.handler {
                    handler.body.stmts.iter().for_each(&mut visit);
                }
                if let Some(finalizer) = &statement.finalizer {
                    finalizer.stmts.iter().for_each(visit);
                }
            }
            _ => {}
        }
    }

    fn record(&mut self, span: Span, quoted: bool) {
        let range = || {
            let start = usize::try_from(span.lo.0.checked_sub(self.base.0)?).ok()?;
            let end = usize::try_from(span.hi.0.checked_sub(self.base.0)?).ok()?;
            self.script.get(start..end)?;
            Some(if quoted {
                strip_literal_delimiters(self.script, start, end)
            } else {
                (start, end)
            })
        };
        if let Some(range) = range() {
            self.ranges.insert(range);
        }
    }
}

fn member_name(property: &MemberProp) -> Option<&str> {
    match property {
        MemberProp::Ident(name) => Some(name.sym.as_ref()),
        MemberProp::Computed(property) => match property.expr.as_ref() {
            Expr::Lit(Lit::Str(name)) => name.value.as_str(),
            _ => None,
        },
        MemberProp::PrivateName(_) => None,
    }
}

fn property_name(property: &PropName) -> Option<&str> {
    match property {
        PropName::Ident(name) => Some(name.sym.as_ref()),
        PropName::Str(name) => name.value.as_str(),
        _ => None,
    }
}

fn declarations(program: &Program) -> BTreeMap<&str, Binding<'_>> {
    let mut declarations = BTreeMap::new();
    for statement in top_level_statements(program) {
        match statement {
            Stmt::Decl(Decl::Var(declaration)) => {
                for binding in &declaration.decls {
                    if let (Pat::Ident(identifier), Some(initializer)) =
                        (&binding.name, &binding.init)
                    {
                        declarations
                            .insert(identifier.id.sym.as_ref(), Binding::Value(initializer));
                    }
                }
            }
            Stmt::Decl(Decl::Fn(function)) => {
                declarations
                    .insert(function.ident.sym.as_ref(), Binding::Function(&function.function));
            }
            _ => {}
        }
    }
    declarations
}

fn top_level_statements(program: &Program) -> Box<dyn Iterator<Item = &Stmt> + '_> {
    match program {
        Program::Script(script) => Box::new(script.body.iter()),
        Program::Module(module) => Box::new(module.body.iter().filter_map(|item| item.as_stmt())),
    }
}

#[cfg(test)]
mod tests {
    use super::{vue_class_literal_ranges, VueClassSource};
    use crate::ExtractionErrorKind;

    #[test]
    fn resolves_local_vue_refs_computed_aliases_and_return_branches() {
        let script = r#"
            let base = ref('text-élan');
            var alias = base;
            const map = { 'font-bold': enabled, hidden: !enabled };
            const palette = { selected: 'text-red-500', unrelated: 'sr-only' };
            function classes() {
                try {
                    switch (mode) {
                        case 'wide': return ['gap-4', alias];
                        default: return map;
                    }
                } catch { return 'p-4'; }
            }
            const aliasFunction = classes;
            const computedClass = computed(() => aliasFunction());
            const cycle = looped;
            const looped = cycle;
        "#;
        let ranges = vue_class_literal_ranges(script, ["[computedClass, palette.selected, cycle]"])
            .expect("Vue binding parses");
        let classes =
            ranges.iter().map(|range| script.get(range.clone()).unwrap()).collect::<Vec<_>>();
        assert_eq!(classes, ["text-élan", "font-bold", "hidden", "text-red-500", "gap-4", "p-4"]);
    }

    #[test]
    fn identifies_the_failed_vue_fragment() {
        let failure = vue_class_literal_ranges("const styles = ;", ["styles"]).unwrap_err();
        assert_eq!(failure.source, VueClassSource::Script);
        assert_eq!(*failure.error.kind(), ExtractionErrorKind::Parse);
        let failure =
            vue_class_literal_ranges("const styles = 'p-4';", ["styles", "styles +"]).unwrap_err();
        assert_eq!(failure.source, VueClassSource::Binding(1));
        assert_eq!(*failure.error.kind(), ExtractionErrorKind::Parse);
    }
}
