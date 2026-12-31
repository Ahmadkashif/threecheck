# Where the data and fonts come from

No government data file and no real person's record is in this folder.

| What | Source | Terms |
|---|---|---|
| Medicine names in `src/engine/data/names.ts` | Written by us from general knowledge. We compared the brand names with [Wikipedia](https://en.wikipedia.org/) pages. No text was copied | Facts, our own list |
| Lines used to test the reader | [mtsamples, as published on Hugging Face](https://huggingface.co/datasets/harishnair04/mtsamples): sample medical reports | Apache-2.0. Not copied here |
| Labels and orders used to test photos | Drawn by `tests/eval/labels.mjs` | Ours |
| Sample homes, people, papers and pharmacies | Made up for this product | Ours |
| Wix Madefor Display | @fontsource-variable package | SIL Open Font License 1.1 |
| Tesseract.js, and its English reading model from `@tesseract.js-data/eng` | npm | Apache-2.0. The package around the model is MIT |
| pdf-lib | npm | MIT |
| pdf.js (pdfjs-dist) | npm, Mozilla | Apache-2.0 |

The rest of the packages are listed in `package.json` with their own licences.
