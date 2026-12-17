import { readFileSync } from "node:fs";

const regressionLimit = 25;
const fields = "case\titerations\tsamples\tmedian_ns\tvariance_ns2";

function parseSummary(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  if (header !== fields || lines.length === 0) {
    throw new Error("Invalid benchmark summary header or empty data");
  }
  const result = new Map();
  for (const line of lines) {
    const [name, iterations, samples, median, variance, ...extra] = line.split("\t");
    const values = [iterations, samples, median, variance].map(Number);
    if (!name || result.has(name) || extra.length || values.some((value) => !Number.isFinite(value)) ||
        values[0] <= 0 || values[1] < 2 || values[2] <= 0 || values[3] < 0) {
      throw new Error(`Invalid benchmark summary row: ${line}`);
    }
    result.set(name, { iterations: values[0], samples: values[1], median: values[2], variance: values[3] });
  }
  return result;
}

const [baselineFile, currentFile, acknowledgement] = process.argv.slice(2);
if (!baselineFile || !currentFile || (acknowledgement && acknowledgement !== "--acknowledged")) {
  throw new Error("Usage: check-benchmark-regression.mjs <baseline.tsv> <current.tsv> [--acknowledged]");
}
const baseline = parseSummary(readFileSync(baselineFile, "utf8"));
const current = parseSummary(readFileSync(currentFile, "utf8"));
let compared = 0;
let regressions = 0;
for (const [name, measurement] of current) {
  const previous = baseline.get(name);
  if (!previous || measurement.iterations !== previous.iterations || measurement.samples !== previous.samples) {
    continue;
  }
  compared++;
  const change = (measurement.median / previous.median - 1) * 100;
  // The coarse percentage floor alone can fire on noisy hosted runners.
  const noise = 3 * Math.sqrt(Math.PI / 2) * Math.sqrt(measurement.variance / measurement.samples + previous.variance / previous.samples);
  if (change > regressionLimit && measurement.median - previous.median > noise) {
    console.log(`Benchmark regression: ${name} increased ${change.toFixed(1)}% (limit ${regressionLimit}%).`);
    regressions++;
  }
}
if (compared === 0) {
  throw new Error("Matching benchmark environments returned no comparable workloads");
}
if (regressions > 0 && acknowledgement) {
  console.log("The maintainer has acknowledged this benchmark regression.");
}
process.exitCode = regressions > 0 && !acknowledgement ? 1 : 0;
