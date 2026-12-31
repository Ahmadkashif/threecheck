/** The three papers on the home page. The visitor changes them, and the real engine compares them. */
import { type Line, readLine } from "../engine/line.ts";
import { matchRow, pairUp, type State } from "../engine/match.ts";

export type Med = { generic: string; brand: string; like: string; order: number[]; tablets: number[] };
/** `like` is a real medicine whose name is easily taken for it. */
export const MEDS: Med[] = [
  { generic: "lamotrigine", brand: "Lamictal", like: "lamivudine", order: [25, 50, 100, 200], tablets: [25, 100, 200] },
  { generic: "hydroxyzine", brand: "Vistaril", like: "hydralazine", order: [25, 50, 100], tablets: [25, 50] },
  { generic: "risperidone", brand: "Risperdal", like: "ropinirole", order: [0.5, 1, 2], tablets: [0.5, 1, 2] },
  { generic: "sertraline", brand: "Zoloft", like: "cetirizine", order: [25, 50, 100], tablets: [25, 50, 100] },
];
export const OFTEN = [
  { say: "Every morning", order: "every morning", label: "every morning", clocks: ["8 am"] },
  { say: "Twice a day", order: "BID", label: "twice daily", clocks: ["8 am", "8 pm"] },
  { say: "Three times a day", order: "TID", label: "three times daily", clocks: ["8 am", "2 pm", "8 pm"] },
  { say: "At bedtime", order: "QHS", label: "at bedtime", clocks: ["9 pm"] },
] as const;
export const COUNTS = [1, 2, 3, 4];
export type Bench = { med: number; dose: number; often: number; other: boolean; tablet: number; count: number; labelOften: number; chartDose: number; chartOften: number };
export const FIRST: Bench = { med: 0, dose: 100, often: 1, other: false, tablet: 25, count: 4, labelOften: 1, chartDose: 25, chartOften: 1 };
export const fresh = (med: number): Bench => { const m = MEDS[med]!; return { ...FIRST, med, dose: m.order.at(-1)!, tablet: m.tablets[0]!, count: 1, chartDose: m.order[0]! }; };

export function lines(b: Bench) {
  const m = MEDS[b.med]!, name = b.other ? m.like : m.generic, c = OFTEN[b.chartOften]!;
  return {
    order: `${m.generic[0]!.toUpperCase()}${m.generic.slice(1)} ${b.dose} mg PO ${OFTEN[b.often]!.order}`,
    label: `${name.toUpperCase()} ${b.tablet} MG TABLET. TAKE ${b.count} TABLET${b.count > 1 ? "S" : ""} BY MOUTH ${OFTEN[b.labelOften]!.label.toUpperCase()}`,
    chart: `${m.brand} ${b.chartDose} mg by mouth ${c.label} ${c.clocks.join(" ")}`,
  };
}
const known = new Map<string, Line>(), read = (t: string) => { let l = known.get(t); if (!l) known.set(t, (l = readLine(t))); return l; };
export function judge(b: Bench) {
  const t = lines(b), have = { order: [read(t.order)], label: [read(t.label)], chart: [read(t.chart)] }, r = matchRow(have);
  const pair = (s: "label" | "chart"): State => { const l = pairUp(have.order[0]!, have[s][0]!).map(([, p]) => p.state); return l.includes("mismatch") ? "mismatch" : l.includes("ask") ? "ask" : "agree"; };
  return { lines: t, state: r.state, says: r.findings.map((f) => f.say), label: pair("label"), chart: pair("chart") };
}

/** Pairs of lines for the website, each judged by the engine when the page is made. */
export const SAME_OR_NOT: { a: string; b: string; why: string }[] = [
  { a: "Keppra 500 mg PO BID", b: "Levetiracetam 500 mg, 1 tablet twice a day", why: "Brand name, generic name, and Latin for twice a day." },
  { a: "Lamotrigine 100 mg twice daily", b: "Lamotrigine 25 mg tablet, take 4 tablets twice daily", why: "Four tablets of 25 mg make 100 mg." },
  { a: "Levothyroxine 0.05 mg every morning", b: "Levothyroxine 50 mcg every morning", why: "The same amount in another unit." },
  { a: "Hydroxyzine 25 mg three times daily", b: "Hydralazine 25 mg three times daily", why: "One is for itching or worry, the other for blood pressure." },
  { a: "Risperidone 1 mg QOD", b: "Risperidone 1 mg QD", why: "Every other day, against every day." },
  { a: "Depakote ER 500 mg at bedtime", b: "Depakote DR 500 mg at bedtime", why: "Two kinds of release. The pharmacist has to say." },
];
export const sameOrNot = () => SAME_OR_NOT.map((x) => { const l = pairUp(readLine(x.a), readLine(x.b)).map(([, p]) => p.state); return { ...x, state: (l.includes("mismatch") ? "mismatch" : l.includes("ask") ? "ask" : "agree") as State }; });
