import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { build } from "vite";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { utilitycss } from "../packages/utilitycss-vite/dist/index.js";

const root = mkdtempSync(join(tmpdir(), "utilitycss-vite-smoke-"));
try {
  writeFileSync(
    join(root, "index.html"),
    '<!doctype html><html><body class="flex p-4"></body><script type="module" src="/main.js"></script></html>'
  );
  writeFileSync(join(root, "App.vue"), '<template><main class="grid gap-4">Vue</main></template>');
  writeFileSync(
    join(root, "main.js"),
    'import { createApp } from "vue"; import App from "./App.vue"; import "./app.css"; import "virtual:utilitycss.css"; createApp(App).mount("body");'
  );
  writeFileSync(join(root, "app.css"), ".button { @apply flex p-4 hover:bg-red-500; }");

  const result = await build({
    root,
    logLevel: "silent",
    plugins: [vue(), utilitycss()],
    resolve: { alias: { vue: fileURLToPath(import.meta.resolve("vue/dist/vue.runtime.esm-bundler.js")) } },
    build: { write: false }
  });
  const css = result.output
    .filter((entry) => entry.type === "asset")
    .map((entry) => String(entry.source))
    .join("\n");
  if (!css.includes(".button{") || !css.includes("display:flex") || !css.includes("padding:1rem") || !css.includes(".button:hover{background-color:#ef4444}")) {
    throw new Error(`Vite build emitted unexpected CSS: ${css}`);
  }
  if (!css.includes(".grid{display:grid}") || !css.includes(".gap-4{gap:1rem}")) {
    throw new Error(`Vite build omitted Vue template utilities: ${css}`);
  }
  console.log("Vite build smoke passed");
} finally {
  rmSync(root, { recursive: true, force: true });
}
