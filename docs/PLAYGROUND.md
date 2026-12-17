---
sidebar: false
aside: false
---

<script setup lang="ts">
import Compiler from './.vizepress/theme/Compiler.vue'
</script>

# CSS playground

Type a space-separated list of utility classes. WindRust compiles it locally in your browser.
Try a preset, then change a value or add a [variant](./VARIANTS.md).

<Compiler />

## What runs here

The editor passes your individual class tokens directly to the released
[WebAssembly compiler](./WASM.md) using its native preset. It shows the resulting
stylesheet as text. It never applies your CSS to the page or sends your input to a server.

The compiler sorts rules by their cascade order. Reordering the input can leave the output
unchanged. Try `p-4 flex` and `flex p-4`, then remove `flex` to see its rule disappear.
Use underscores for spaces inside arbitrary values.

To work with full source files, use the [CLI](./CLI.md) or a [Vite project](./VITE.md).
For supported names, values and diagnostic codes, open the [compiler reference](./REFERENCE.md).
