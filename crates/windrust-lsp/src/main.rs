//! Stdio entry point for the WindRust language server.

#![forbid(unsafe_code)]

use tokio::io::{stdin, stdout};
use tower_lsp::{LspService, Server};

#[tokio::main]
async fn main() {
    let (service, socket) = LspService::new(windrust_lsp::Backend::new);
    Server::new(stdin(), stdout(), socket).serve(service).await;
}
