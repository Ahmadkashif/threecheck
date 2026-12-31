// How well does the photo reader do on printed labels and orders? Draws made-up ones, photographs them badly, reads them, and compares.
// Run: node tests/eval/labels.mjs [number that picks the papers] [folder for the pictures]. The papers are computer-made, so real ones will do worse.
import { chromium } from "@playwright/test";
import { createWorker } from "tesseract.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { fromPage } from "../../src/engine/intake.ts";
import { readLine } from "../../src/engine/line.ts";
import { pairUp } from "../../src/engine/match.ts";
let seed = Number(process.argv[2] ?? 41); const r = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), of = (l) => l[Math.floor(r() * l.length)];
const meds = [["Lamotrigine", [25, 100]], ["Levetiracetam", [250, 500]], ["Sertraline", [25, 50]], ["Risperidone", [0.5, 1]], ["Divalproex Sodium DR", [250, 500]], ["Levothyroxine", [0.05, 0.1]], ["Hydroxyzine HCl", [25, 50]], ["Lorazepam", [0.5, 1]], ["Benztropine", [0.5, 1]], ["Metformin", [500, 850]], ["Carbamazepine", [200]], ["Omeprazole", [20, 40]]], often = ["TWICE DAILY", "EVERY MORNING", "AT BEDTIME", "THREE TIMES DAILY", "ONCE DAILY"], num = ["", "ONE", "TWO", "THREE"];
const label = () => { const [m, s] = of(meds), mg = of(s), n = of([1, 1, 2, 3]), o = of(often), words = r() < 0.5 ? num[n] : n; return { want: [`${m} ${mg} mg tablet, take ${n} tablets by mouth ${o}`], html: `<div class="label"><h4>EXAMPLE CARE PHARMACY</h4><small>100 SAMPLE STREET &nbsp; (555) 555-0142</small><p><b>RX# ${1000000 + Math.floor(r() * 9e6)}</b> &nbsp; DR. EXAMPLE</p><p>SAMPLE, JORDAN</p><p class="big">TAKE ${words} TABLET${n > 1 ? "S" : ""} BY MOUTH ${o}</p><p class="big">${m.toUpperCase()} ${mg} MG TABLET</p><small>QTY ${n * 30} &nbsp; REFILLS 2 &nbsp; FILLED 01/05/2027</small></div>` }; };
const label2 = () => { const x = label(); return { ...x, html: x.html.replace(/(<p class="big">TAKE.*?<\/p>)(<p class="big">.*?<\/p>)/, "$2$1") }; };
const order = () => { const n = of([1, 2, 3]), used = new Set(), want = Array.from({ length: n }, () => { let x; do x = of(meds); while (used.has(x)); used.add(x); const [m, s] = x; return `${m} ${of(s)} mg PO ${of(["BID", "daily", "QHS", "TID", "every morning"])}`; }); return { want, html: `<div class="order"><h4>Physician order</h4><p>Patient: Jordan S.</p><ol>${want.map((w) => `<li>${w}</li>`).join("")}</ol><p>Signature: Dr. Example</p></div>` }; };
const how = [["straight", ""], ["tilted 2 degrees, soft", "transform:rotate(2deg);filter:blur(.7px)"], ["shadow, turned", "transform:perspective(900px) rotateY(9deg) rotate(-1deg);filter:contrast(.75) brightness(.85)"]];
const css = "body{margin:0;padding:50px;background:#8d8a83;font:22px Arial}div{background:#fff;padding:22px 26px;width:640px}h4{margin:0 0 4px}p{margin:8px 0}.big{font-size:25px;font-weight:bold}.order{background:#f9d9e2;font:24px 'Times New Roman'}small{font-size:16px}li{margin:12px 0}";
const b = await chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 800, height: 520 }, deviceScaleFactor: 2 }), w = await createWorker("eng", 1, { langPath: new URL("../../public/scan", import.meta.url).pathname, cacheMethod: "none" }), dir = process.argv[3]; if (dir) mkdirSync(dir, { recursive: true });
const sum = {}, wrong = [];
for (const [kind, make] of [["label, directions first", label], ["label, medicine first", label2], ["typed order", order]]) for (let i = 0; i < 12; i++) for (const [name, style] of how) {
  const { want, html } = make(); await p.setContent(`<style>${css}</style><section style="${style}">${html}</section>`); const png = await p.screenshot(); if (dir) writeFileSync(`${dir}/${kind}-${i}-${name}.png`, png);
  const got = fromPage((await w.recognize(png)).data.text).lines, key = `${kind}, ${name}`, s = (sum[key] ??= { lines: 0, right: 0, wrong: 0, lost: 0, extra: 0 });
  for (const x of want) { s.lines++; const a = readLine(x), hit = got.map(readLine).find((l) => l.key === a.key); if (!hit) { s.lost++; wrong.push([key, x, got]); } else if (pairUp(a, hit).every(([, q]) => q.state === "agree")) s.right++; else { s.wrong++; wrong.push([key, x, got]); } } s.extra += Math.max(0, got.length - want.length);
}
await w.terminate(); await b.close(); console.table(sum); const t = Object.values(sum).reduce((a, x) => ({ lines: a.lines + x.lines, right: a.right + x.right, wrong: a.wrong + x.wrong, lost: a.lost + x.lost })); console.log(t); for (const x of wrong) console.log(JSON.stringify(x));
