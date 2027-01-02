/**
 * The status another system gives a medicine, and the day it ends. They travel in the line as "status: On hold, ends: 12/3/2026".
 * Only words on the lists below count as known. Everything else is asked about, and never taken as in use.
 */
export type Status = "active" | "stop" | "hold";
const WORDS: Record<Status, string[]> = {
  active: ["active", "current", "currently active", "currently taking", "taking", "ongoing", "in use", "continue", "continued", "continuing", "resumed", "reactivated"],
  stop: ["discontinue", "discontinued", "discontinued order", "dc", "d/c", "dcd", "d/cd", "dced", "d/ced", "stop", "stopped", "inactive", "in active", "not active", "no longer active", "no longer taking", "ended", "expired", "completed", "complete", "finished", "cancel", "cancelled", "canceled", "ceased", "terminated"],
  hold: ["hold", "on hold", "onhold", "held", "put on hold", "temporarily on hold", "temporarily held", "pause", "paused", "suspend", "suspended", "temporarily suspended"],
};
const KNOWN = new Map(Object.entries(WORDS).flatMap(([k, l]) => l.map((w) => [w, k as Status] as const)));
const DAY = String.raw`(?:\d{1,2}[/-]\d{1,2}[/-](?:\d{4}|\d{2})|\d{4}-\d{1,2}-\d{1,2})`, YES = /^(.*?)[ :?]+(yes|y|true|x|no|n|false)$/;

const low = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/\./g, "").replace(/[()"]/g, " ").replace(/[_\u2010-\u2015]/g, " ").replace(/([a-z])-(?=[a-z])/g, "$1 ").replace(/\s+/g, " ").trim();
/** What a status means, or null when we don't know. */
export function statusOf(said: string): Status | null {
  const s = low(said), at = (w: string) => KNOWN.get(w.replace(/[\s:,;!-]+$/, "").replace(/^(?:is|order|medication|med) /, "")) ?? null, whole = at(s); if (whole) return whole;
  const yes = YES.exec(s); if (yes) { const is = at(yes[1]!); return !is ? null : /^(?:yes|y|true|x)$/.test(yes[2]!) ? is : is === "active" ? "stop" : "active"; }
  // A day after the word doesn't change what it means. "Active until" does, so that stays unknown.
  const day = new RegExp(String.raw`^(.*?)[ :,-]+(until |since |on |as of |effective |from )?${DAY}$`).exec(s), is = day && at(day[1]!);
  return !is || (day![2] === "until " && is !== "hold") ? null : is;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** A day as other systems write it, as 2026-12-03. Month first, as in the United States. Null when it can't be one. */
export function dayOf(said: string): string | null {
  const s = said.trim().toLowerCase().replace(/[t ,]+\d{1,2}:\d{2}.*$/, "").replace(/,/g, " ").replace(/\s+/g, " "), make = (y: string, m: number, d: string) => { const year = Number(y) + (y.length === 2 ? 2000 : 0), iso = `${year}-${String(m).padStart(2, "0")}-${d.padStart(2, "0")}`, t = new Date(`${iso}T00:00:00Z`); return year > 1999 && !Number.isNaN(+t) && t.toISOString().slice(0, 10) === iso ? iso : null; };
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s); if (m) return make(m[1]!, Number(m[2]), m[3]!);
  if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(s))) return make(m[3]!, Number(m[1]), m[2]!);
  const word = (w: string) => MONTHS.indexOf(w.slice(0, 3)) + 1;
  if ((m = /^([a-z]{3,9})\.? (\d{1,2}) (\d{4})$/.exec(s)) && word(m[1]!)) return make(m[3]!, word(m[1]!), m[2]!);
  if ((m = /^(\d{1,2})[ -]([a-z]{3,9})\.?[ -](\d{4})$/.exec(s)) && word(m[2]!)) return make(m[3]!, word(m[2]!), m[1]!);
  return null;
}
const NO_END = /^(?:none|no|n\/?a|null|never|open(?:[ -]ended)?|ongoing|indefinite(?:ly)?|no end(?: date)?|-+)$/i;

/** One value, with nothing in it that would end it early on the line. */
const tidy = (s: string) => s.replace(/[,;|[\]\s]+/g, " ").trim().slice(0, 50);
/** What a row says about status, for the end of its line. An empty cell is said too: it doesn't mean in use. */
export function statusWords(head: string, value: string): string { const v = tidy(value); return `status: ${!v ? "empty" : YES.test(`x ${low(v)}`) || dayOf(v) ? `${tidy(head).replace(/[?:]+$/, "")} ${v}` : v}`; }
export const endWords = (value: string) => { const v = tidy(value), d = dayOf(value); return !v || NO_END.test(v) ? "" : `ends: ${d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8))}/${d.slice(0, 4)}` : v}`; };

/** A page that prints the status on a line of its own, under the medicine. */
export const STATUS_ROW = /^(?:(?:order|med(?:ication)?|rx) )?status\s*[:-]\s*(\S.*)$/i;
/** The same for the day it ends. A day after "expires" on a label is about the package, so it isn't here. */
export const END_ROW = /^(?:order )?(?:end|stop|discontinued?|d\/c)(?: date| on)?\s*:\s*(\S.*)$/i;
const TAG = /(?:^|[\s,;|[(-])(?:(?:order|med(?:ication)?|rx) )?(status|ends)\s*:\s*([^,;|\])\n]*?)\s*(?=[,;|\])\n]|$)[\])]?/gi;
export type Told = { text: string; is: Status | null; end: string | null; say: string[] };
/** Takes status and end day out of a line and says what they mean. With more than one status, the one that stops most counts. */
export function told(line: string): Told {
  const say: string[] = [], all: Status[] = []; let end: string | null = null, last: string | null = null;
  const text = line.replace(TAG, (_, kind: string, value: string) => {
    if (/ends/i.test(kind)) { const d = dayOf(value); if (d) end = d; else say.push(`We can't read the day it ends: \u201c${value}\u201d.`); return " "; }
    const is = statusOf(value); if (is) { all.push(is); if (is === "stop") { const m = new RegExp(DAY).exec(value); last = m && dayOf(m[0]); } } else say.push(!value || value === "empty" ? "Its status is empty. Ask whether it is still in use." : `Its status is \u201c${value}\u201d, and we don't know what that means. Ask whether it is still in use.`);
    return " ";
  });
  const is = (["stop", "hold", "active"] as const).find((s) => all.includes(s)) ?? null;
  return { text, is, end: end ?? last, say };
}
