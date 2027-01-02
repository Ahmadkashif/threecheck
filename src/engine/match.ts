/**
 * Puts the order, the pharmacy label and the chart side by side for one medicine and says where they agree, where they don't, and what to ask.
 * It says "agree" only when every part could be read and compared. Anything it can't read or doesn't know becomes a question for a person.
 */
import { flat, NAMES } from "./data/names.ts";
import { clockWords } from "./rounds.ts";
import { type Line, round, type Step } from "./line.ts";
import { alike, makePlacer, rowNames } from "./place.ts";

export type Source = "order" | "label" | "chart";
export type State = "agree" | "ask" | "mismatch";
export type Part = "medicine" | "release" | "dose" | "often" | "when" | "needed" | "route" | "length" | "stop" | "words" | "missing";
export type Finding = { part: Part; state: State; say: string };
export type Row = { key: string; name: string; state: State; findings: Finding[]; have: Record<Source, Line[]> };
export const CALLED: Record<Source, string> = { order: "The order", label: "The label", chart: "The chart" };
export const SOURCES: Source[] = ["order", "label", "chart"];
const PARTS: Record<Part, string> = { medicine: "Medicine", release: "Kind of release", dose: "Dose each time", often: "How often", when: "Time of day", needed: "Only when needed", route: "How it is given", length: "How long", stop: "Stopped or held", words: "Words to read yourself", missing: "Missing" };
export const partName = (p: Part) => PARTS[p];

const many = (n: number, w: string) => `${n} ${w}${n === 1 || w === "ml" || w === "units" || n === 0.5 ? "" : w === "patch" ? "es" : "s"}`.replace(" ml", " mL");
const weigh = (n: number, unit: string) => (unit === "mg" && n < 0.1 ? `${round(n * 1000)} mcg` : `${n} ${unit === "meq" ? "mEq" : unit}`);
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(a));
const nears = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => near(x, b[i]!));

export function doseWords(s: Step): string {
  if (s.mass && s.mass.unit !== "?") { const w = s.mass.n.map((n, i) => (s.mass!.hi ? `${n} to ${s.mass!.hi[i]} ${s.mass!.unit}` : weigh(n, s.mass!.unit))).join(" + "); return s.count && s.count.unit !== "dose" ? `${w} (${many(s.count.n, s.count.unit)}${s.count.hi ? ` to ${s.count.hi}` : ""})` : w; }
  if (s.count) return s.count.hi ? `${s.count.n} to ${many(s.count.hi, s.count.unit)}` : many(s.count.n, s.count.unit);
  return s.mass ? `${s.mass.n[0]}, with no unit` : "not said";
}
const TIMES = ["", "once", "twice", "3 times", "4 times", "5 times", "6 times"];
export function oftenWords(s: Step): string {
  if (!s.perDay) return "not said"; const [lo, hi] = s.perDay, t = lo === hi ? TIMES[lo] ?? `${lo} times` : `${lo} to ${hi} times`;
  if (s.week.length && s.week.length < 7) return `${t} on ${s.week.map((d) => d[0]!.toUpperCase() + d.slice(1)).join(", ")}`;
  return s.every === 1 ? `${t} a day` : s.every === 2 ? "every other day" : s.every === 7 ? "once a week" : s.every === 30 ? "once a month" : s.every === 3.5 ? "twice a week" : `every ${s.every} days`;
}
const slot = (c: string) => { const h = Number(c.slice(0, 2)); return h >= 4 && h < 11 ? "morning" : h >= 11 && h < 14 ? "noon" : h >= 14 && h < 17 ? "afternoon" : h >= 17 && h < 20 ? "evening" : "bedtime"; };
export const whenWords = (s: Step) => [...s.clock.map(clockWords), ...s.when.filter((w) => !s.clock.some((c) => slot(c) === w)).map((w) => (w === "meals" ? "with meals" : w))].join(", ") || "not said";
const slots = (s: Step) => [...new Set([...s.clock.map(slot), ...s.when.filter((w) => w !== "meals")])];

