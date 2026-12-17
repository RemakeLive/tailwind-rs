use std::collections::BTreeSet;
use std::ops::Range;

use swc_common::{BytePos, Span, Spanned};
use swc_ecma_ast::{
    ArrowFunctionBody, BinaryOp, Callee, Decl, Expr, FunctionBody, Lit, Pat, Program, Stmt,
    VarDeclKind,
};

use crate::{parse_program, strip_literal_delimiters, SourceKind};
const MAX_STATIC_DEPTH: usize = 64;

/// Finds script literals used by class bindings in a Vue script-setup block.
///
/// The returned byte ranges point into the script, excluding the quote delimiters.
pub fn vue_class_literal_ranges<'a>(
    script: &str,
    template_bindings: impl IntoIterator<Item = &'a str>,
) -> Vec<Range<usize>> {
    let mut values = BTreeSet::new();
    let mut functions = BTreeSet::new();
    for binding in template_bindings {
        let wrapped = format!("({binding})");
        if let Ok((program, _)) = parse_program(&wrapped, SourceKind::TypeScript) {
            for statement in top_level_statements(&program) {
                if let Stmt::Expr(statement) = statement {
                    visit_class_values(&statement.expr, 0, &mut |value| match value {
                        Expr::Ident(identifier) => {
                            values.insert(identifier.sym.clone());
                        }
                        Expr::Call(call) => {
                            if let Callee::Expr(callee) = &call.callee {
                                if let Expr::Ident(identifier) = callee.as_ref() {
                                    functions.insert(identifier.sym.clone());
                                }
                            }
                        }
                        _ => {}
                    });
                }
            }
        }
    }
    if values.is_empty() && functions.is_empty() {
        return Vec::new();
    }
    let Ok((program, base)) = parse_program(script, SourceKind::TypeScript) else {
        return Vec::new();
    };
    let mut ranges = Vec::new();
    let mut add_value = |value: &Expr| {
        visit_class_values(value, 0, &mut |value| {
            if let Some(range) = literal_range(script, base, value) {
                ranges.push(range);
            }
        });
    };

    for statement in top_level_statements(&program) {
        match statement {
            Stmt::Decl(Decl::Var(declaration)) if declaration.kind == VarDeclKind::Const => {
                for binding in &declaration.decls {
                    let (Pat::Ident(identifier), Some(initializer)) =
                        (&binding.name, &binding.init)
                    else {
                        continue;
                    };
                    if values.contains(&identifier.id.sym) {
                        add_value(initializer);
                    }
                    if functions.contains(&identifier.id.sym) {
                        match initializer.as_ref() {
                            Expr::Arrow(arrow) => match arrow.body.as_ref() {
                                ArrowFunctionBody::Expr(value) => add_value(value),
                                ArrowFunctionBody::FunctionBody(body) => {
                                    visit_returns(body, &mut add_value)
                                }
                            },
                            Expr::Fn(function) => {
                                if let Some(body) = &function.function.body {
                                    visit_returns(body, &mut add_value);
                                }
                            }
                            _ => {}
                        }
                    }
                }
            }
            Stmt::Decl(Decl::Fn(function)) if functions.contains(&function.ident.sym) => {
                if let Some(body) = &function.function.body {
                    visit_returns(body, &mut add_value);
                }
            }
            _ => {}
        }
    }
    ranges
}

fn top_level_statements(program: &Program) -> Box<dyn Iterator<Item = &Stmt> + '_> {
    match program {
        Program::Script(script) => Box::new(script.body.iter()),
        Program::Module(module) => Box::new(module.body.iter().filter_map(|item| item.as_stmt())),
    }
}

fn visit_returns(body: &FunctionBody, visit: &mut impl FnMut(&Expr)) {
    for statement in &body.stmts {
        visit_return_statement(statement, 0, visit);
    }
}

fn visit_return_statement(statement: &Stmt, depth: usize, visit: &mut impl FnMut(&Expr)) {
    if depth == MAX_STATIC_DEPTH {
        return;
    }
    match statement {
        Stmt::Return(statement) => {
            if let Some(value) = &statement.arg {
                visit(value);
            }
        }
        Stmt::If(statement) => {
            visit_return_statement(&statement.cons, depth + 1, visit);
            if let Some(alternative) = &statement.alt {
                visit_return_statement(alternative, depth + 1, visit);
            }
        }
        Stmt::Block(block) => {
            for statement in &block.stmts {
                visit_return_statement(statement, depth + 1, visit);
            }
        }
        _ => {}
    }
}

fn visit_class_values(expression: &Expr, depth: usize, visit: &mut impl FnMut(&Expr)) {
    if depth == MAX_STATIC_DEPTH {
        return;
    }
    let mut next = |expression: &Expr| visit_class_values(expression, depth + 1, visit);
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
                if value.spread.is_none() {
                    next(&value.expr);
                }
            }
        }
        _ => visit(expression),
    }
}

fn literal_range(script: &str, base: BytePos, value: &Expr) -> Option<Range<usize>> {
    let span: Span = match value {
        Expr::Lit(Lit::Str(_)) => value.span(),
        Expr::Tpl(template) if template.exprs.is_empty() => value.span(),
        _ => return None,
    };
    let start = usize::try_from(span.lo.0.checked_sub(base.0)?).ok()?;
    let end = usize::try_from(span.hi.0.checked_sub(base.0)?).ok()?;
    let (start, end) = strip_literal_delimiters(script, start, end);
    Some(start..end)
}
