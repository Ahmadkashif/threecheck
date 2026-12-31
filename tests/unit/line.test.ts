import { describe, expect, it } from "vitest";
import { doseWords, matchPerson, matchRow, oftenWords } from "../../src/engine/match.ts";
import { readLine, splitLines } from "../../src/engine/line.ts";

const row = (order: string | string[], label: string | string[], chart: string | string[]) => { const l = (x: string | string[]) => [x].flat().filter(Boolean).map(readLine); return matchRow({ order: l(order), label: l(label), chart: l(chart) }); };
const says = (r: { findings: { say: string }[] }) => r.findings.map((f) => f.say).join(" ");

describe("reading one line", () => {
  it.each([
    ["Lamotrigine 100 mg PO BID", "lamotrigine", "100 mg", "twice a day"],
    ["Lamotrigine 25 mg tab, take 4 tabs by mouth twice daily", "lamotrigine", "100 mg (4 tablets)", "twice a day"],
    ["Synthroid 125 mcg p.o. everyday", "levothyroxine", "0.125 mg", "once a day"],
    ["Zanaflex 4-mg tablet, one-half tablet daily", "tizanidine", "2 mg (0.5 tablet)", "once a day"],
    ["Reglan 10 mg before meals and at bedtime", "metoclopramide", "10 mg", "4 times a day"],
    ["Bactrim 32 mg by mouth twice a day on Friday, Saturday, and Sunday", "sulfamethoxazole trimethoprim", "32 mg", "twice on Fri, Sat, Sun"],
  ])("%s", (text, key, dose, often) => { const l = readLine(text); expect([l.key, doseWords(l.steps[0]!), oftenWords(l.steps[0]!)]).toEqual([key, dose, often]); });
  it("says so when a number has no unit, and never guesses one", () => { expect(readLine("Lantus 10 daily").steps[0]!.mass?.unit ?? "?").toBe("?"); expect(row("Lantus 10 daily", "Lantus 10 units daily", "Lantus 10 units daily").state).not.toBe("agree"); });
  it("keeps the words it didn't understand", () => expect(readLine("Lipitor 10 mg daily with the blue cup").left).toContain("blue"));
  it("does not take 'I am' for the morning", () => expect(readLine("Plavix 75 mg which I am giving tonight").steps[0]!.when).not.toContain("morning"));
  it("splits a list into lines", () => expect(splitLines("1. Keppra 750 mg bid\n2. Colace 100 mg daily\n\n")).toHaveLength(2));
});

describe("three papers side by side", () => {
  it("agrees when the same dose is written three ways", () => expect(row("Lamotrigine 100 mg PO BID", "LAMOTRIGINE 25 MG TABLET. TAKE 4 TABLETS BY MOUTH TWICE DAILY", "Lamictal 100 mg by mouth twice daily 8am 8pm")).toMatchObject({ state: "agree", findings: [] }));
  it("finds the old dose left on the chart", () => { const r = row("Lamotrigine 100 mg PO BID", "LAMOTRIGINE 25 MG TABLET. TAKE 1 TABLET BY MOUTH TWICE DAILY", "Lamotrigine 25 mg by mouth twice daily"); expect(r.state).toBe("mismatch"); expect(says(r)).toContain("100 mg is not 25 mg"); });
  it.each([
    ["dose", "Keppra 750 mg bid", "Keppra 500 mg bid"], ["often", "Keppra 750 mg bid", "Keppra 750 mg daily"], ["medicine", "Hydralazine 25 mg tid", "Hydroxyzine 25 mg tid"], ["release", "Depakote ER 500 mg qhs", "Depakote DR 500 mg qhs"],
    ["needed", "Lorazepam 0.5 mg po bid prn anxiety", "Lorazepam 0.5 mg po bid"], ["route", "Ofloxacin 1 drop left ear bid", "Ofloxacin 1 drop left eye bid"], ["when", "Lasix 20 mg every morning", "Lasix 20 mg at bedtime"], ["length", "Amoxicillin 500 mg tid for 10 days", "Amoxicillin 500 mg tid for 7 days"], ["stop", "Discontinue Seroquel", "Seroquel 50 mg qhs"],
  ])("finds a change of %s", (part, order, chart) => { const l = (x: string) => [readLine(x)], r = matchRow({ order: l(order), label: part === "stop" ? [] : l(order), chart: l(chart) }), keyed = part === "medicine"; expect(r.state).toBe("mismatch"); expect(r.findings.some((f) => f.state === "mismatch" && (f.part === part || (keyed && f.part === "medicine")))).toBe(true); });
  it("asks, and never agrees, when it doesn't know the name", () => { const r = row("Zorbulane 5 mg daily", "Quantrex 5 mg daily", "Zorbulane 5 mg daily"); expect(r.state).toBe("ask"); expect(says(r)).toContain("Ask the pharmacist"); });
  it("asks when a word was left over", () => expect(row("Lipitor 10 mg daily with the blue cup", "Lipitor 10 mg daily", "Lipitor 10 mg daily").state).toBe("ask"));
  it("asks when one names a long-acting kind and the other doesn't", () => expect(row("Wellbutrin XL 300 mg daily", "Bupropion 300 mg daily", "Wellbutrin XL 300 mg daily").state).toBe("ask"));
  it("adds two blister cards for one medicine, and asks for a look", () => { const r = row("Lamotrigine 125 mg bid", ["Lamotrigine 100 mg bid", "Lamotrigine 25 mg bid"], "Lamotrigine 125 mg bid"); expect(r.state).toBe("ask"); expect(says(r)).toContain("added them together"); });
  it("lists a whole person, worst first, with what is missing", () => {
    const l = (...x: string[]) => x.map(readLine), rows = matchPerson({ order: l("Keppra 750 mg bid", "Colace 100 mg daily"), label: l("Levetiracetam 750 mg bid", "Docusate 100 mg daily", "Risperdal 1 mg qhs"), chart: l("Colace 100 mg daily", "Risperidone 1 mg qhs") });
    expect(rows.map((r) => [r.name, r.state])).toEqual([["levetiracetam", "mismatch"], ["risperidone", "mismatch"], ["docusate", "agree"]]); expect(says(rows[0]!)).toContain("isn't on the chart"); expect(says(rows[1]!)).toContain("no order");
  });
});
it("names the medicine that may have been sent by mistake", () => {
  const rows = matchPerson({ order: [readLine("Hydroxyzine 25 mg three times daily")], label: [readLine("HYDRALAZINE 25 MG TABLET. TAKE 1 TABLET THREE TIMES DAILY")], chart: [readLine("Hydroxyzine 25 mg three times daily")] });
  expect(rows).toHaveLength(2); expect(rows.find((r) => r.key === "hydroxyzine")!.findings[0]!.say).toContain("The label has hydralazine at this dose"); expect(rows.every((r) => r.state === "mismatch")).toBe(true);
});