/** Two cards or two rows for one medicine, read as one: 100 mg and 25 mg at the same times make 125 mg. */
export function join(lines: Line[]): Line {
  const [a, ...more] = lines as [Line, ...Line[]]; if (!more.length) return a;
  const out: Line = { ...a, steps: a.steps.map((s) => ({ ...s })), cautions: lines.flatMap((l) => l.cautions), conflicts: lines.flatMap((l) => l.conflicts), left: lines.flatMap((l) => l.left), stop: lines.every((l) => l.stop), hold: lines.every((l) => l.hold) };
  for (const l of more) {
    if (l.prn !== a.prn) out.conflicts.push("One entry is only when needed and another is not.");
    if (l.release !== a.release) out.conflicts.push("The entries name different kinds of release.");
    if (l.route && a.route && l.route !== a.route) out.conflicts.push("The entries are given in different ways.");
    for (const s of l.steps) {
      const at = out.steps.find((x) => String(slots(x)) === String(slots(s)) && String(x.perDay) === String(s.perDay) && x.every === s.every && String(x.week) === String(s.week) && x.days === s.days && x.mass && s.mass && x.mass.unit === s.mass.unit && x.mass.n.length === s.mass.n.length && !x.mass.hi && !s.mass.hi);
      if (at) { at.mass = { unit: at.mass!.unit, n: at.mass!.n.map((n, i) => round(n + s.mass!.n[i]!)) }; at.count = null; } else out.steps.push({ ...s });
    }
  }
  return out;
}

type Pair = { state: State; say?: string };
const same: Pair = { state: "agree" }, ask = (say: string): Pair => ({ state: "ask", say }), off = (say: string): Pair => ({ state: "mismatch", say });

