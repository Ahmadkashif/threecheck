/** Gets medicine lines out of the text of a page and out of a CSV file. A person confirms them before they count. */
import { flat, ORDERED } from "./data/names.ts";
import { readLine, splitLines } from "./line.ts";
import { dayOf, END_ROW, endWords, STATUS_ROW, statusOf, statusWords } from "./status.ts";

const NAMED = (t: string) => { const w = ` ${flat(t)} `; return ORDERED.some((n) => w.includes(` ${n} `)); };
const DOSE = /\d\s*(?:mg|mcg|g|ml|units?|meq|%)\b|\b(?:tab(?:let)?s?|caps?(?:ule)?s?|puffs?|drops?|patch(?:es)?)\b/i;
const MORE = /^(?:take|give|apply|inhale|inject|instill|use|place|chew|dissolve|by mouth|\d+(?:\.\d+)? ?(?:mg|tab|cap|puff|drop|ml|times)|one|two|three|four|once|twice|daily|every|at |in the|with |for |as needed|needed|prn|times|tablets?|capsules?|day|hours?|bedtime|morning|evening|max|until|refill|qty)/i;
/** Address, phone, prescription number and warning lines that sit on labels and order forms. */
const OTHER = /\b(?:phone|fax|rx ?(?:#|no)|dea|npi|pharmacy|street|suite|avenue|caution|federal law|date of birth|dob|allerg|diagnos|signature|signed|patient|resident|page \d|filled|discard|prescriber|physician|dr\.)\b/i;

const VERB = /^(?:take|give|apply|inhale|inject|instill|use|place|chew|dissolve)\b/i;
/** The medicine lines on a page, and what was left out so a person can look. Directions are joined to their medicine, whether the label prints them under it or above it. */
export function fromPage(text: string) {
  const rows = text.split(/\n/).map((s) => s.replace(/\s+/g, " ").replace(/^[^\w(]+/, "").trim()).filter((s) => /[a-z0-9]{2}/i.test(s)), first = walk(rows, true);
  // Directions left over at the end mean that they stand under their medicine on this page, and one name wasn't read.
  return first.left && first.above ? walk(rows, false) : first;
}
/** Warnings and headings printed on every label, which are no order. */
const WARN = /\b(?:discard|caution|warning|federal law|call your|ask (?:a|your)|consult|refill|date of birth|dob|phone|fax|date filled)\b/i;
function walk(rows: string[], mayStandAbove: boolean): { lines: string[]; skipped: string[]; left: boolean; above: boolean } {
  const lines: string[] = [], skipped: string[] = []; let open = false, told = false, wait = "", growing = false, above = false;
  const add = (all: string[]) => { if (wait) { all = [...all.slice(0, -1), `${all.at(-1)}. ${wait}`]; above = told = true; wait = ""; } else told = VERB.test(all.at(-1)!.replace(/^.*?\b(?=take|give|apply)/i, "")); lines.push(...all); open = true; growing = false; };
  let early = false;
  for (const row of rows) {
    // A status on a line of its own belongs to the medicine above it, unless this page prints it before the medicine.
    const status = STATUS_ROW.exec(row)?.[1];
    if (status) { const words = statusWords("Status", status); if (!lines.length) early = true; if (lines.length && !early) lines[lines.length - 1] += `, ${words}`; else if (statusOf(status) === "active") skipped.push(row); else { lines.push(words); open = growing = false; } continue; }
    const day = END_ROW.exec(row)?.[1]; if (day && dayOf(day) && lines.length && !early) { lines[lines.length - 1] += `, ${endWords(day)}`; continue; }
    // An order to stop or hold is never left out because we don't know the name or because the row also names a person.
    if (!WARN.test(row) && /^(?:stop|hold)$/.test(readLine(row).act ?? "")) { add(NAMED(row) ? splitLines(row) : [row]); continue; }
    if (OTHER.test(row) && !(NAMED(row) && DOSE.test(row))) { skipped.push(row); open = growing = false; continue; }
    if (NAMED(row) && !(open && /^(?:take|give|apply)\b/i.test(row) && !DOSE.test(lines.at(-1)!))) add(splitLines(row));
    else if (VERB.test(row)) { if (open && !told) { lines[lines.length - 1] += ` ${row}`; told = true; } else { if (wait) skipped.push(wait); if (mayStandAbove) { wait = row; growing = true; } else skipped.push(row); open = false; } }
    else if (growing && MORE.test(row)) wait += ` ${row}`;
    else if (open && MORE.test(row)) lines[lines.length - 1] += ` ${row}`;
    else if (/^[a-z][a-z-]{3,}.*\d\s*(?:mg|mcg|units?|meq|ml)\b/i.test(row) || !WARN.test(row) && /^(?:stop|discontinue|d\/c|hold)\b/i.test(row)) add([row]);
    else { skipped.push(row); open = growing = false; }
  }
  if (wait) skipped.push(wait);
  return { lines, skipped, left: !!wait, above };
}

export type Column = "person" | "medicine" | "strength" | "dose" | "route" | "often" | "times" | "directions" | "status" | "ends";
export const COLUMNS: Record<Column, { label: string; need: boolean; hint: RegExp }> = {
  person: { label: "Person", need: true, hint: /^(?:person|resident|individual|client|patient|name|full name)|(?:resident|individual|client|patient|person).*name/i },
  medicine: { label: "Medicine", need: true, hint: /medic|drug|product|item/i },
  strength: { label: "Strength", need: false, hint: /strength/i },
  dose: { label: "Dose", need: false, hint: /dos(?:e|age)|amount|quantity given/i },
  route: { label: "How it is given", need: false, hint: /route/i },
  often: { label: "How often", need: false, hint: /freq|how often|schedule/i },
  times: { label: "Times", need: false, hint: /^times?\b|admin.*time|hours?/i },
  directions: { label: "Full directions", need: false, hint: /direction|instruction|sig\b/i },
  status: { label: "Status, such as active or on hold", need: false, hint: /^(?!.*\b(?:date|day|time|by|reason|code|marital|admission|resident|patient|client|payer|insurance|refill|allerg\w*)\b).*(?:\bstatus\b|^(?:is |currently )?(?:in)?active\b(?! ingr)|^discontinued?\b|^stopped\b|^d\/?c'?d?\b|^(?:on )?hold\b|^on[ _-]hold\b)/i },
  ends: { label: "Day it ends", need: false, hint: /\b(?:end(?:ed|s|ing)?|stop(?:ped|s)?|discontinu\w*|d\/?c'?d?|order expir\w*|complet\w*|hold until)\b.{0,12}\b(?:date|day|on)\b|^date (?:ended|stopped|discontinued)|^(?:ends?|stops?|expires?|until|through|thru)$/i },
};
/** Columns whose names would also fit another one are looked for first. */
const FIRST: Column[] = ["ends", "status"];
const fits = (c: Column, h: string) => COLUMNS[c].hint.test(h.replace(/[_]+/g, " ").trim());
export type Picked = Partial<Record<Column, number>>;

/** Rows of a CSV, whichever separator it uses. */
export function table(text: string): string[][] {
  const t = text.replace(/^\ufeff/, ""), head = t.split("\n", 1)[0]!, sep = [",", "\t", ";", "|"].map((s) => [s, head.split(s).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (quoted) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === sep) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows.filter((r) => r.some(Boolean));
}
export function guess(head: string[]): Picked {
  const out: Picked = {}, used = new Set<number>();
  for (const c of [...FIRST, ...(Object.keys(COLUMNS) as Column[]).filter((x) => !FIRST.includes(x))]) { const i = head.findIndex((h, n) => !used.has(n) && fits(c, h)); if (i >= 0) { out[c] = i; used.add(i); } }
  return out;
}
/** Columns nobody picked. Those that look like a status too ("On hold" beside "Status") are read all the same. */
const others = (head: string[], at: Picked) => head.map((h, i) => ({ h, i })).filter(({ h, i }) => h && !Object.values(at).includes(i));
export const unread = (head: string[], at: Picked) => others(head, at).filter(({ h }) => at.status === undefined || !fits("status", h)).map(({ h }) => h);
/** One line of words for each row, as a person would say it. */
export function readRows(rows: string[][], at: Picked): { good: { person: string; text: string }[]; bad: { line: number; what: string }[] } {
  const good: { person: string; text: string }[] = [], bad: { line: number; what: string }[] = [], more = at.status === undefined ? [] : others(rows[0] ?? [], at).filter(({ h }) => fits("status", h)), cell = (r: string[], c: Column) => (at[c] === undefined ? "" : (r[at[c]!] ?? "").trim());
  for (const [i, r] of rows.slice(1).entries()) {
    const person = cell(r, "person"), medicine = cell(r, "medicine"); if (!person || !medicine) { bad.push({ line: i + 2, what: person ? "no medicine" : "no person" }); continue; }
    const strength = cell(r, "strength"), dose = cell(r, "dose"), has = (x: string) => x && medicine.toLowerCase().includes(x.toLowerCase());
    const told = [at.status === undefined ? "" : statusWords(rows[0]![at.status]!, cell(r, "status")), ...more.filter(({ i }) => r[i]?.trim()).map(({ h, i }) => statusWords(h, r[i]!)), at.ends === undefined ? "" : endWords(cell(r, "ends"))].filter(Boolean).join(", ");
    const line = [medicine, has(strength) ? "" : strength, dose && !has(dose) && dose !== strength ? (strength && /^\d/.test(dose) ? `, give ${dose}` : dose) : "", cell(r, "route"), cell(r, "often"), cell(r, "times"), cell(r, "directions")].filter(Boolean).join(" ").replace(/ ,/g, ","), text = told ? `${line}, ${told}` : line;
    if (text.length > 300) bad.push({ line: i + 2, what: "over 300 letters" }); else good.push({ person: person.slice(0, 80), text });
  }
  return { good, bad };
}
