// The papers: a question to fax to the pharmacy or the prescriber, and the signed check.
import { PDFDocument, type PDFFont, rgb, StandardFonts } from "pdf-lib";
import { CALLED, type Source, SOURCES } from "../engine/match.ts";
import type { Sheet } from "./homes.ts";
import { type Card, HOW, type SheetRow } from "./types.ts";
import { cap, niceDate, niceTime } from "./words.ts";

function plain(font: PDFFont, text: string): string {
  return [...text.normalize("NFC").replace(/\s+/g, " ")].map((c) => { for (const t of [c, c.normalize("NFD").replace(/\p{M}/gu, "")]) { try { font.encodeText(t); if (t) return t; } catch { /* next */ } } return "?"; }).join("");
}
const ink = rgb(0.06, 0.24, 0.18), soft = rgb(0.32, 0.4, 0.37), rule = rgb(0.74, 0.8, 0.78), W = 612, H = 792, M = 54;
async function paper(title: string, foot: string) {
  const pdf = await PDFDocument.create(), normal = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.setTitle(title); pdf.setCreator("Threecheck"); pdf.setProducer("Threecheck"); pdf.setLanguage("en-US");
  let page = pdf.addPage([W, H]), y = H - M;
  const room = (h: number) => { if (y - h < M + 14) { page = pdf.addPage([W, H]); y = H - M; return true; } return false; };
  const wrap = (t: string, font: PDFFont, size: number, width: number) => {
    const out: string[] = []; let row = "";
    for (let word of plain(font, t).split(" ")) {
      while (font.widthOfTextAtSize(word, size) > width) { let n = word.length; while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--; if (row) out.push(row); out.push(word.slice(0, n)); word = word.slice(n); row = ""; }
      const next = row ? `${row} ${word}` : word; if (font.widthOfTextAtSize(next, size) > width) { out.push(row); row = word; } else row = next;
    }
    if (row) out.push(row); return out;
  };
  const text = (t: string, { size = 10.5, font = normal, c = ink, gap = 5 } = {}) => { for (const l of wrap(t, font, size, W - 2 * M)) { room(size * 1.4); y -= size * 1.35; page.drawText(l, { x: M, y, size, font, color: c }); } y -= gap; };
  const line = () => { y -= 3; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: rule }); y -= 8; };
  const pair = (a: string, b: string) => { const rows = wrap(b, bold, 10.5, W - 2 * M - 170); room(rows.length * 14.5 + 3); page.drawText(plain(normal, a), { x: M, y: y - 11, size: 10.5, font: normal, color: soft }); for (const r of rows) { y -= 14.2; page.drawText(r, { x: M + 170, y: y + 3.2, size: 10.5, font: bold, color: ink }); } y -= 3; };
  const cells = (row: string[], widths: number[], head = false) => { const f = head ? bold : normal, ls = row.map((c, i) => wrap(c, f, 9, widths[i]! - 6)), h = Math.max(...ls.map((l) => l.length)) * 11.4 + 6; const fresh = room(h); let x = M; ls.forEach((l, i) => { l.forEach((t, n) => page.drawText(t, { x, y: y - 9 - n * 11.4, size: 9, font: f, color: head ? soft : ink })); x += widths[i]!; }); y -= h; page.drawLine({ start: { x: M, y: y + 1 }, end: { x: W - M, y: y + 1 }, thickness: 0.4, color: rule }); return fresh; };
  const done = async () => { const ps = pdf.getPages(); ps.forEach((p, n) => p.drawText(plain(normal, `${foot}. Page ${n + 1} of ${ps.length}`), { x: M, y: 30, size: 8, font: normal, color: soft })); return new Uint8Array(await pdf.save()) as Uint8Array<ArrayBuffer>; };
  return { text, line, pair, cells, done, bold, soft };
}

const TOLD: Record<Source, string> = { order: "The prescriber's order", label: "The pharmacy's label", chart: "Our medicine chart" };
/** One page that a pharmacy or a prescriber can answer with a pen. It asks, and never says which paper is right. */
export async function questionPdf(s: Sheet, c: Card, to: "pharmacy" | "prescriber", from: string): Promise<Uint8Array<ArrayBuffer>> {
  const who = to === "pharmacy" ? { name: s.home.pharmacy || "The pharmacy", fax: s.home.pharmacy_fax } : { name: s.person.prescriber || "The prescriber", fax: s.person.prescriber_fax }, day = niceDate(new Date().toISOString(), s.home.zone);
  const d = await paper(`Question about ${c.name}`, `${s.person.name}, ${c.name}`), gap = () => d.text("", { gap: 6 });
  d.text(`Please check: ${c.name}`, { size: 21, font: d.bold, gap: 6 }); d.pair("To", `${who.name}${who.fax ? `, fax ${who.fax}` : ""}`); d.pair("From", `${s.home.name}, ${from}`); d.pair("Date", day); d.pair("Person", s.person.name); d.line();
  d.text("Three papers should say the same thing. These don't.", { size: 13, font: d.bold });
  for (const x of SOURCES) d.pair(TOLD[x], c.lines[x].map((l) => l.text).join("; ") || "Nothing here"); d.line();
  d.text("What differs", { size: 13, font: d.bold }); for (const f of c.findings) d.text(f.say); d.line();
  d.text("Your answer", { size: 13, font: d.bold });
  for (const t of to === "pharmacy" ? ["[   ]  The label is right. The order you have is:", "[   ]  The order is right. We will send a new label or card on:", "[   ]  We will call the prescriber and let you know."] : ["[   ]  Give it as the order above says.", "[   ]  Give it like this instead (please also send a new order):", "[   ]  Stop it."]) { d.text(t, { size: 11.5, gap: 2 }); gap(); }
  gap(); d.text("Name and signature: ______________________________________   Date and time: __________________", { size: 10 }); gap();
  d.text("This page holds health information. If it reached you by mistake, please tell the sender and destroy it.", { size: 9, c: d.soft });
  return d.done();
}
export type SignedRow = { name: string; box: string; order: string[]; label: string[]; chart: string[]; note: string };
export async function sheetPdf(s: SheetRow, zone: string, workspace: string): Promise<Uint8Array<ArrayBuffer>> {
  const d = await paper(`Three-way check, ${s.person_name}`, `${s.person_name}, checked ${niceDate(s.created_at, zone)}`), rows = JSON.parse(s.rows) as SignedRow[], w = [86, 118, 118, 118, 64];
  d.text("Order, label and chart, checked side by side", { size: 19, font: d.bold, gap: 6 }); d.pair("Person", s.person_name); d.pair("Home", `${s.home_name}, ${workspace}`); d.pair("Signed by", s.by_name); d.pair("When", niceTime(s.created_at, zone)); d.line();
  const head = () => d.cells(["Medicine", ...SOURCES.map((x) => cap(CALLED[x].slice(4))), "Result"], w, true); head();
  for (const r of rows) { d.cells([r.name, ...SOURCES.map((x) => r[x].join("; ") || "None"), r.box === "agree" ? "Agree" : r.box === "stopped" ? "Stopped" : "Settled"], w); if (r.note) d.text(`${cap(r.name)}: ${r.note}`, { size: 9.5, c: d.soft }); }
  d.text(""); d.text("This shows that three papers were compared. It doesn't show that a dose was given, or that an order is right for this person.", { size: 9, c: d.soft });
  return d.done();
}
export const howWords = (c: Card) => (c.decision ? `${HOW[c.decision.how]}. ${c.decision.note ? `${c.decision.note} ` : ""}` : "");
