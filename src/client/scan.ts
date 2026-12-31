"use client";
/** Reads the words off a scan or a PDF, in this browser. Nothing is sent anywhere to be read. */
export type Progress = (words: string, share: number | null) => void;
const MAX_PAGES = 6;
type Pdf = typeof import("pdfjs-dist");

export async function wordsIn(file: File, say: Progress): Promise<{ text: string; from: "text" | "scan"; pages: number; left: number }> {
  if (file.type === "text/plain" || /\.txt$/i.test(file.name)) return { text: await file.text(), from: "text", pages: 1, left: 0 };
  if (/\.tiff?$/i.test(file.name) || file.type === "image/tiff") throw new Error("We can't open TIFF files. Save it as a PDF or a JPEG first.");
  if (file.type !== "application/pdf") return { text: await read([await picture(file)], say), from: "scan", pages: 1, left: 0 };
  say("Opening the PDF", null);
  const pdf = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as Pdf; pdf.GlobalWorkerOptions.workerSrc = "/scan/pdf.worker.min.mjs";
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }), doc = await task.promise.catch(() => { throw new Error("We could not open that PDF. It may be damaged or locked with a password."); });
  const n = Math.min(doc.numPages, MAX_PAGES), left = doc.numPages - n, pages = await Promise.all(Array.from({ length: n }, (_, i) => doc.getPage(i + 1)));
  // A PDF made on a computer holds its own words. A scanned one doesn't.
  const texts = await Promise.all(pages.map(async (p) => (await p.getTextContent()).items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("")));
  if (texts.join("").replace(/\s/g, "").length > 25 * n) { await task.destroy(); return { text: texts.join("\n"), from: "text", pages: n, left }; }
  const shots: HTMLCanvasElement[] = [];
  for (const p of pages) { const one = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: Math.min(4, 2400 / one.width) }), c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height); await p.render({ canvas: c, viewport: v }).promise; shots.push(c); }
  await task.destroy();
  return { text: await read(shots, say), from: "scan", pages: n, left };
}
async function picture(file: File) {
  const img = await createImageBitmap(file).catch(() => { throw new Error("We could not open that picture. Use a PDF, JPEG, PNG or WebP. An iPhone may save HEIC: choose \"Most Compatible\" in its camera settings."); }), k = Math.min(3, Math.max(0.2, 2400 / img.width)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c;
}
async function read(pages: HTMLCanvasElement[], say: Progress) {
  const { createWorker } = await import("tesseract.js"); let at = 0;
  say("Getting ready to read", null);
  const w = await createWorker("eng", 1, { workerPath: "/scan/worker.min.js", corePath: "/scan", langPath: "/scan", workerBlobURL: false, cacheMethod: "none", logger: (m) => { if (m.status === "recognizing text") say(pages.length > 1 ? `Reading page ${at + 1} of ${pages.length}` : "Reading the scan", (at + m.progress) / pages.length); } });
  try { const out: string[] = []; for (; at < pages.length; at++) out.push((await w.recognize(pages[at])).data.text); return out.join("\n").replace(/(\w)-\n(?=[a-z])/g, "$1").trim(); } finally { await w.terminate(); }
}
