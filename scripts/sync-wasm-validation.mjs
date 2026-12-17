import { copyFileSync } from "node:fs";

copyFileSync(
  new URL("../packages/windrust-node/src/validation.ts", import.meta.url),
  new URL("../packages/windrust-wasm/src/validation.ts", import.meta.url)
);
