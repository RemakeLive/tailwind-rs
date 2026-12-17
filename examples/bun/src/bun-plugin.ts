import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { windrust } from "../../../packages/windrust-bun/src/index.ts";

const config = readFileSync(resolve(import.meta.dir, "..", "windrust.config.css"), "utf8");

/** Bunfig entry point that keeps dev/HMR on the same CSS-first config as production builds. */
export default windrust({ config, browserTarget: "modern", debug: true });
