/** Puts the files that read a scan into public/scan, so that a photo is read in the browser and never sent out to be read. */
import { cpSync, mkdirSync } from "node:fs";

const from = (p) => new URL(`../node_modules/${p}`, import.meta.url), to = new URL("../public/scan/", import.meta.url);
mkdirSync(to, { recursive: true });
for (const [p, name] of [
  ["tesseract.js/dist/worker.min.js"], ["tesseract.js-core/tesseract-core-lstm.wasm.js"], ["tesseract.js-core/tesseract-core-simd-lstm.wasm.js"], ["tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js"],
  ["@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"], ["pdfjs-dist/legacy/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
]) cpSync(from(p), new URL(name ?? p.split("/").at(-1), to));
