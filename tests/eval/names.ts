import { BRANDS } from "../../src/engine/data/names.ts";
// Looks each brand name up on Wikipedia and prints those whose page is not about the ingredient we list. One request every two seconds. Stops at the first refusal. Give a brand name to start from there.
const seen = new Set<string>(); let ok = 0, silent = 0; const odd: string[] = [];
const from = Math.max(0, BRANDS.findIndex((b) => b.brand === process.argv[2]));
for (const { brand, key } of BRANDS.slice(from)) {
  const base = brand.replace(/ (XR|ER|CR|SR|XL|LA|CD|DS|Sprinkles)$/, ""); if (seen.has(base)) continue; seen.add(base);
  let r: Response; try { r = await fetch(`https://en.wikipedia.org/wiki/${encodeURIComponent(base.replaceAll(" ", "_"))}`, { headers: { "user-agent": "Mozilla/5.0 (compatible; name-check)" }, signal: AbortSignal.timeout(20_000) }); } catch { odd.push(`${brand}: no answer, not checked`); if (++silent > 3) { console.log("stopped: the site is not answering"); break; } continue; }
  if (r.status === 404) { odd.push(`${brand}: no page, we say ${key}`); await r.body?.cancel(); } else if (!r.ok) { console.log("stopped", r.status, brand); break; } else {
    let head = ""; const read = r.body!.getReader(), dec = new TextDecoder(); while (head.length < 400_000 && !/<\/title>[\s\S]*rel="canonical"/.test(head)) { const { done, value } = await read.read(); if (done) break; head += dec.decode(value, { stream: true }); } await read.cancel();
    const title = (/<title>([^<]*?) - Wikipedia/.exec(head)?.[1] ?? "?").toLowerCase(); if (key.split(" ").some((w) => w.length > 3 && title.includes(w.slice(0, 7)))) ok++; else odd.push(`${brand}: page is "${title}", we say ${key}`);
  }
  await new Promise((f) => setTimeout(f, 2000));
}
console.log(`${ok} of ${seen.size} brand names lead to the ingredient we list`); console.log(odd.join("\n"));