function medicine(a: Line, b: Line): Pair {
  if (a.key && b.key) {
    if (a.key === b.key) return same;
    const [s, l] = a.key.length < b.key.length ? [a.key, b.key] : [b.key, a.key];
    return l.startsWith(`${s} `) && !NAMES.has(l.slice(s.length + 1)) ? ask(`One says ${s} and the other ${l}. Ask the pharmacist whether they are the same.`) : off(`${a.key} and ${b.key} are different medicines.`);
  }
  return flat(a.name) && flat(a.name) === flat(b.name) ? same : ask(`We don't know whether ${a.name || "the first"} and ${b.name || "the second"} are the same medicine. Ask the pharmacist.`);
}
function release(a: Line, b: Line): Pair {
  if (a.release === b.release || a.one || b.one) return same;
  if (!a.release || !b.release) return ask(`One says ${a.release ?? b.release} and the other doesn't. The two kinds may not be interchangeable.`);
  return [a.release, b.release].includes("ER") && !["DR", "ODT"].some((x) => x === a.release || x === b.release) ? ask(`One says ${a.release} and the other ${b.release}. Ask the pharmacist whether they are the same kind.`) : off(`${a.release} and ${b.release} are different kinds of the medicine.`);
}
function dose(a: Step, b: Step): Pair {
  if (a.mass && b.mass) {
    if (a.mass.unit === "?" || b.mass.unit === "?") return ask("A number has no unit after it.");
    if (a.mass.unit !== b.mass.unit) return ask(`${doseWords(a)} and ${doseWords(b)} are in different units.`);
    return nears(a.mass.n, b.mass.n) && nears(a.mass.hi ?? a.mass.n, b.mass.hi ?? b.mass.n) ? same : a.mass.n.length !== b.mass.n.length ? ask("Only one of them gives the strength of every ingredient.") : off(`${doseWords(a)} is not ${doseWords(b)}.`);
  }
  if (a.count && b.count && a.count.unit === b.count.unit) { if (a.count.n !== b.count.n || (a.count.hi ?? a.count.n) !== (b.count.hi ?? b.count.n)) return off(`${doseWords(a)} is not ${doseWords(b)}.`); return a.mass || b.mass ? ask("Only one of them gives the strength.") : same; }
  return ask("The dose isn't written the same way, so it can't be compared.");
}
function often(a: Step, b: Step): Pair {
  if (!a.perDay || !b.perDay) return ask("One of them doesn't say how often.");
  const week = (s: Step) => (s.week.length === 7 ? "" : String(s.week));
  if (week(a) !== week(b)) { if (a.every !== b.every && a.week.length + b.week.length === 1 && Math.max(a.every, b.every) === 7) return ask("One names the day of the week and the other doesn't."); return off(`${cap(oftenWords(a))} is not ${oftenWords(b)}.`); }
  return a.every === b.every && String(a.perDay) === String(b.perDay) ? same : off(`${cap(oftenWords(a))} is not ${oftenWords(b)}.`);
}
function when(a: Step, b: Step): Pair {
  const x = slots(a), y = slots(b); if (!x.length || !y.length) { const only = x.length ? a : b; return only.when.some((w) => w !== "meals") && !only.clock.length && (only.perDay?.[0] ?? 0) === 1 ? ask(`Only one of them says ${only.when.join(" and ")}.`) : same; }
  if (String([...x].sort()) === String([...y].sort())) return same;
  const late = (l: string[]) => String(l.map((w) => (w === "evening" ? "bedtime" : w === "afternoon" ? "noon" : w)).sort());
  return late(x) === late(y) || x.length !== y.length ? ask(`${cap(whenWords(a))} and ${whenWords(b)} may not be the same time.`) : off(`${cap(whenWords(a))} is not ${whenWords(b)}.`);
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** What is taken on each day of the week, smallest dose first. Null when it can't be worked out. */
function days(l: Line): number[][] | null {
  const all: number[][] = Array.from({ length: 7 }, () => []), names = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  for (const s of l.steps) { if (!s.mass || s.mass.unit === "?" || s.mass.hi || s.mass.n.length > 1 || !s.perDay || s.perDay[0] !== s.perDay[1] || s.every !== 1 || s.days) return null; for (const [i, d] of names.entries()) if (!s.week.length || s.week.includes(d)) for (let k = 0; k < s.perDay[0]; k++) all[i]!.push(s.mass.n[0]!); }
  return all.map((d) => d.sort((a, b) => a - b));
}

export function pairUp(a: Line, b: Line): [Part, Pair][] {
  const out: [Part, Pair][] = [["medicine", medicine(a, b)], ["release", release(a, b)]];
  if (a.stop !== b.stop) return [...out, ["stop", off(`One says stop and the other still has it as given.`)]];
  if (a.stop) return out;
  if (a.hold !== b.hold) out.push(["stop", off("One says hold and the other doesn't.")]);
  if (a.steps.length === b.steps.length) for (const [i, s] of a.steps.entries()) { const t = b.steps[i]!; out.push(["dose", dose(s, t)], ["often", often(s, t)], ["when", when(s, t)]); }
  else { const x = days(a), y = days(b), fits = x && y && x.every((d, i) => nears(d, y[i]!)); out.push(["dose", x && y ? (fits ? same : off("The doses through the week are not the same.")) : ask("One has more steps than the other. Compare them by eye.")]); if (x && fits) { const all = (l: Line): Step => ({ ...l.steps[0]!, clock: l.steps.flatMap((s) => s.clock), when: l.steps.flatMap((s) => s.when) }); if (x.some((d) => new Set(d).size > 1)) out.push(["when", when(all(a), all(b)).state === "agree" && slots(all(a)).length && slots(all(b)).length ? same : ask("The doses differ through the day. Check which one goes with which time.")]); } }
  out.push(["needed", a.prn !== b.prn ? off("Only one of them says it is only for when it is needed.") : a.prn && !a.reason !== !b.reason ? ask(`Only one of them says what it is for: ${a.reason ?? b.reason}.`) : same]);
  if (a.most && b.most && (a.most.n !== b.most.n || a.most.unit !== b.most.unit)) out.push(["needed", off(`The most in a day is ${a.most.n} ${a.most.unit} on one and ${b.most.n} ${b.most.unit} on the other.`)]); else if (!a.most !== !b.most) out.push(["needed", ask(`Only one of them gives the most in a day: ${(a.most ?? b.most)!.n} ${(a.most ?? b.most)!.unit}.`)]);
  const eye = (r: string) => /eye$/.test(r); out.push(["route", a.route && b.route ? (a.route === b.route ? same : eye(a.route) && eye(b.route) && [a.route, b.route].includes("eye") ? ask("Only one of them says which eye.") : off(`${cap(a.route)} is not ${b.route}.`)) : (a.route ?? b.route ?? "mouth") === "mouth" ? same : ask(`Only one of them says how it is given: ${a.route ?? b.route}.`)]);
  const long = (l: Line) => l.steps.some((s) => s.days), runs = (l: Line) => l.steps.map((s) => s.days ?? 0).join();
  if (long(a) && long(b)) { if (runs(a) !== runs(b)) out.push(["length", off("They run for a different number of days.")]); } else if (long(a) !== long(b) && !(a.end || b.end)) out.push(["length", ask(`Only one of them says how long: ${(long(a) ? a : b).steps.map((s) => s.days).filter(Boolean).join(", then ")} days.`)]);
  if (a.end && b.end && a.end !== b.end) out.push(["length", off(`They stop on different days: ${a.end} and ${b.end}.`)]); else if (!a.end !== !b.end) out.push(["length", ask(`Only one of them says when it ends: ${a.end ?? b.end}.`)]);
  return out;
}

const worst = (l: State[]): State => (l.includes("mismatch") ? "mismatch" : l.includes("ask") ? "ask" : "agree");
/** `none`: papers this person has nothing from yet, so nothing on them can be called missing. */
export function matchRow(have: Record<Source, Line[]>, none: Source[] = [], { today, also = [] }: { today?: string; also?: Finding[] } = {}): Omit<Row, "key" | "name"> {
  const findings: Finding[] = [...also], on = SOURCES.filter((s) => have[s].length), one = Object.fromEntries(on.map((s) => [s, join(have[s])])) as Record<Source, Line>;
  for (const s of on) {
    for (const c of new Set(one[s].conflicts)) findings.push({ part: "words", state: "ask", say: `${CALLED[s]}: ${c}` });
    if (one[s].left.length) findings.push({ part: "words", state: "ask", say: `${CALLED[s]} has words we didn't use: ${one[s].left.join(", ")}. Read them yourself.` });
    for (const w of ["stop", "hold"] as const) if (have[s].some((l) => l[w]) && !have[s].every((l) => l[w])) findings.push({ part: "stop", state: "mismatch", say: `${CALLED[s]} has one entry that says ${w} and another that doesn't. Take out the one that is old.` });
    if (have[s].length > 1) findings.push({ part: "words", state: "ask", say: `${CALLED[s]} has ${have[s].length} entries for this medicine. We added them together. Check that none is old.` });
  }
  if (!one.order) { if (!none.includes("order")) findings.push({ part: "missing", state: "mismatch", say: "There is no order for it." }); }
  else if (!one.order.stop) { if (!one.label && !none.includes("label")) findings.push({ part: "missing", state: "mismatch", say: "The pharmacy hasn't sent it, or its label isn't here." }); if (!one.chart && !none.includes("chart")) findings.push({ part: "missing", state: "mismatch", say: "It isn't on the chart, so it may be missed." }); }
  if (one.order?.stop && one.label && !one.label.stop) findings.push({ part: "stop", state: "mismatch", say: "The order says stop, and the pharmacy's label is still here." });
  const over = on.map((s) => one[s].end).filter((d): d is string => !!d).sort()[0];
  if (today && over && over < today && one.chart && !one.chart.stop && !one.order?.stop) findings.push({ part: "length", state: "mismatch", say: `It was to end on ${over}, and it is still on the chart.` });
  // A medicine marked as stopped on a day that is still to come may have to be given until then.
  for (const s of on) for (const l of have[s]) if (today && l.status === "stop" && l.end && l.end > today) findings.push({ part: "stop", state: "ask", say: `${CALLED[s]} marks it as stopped, and the day it ends is ${l.end}. Ask whether it is given until then.` });
  const pairs: [Source, Source][] = [["order", "label"], ["order", "chart"], ["label", "chart"]];
  for (const [a, b] of pairs) {
    if (!one[a] || !one[b] || (a === "label" && one.order)) continue;
    if (one[a].stop && b === "label") continue;
    if (one[a].stop && b === "chart" && !one[b].stop) { findings.push({ part: "stop", state: "mismatch", say: "The order says stop, and it is still on the chart." }); continue; }
    for (const [part, p] of pairUp(one[a], one[b])) if (p.state !== "agree") findings.push({ part, state: p.state, say: `${CALLED[a]} and ${CALLED[b].toLowerCase()}: ${p.say}` });
  }
  const seen = new Set<string>(), list = findings.filter((f) => !seen.has(f.say) && seen.add(f.say));
  return { state: worst(list.map((f) => f.state)), findings: list.sort((a, b) => Number(b.state === "mismatch") - Number(a.state === "mismatch")), have };
}

const SAYS = { stop: "An order to stop something", hold: "An order to hold something", change: "An order to change a dose", unclear: "An order about stopping or holding something" };
/** `today`: the date at the home. `past`: lines that are no longer in use, so that a stop order for a medicine already taken off the papers is known. */
export function matchPerson(lists: Record<Source, Line[]>, { today, past }: { today?: string; past?: () => Line[] } = {}): Row[] {
  const rows = new Map<string, Record<Source, Line[]>>(), place = makePlacer(SOURCES.flatMap((s) => lists[s])), also = new Map<string, Finding[]>();
  for (const s of SOURCES) for (const l of lists[s]) { const k = place(l); if (!rows.has(k)) rows.set(k, { order: [], label: [], chart: [] }); rows.get(k)![s].push(l); }
  const note = (k: string, say: string, state: State = "ask") => { const l = also.get(k) ?? []; l.push({ part: "stop", state, say }); also.set(k, l); };
  for (const l of lists.order) {
    const own = place(l), here = rows.get(own)!, text = l.text.length > 90 ? `${l.text.slice(0, 90)}...` : l.text, others = [...rows].filter(([k]) => k !== own), near = others.filter(([k, have]) => (!l.key || k.startsWith("? ")) && SOURCES.some((s) => have[s].some((x) => alike(l, x, k))));
    if (!l.act) {
      // A new order for a name we don't know, close to one that is already here, may be the same medicine.
      if (SOURCES.some((s) => s !== "order" && lists[s].length && !here[s].length)) for (const [k] of l.name || l.key ? near : others) note(k, !l.name ? `An order has no name that we could read: \u201c${text}\u201d. Check whether it is about this one.` : `Another order has a name much like this one: \u201c${text}\u201d. Check whether it is the same medicine.`);
      continue;
    }
    const named = others.filter(([k, have]) => rowNames(k, have).some((n) => ` ${flat(l.text)} `.includes(` ${n} `)));
    for (const [k] of named) note(k, `An order line says ${l.act === "unclear" ? "something about stopping or holding" : l.act} and names this medicine too: \u201c${text}\u201d. Read it yourself, and write one medicine on each line.`, "mismatch");
    if (here.label.length || here.chart.length || here.order.some((x) => !x.act) || past?.().some((x) => !x.act && (x.key ?? `? ${flat(x.name)}`) === own)) continue;
    // Nobody can tell which medicine it is about. Those it may be about don't stay green. A name we know can only be one that is written in a way we don't know.
    const may = near.length ? near : others.filter(([k]) => !l.key || k.startsWith("? "));
    if (!may.length && l.key) continue;
    note(own, l.name ? `The order names a medicine that isn't on the label or the chart. It may be there under another name.` : "The order doesn't say which medicine, or we couldn't read it.");
    for (const [k] of may) if (!named.some(([n]) => n === k)) note(k, `${SAYS[l.act]} may be about this one: \u201c${text}\u201d. We can't match its name. Correct that line, or take it out of use if it is done.`);
  }
  // "metoprolol" with no salt named goes beside the one that names it, so the salt gets asked about.
  for (const [k, have] of rows) for (const [l, other] of rows) if (k !== l && l.startsWith(`${k} `) && !NAMES.has(l.slice(k.length + 1)) && SOURCES.every((s) => !have[s].length || !other[s].length)) { for (const s of SOURCES) other[s].push(...have[s]); if (also.has(k)) also.set(l, [...(also.get(l) ?? []), ...also.get(k)!]); rows.delete(k); break; }
  const order: State[] = ["mismatch", "ask", "agree"], none = SOURCES.filter((s) => !lists[s].length), out = [...rows].map(([key, have]): Row => ({ key, name: key.replace(/^\? /, ""), ...matchRow(have, none, { today, also: also.get(key) }) }));
  // An ordered medicine is missing from a paper, and that paper has another one nobody ordered at the same dose. It may be there by mistake.
  for (const a of out) for (const b of out) for (const s of ["label", "chart"] as const) if (a !== b && a.have.order.length === 1 && !a.have.order[0]!.stop && !a.have[s].length && !b.have.order.length && b.have[s].length === 1 && pairUp(a.have.order[0]!, b.have[s][0]!).every(([part, p]) => part === "medicine" || p.state === "agree")) a.findings.unshift({ part: "medicine", state: "mismatch", say: `${CALLED[s]} has ${b.name} at this dose, and nobody ordered that. Ask whether it is there instead of ${a.name}.` });
  return out.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || a.name.localeCompare(b.name));
}
