# Vite integration

Use the [workspace build](./JAVASCRIPT_SETUP.md) for the Vue integration on `main`. For a
pinned tarball installation, follow the corresponding [release notes](https://github.com/RemakeLive/tailwind-rs/releases).

## Add the plugin

Add `utilitycss()` to the Vite plugin list. In a Vue project, keep the Vue plugin in that list.

```ts
import vue from "@vitejs/plugin-vue";
import { utilitycss } from "@utilitycss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), utilitycss()]
});
```

Import the virtual stylesheet once from your entry script.

```ts
import "virtual:utilitycss.css";
```

Use static classes in a Vue template.

```vue
<template>
  <main class="grid gap-4 p-4">Hello</main>
</template>
```

The adapter discovers Vue source under Vite's root before generating the virtual stylesheet.
For Vue class bindings, extraction includes top-level `<script setup>` constants and static
return values of simple local helpers. See the [adapter reference](./ADAPTERS.md#vite) for lifecycle
behavior and the [syntax specification](./CLASS_DSL_SPEC.md) for supported utility expressions.

## Verify the integration

Run `npm run smoke:vite` from a [built workspace](./JAVASCRIPT_SETUP.md#build-from-a-checkout).
The smoke test runs a real Vite build and checks CSS from HTML, a Vue template, and authored `@apply` rules.
