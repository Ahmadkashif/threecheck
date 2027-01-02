import { describe, expect, it } from "vitest";
import { fromPage } from "../../src/engine/intake.ts";
import { readLine } from "../../src/engine/line.ts";
import { doseWords, matchPerson, type Row } from "../../src/engine/match.ts";

const l = (x: string[]) => x.map(readLine), D = "10 mg by mouth daily";
/** Everything agrees on these medicines, then the order says something more. */
const after = (say: string | string[], meds = ["Samplatine", "Lisinopril", "Examplium"], opt = {}) => { const all = meds.map((m) => `${m} ${D}`); return matchPerson({ order: l([...all, ...[say].flat()]), label: l(all), chart: l(all) }, opt); };
/** The same, with the new order in place of the old one, as the app does it. */
const instead = (say: string, med: string, others = ["Lisinopril"]) => { const all = [med, ...others].map((m) => `${m} ${D}`); return matchPerson({ order: l([...all.slice(1), say]), label: l(all), chart: l(all) }); };
const at = (rows: Row[], key: string) => rows.find((r) => r.name.toLowerCase().includes(key))!;
const says = (r: Row) => r.findings.map((f) => f.say).join(" ");

const STOPS = (x: string) => [`Discontinue ${x}`, `Stop ${x}`, `${x}: discontinue`, `D/C ${x} 10 mg`, `Discontinue ${x} 10 mg at bedtime`, `dc ${x}`, `DC'd ${x}`, `D/C’d ${x}`, `d/c ${x} 10 mg po daily`, `${x} 10 mg daily - stop`, `${x} discontinued`, `${x} has been stopped`, `${x} 10 mg daily: D/C`, `Patient to stop ${x} today`, `Please discontinue the ${x}`, `Stop giving ${x}`, `Per Dr. Example, stop ${x} due to rash`, `${x} no longer needed`, `Do not give ${x}`, `Cancel ${x}`, `STOP ORDER: ${x}`, `New order: discontinue ${x} effective 1/2/2027`, `Stop on 1/2/2027: ${x}`, `Stop the ${x} tablets`, `Cease ${x}.`, `Discontinuing ${x}`];

describe("a stop order, whether or not the name is known", () => {
  for (const x of ["Samplatine", "Cetirizine", "Zyrtec"]) it.each(STOPS(x))("%s", (say) => {
    const key = x === "Zyrtec" ? "cetirizine" : x.toLowerCase(), rows = instead(say, x), r = at(rows, key);
    expect(rows).toHaveLength(2); expect(r.state).toBe("mismatch"); expect(says(r)).toContain("The order says stop, and it is still on the chart."); expect(at(rows, "lisinopril").state).toBe("agree");
  });
  it("is seen beside an old order that was not taken out", () => { const r = at(after("Stop Samplatine"), "samplatine"); expect(r.state).toBe("mismatch"); expect(says(r)).toContain("one entry that says stop"); });
  it("is seen when only the pharmacy's label is left", () => { const rows = matchPerson({ order: l(["Stop Samplatine"]), label: l([`Samplatine ${D}`]), chart: l([`Lisinopril ${D}`]) }); expect(says(at(rows, "samplatine"))).toContain("label is still here"); });
  it("is seen on the chart as well", () => { const r = at(matchPerson({ order: l([`Samplatine ${D}`]), label: l([`Samplatine ${D}`]), chart: l(["D/C Samplatine"]) }), "samplatine"); expect(r.state).toBe("mismatch"); });
});

describe("hold and changes of dose", () => {
  for (const x of ["Samplatine", "Cetirizine"]) {
    it.each([`Hold ${x}`, `${x} on hold`, `Withhold ${x} for 2 days`, `${x}: hold until Friday`, `Pause ${x}`, `Suspend ${x} for surgery`])("%s", (say) => { const r = at(instead(say, x), x.toLowerCase()); expect(r.state).toBe("mismatch"); expect(says(r)).toMatch(/says? hold/); });
    it.each([`Increase ${x} to 20 mg by mouth daily`, `Change ${x} from 10 mg to 20 mg daily`, `${x}: increase to 20 mg daily`, `Increase ${x} 10 mg to 20 mg daily`, `${x} 10 mg increased to 20 mg daily`, `${x} dose changed to 20 mg daily`, `Start ${x} 20 mg daily`, `New order: ${x} 20 mg daily`, `Change ${x} from 10 mg daily to 20 mg daily`])("%s", (say) => {
      const rows = instead(say, x), r = at(rows, x.toLowerCase()); expect(rows).toHaveLength(2); expect(doseWords(r.have.order[0]!.steps[0]!)).toBe("20 mg"); expect(says(r)).toContain("20 mg is not 10 mg"); expect(at(rows, "lisinopril").state).toBe("agree");
    });
    it.each([`Decrease ${x} by 5 mg`, `Taper off ${x}`, `Double the ${x}`])("%s has no dose to compare, so it asks", (say) => expect(at(instead(say, x), x.toLowerCase()).state).not.toBe("agree"));
  }
  it("agrees again when all three have the new dose", () => { const d = "20 mg by mouth daily", rows = matchPerson({ order: l([`Increase Samplatine to ${d}`]), label: l([`Samplatine ${d}`]), chart: l([`Samplatine ${d}`]) }); expect(rows.map((r) => [r.name, r.state])).toEqual([["samplatine", "agree"]]); });
});

describe("an order that can't be placed", () => {
  it.each(["Stop Smplatine", "D/C Samplatin 10 mg"])("%s is taken to the name it is close to", (say) => { const rows = after(say); expect(at(rows, "samplatine").state).toBe("ask"); expect(says(at(rows, "samplatine"))).toContain("may be about this one"); expect(at(rows, "lisinopril").state).toBe("agree"); });
  it("finds a name we know in a wrong spelling", () => { const rows = after("Stop Lisinoprl"); expect(at(rows, "lisinopril").findings.length).toBe(1); expect(rows.filter((r) => r.state === "agree").map((r) => r.name).sort()).toEqual(["examplium", "samplatine"]); });
  it.each(["Stop Otherbrand", "Discontinue", "D/C 10 mg at bedtime", "Stop all medications", "Hold Otherbrand", "Stop Otherbrand while on warfarin", "Increase Otherbrand to 20 mg daily", "Stop the blue one"])("%s leaves nothing green", (say) => { const rows = after(say); expect(rows.filter((r) => r.state === "agree").map((r) => r.name)).toEqual([]); expect(rows.length).toBeGreaterThanOrEqual(4); });
  it("a known medicine that isn't here can only be one with a name we don't know", () => expect(after("Stop Cetirizine").filter((r) => r.state === "agree").map((r) => r.name)).toEqual(["lisinopril"]));
  it("is settled when the medicine was here before and is gone", () => expect(after("Stop Otherbrand", undefined, { past: () => l(["Otherbrand 5 mg daily"]) }).every((r) => r.state === "agree")).toBe(true));
  it.each(["20 mg by mouth daily", "1/2/2027: 20 mg daily"])("a new dose with no name, %s, leaves nothing green", (say) => expect(after(say).filter((r) => r.state === "agree")).toEqual([]));
  it("finds the name behind other words", () => expect(at(after("Dr. Example: Samplatine 20 mg daily"), "samplatine").state).not.toBe("agree"));
  it("a new name close to one that is here asks about both", () => { const rows = after("Samplatin 20 mg daily"); expect(rows.filter((r) => r.state === "agree").map((r) => r.name).sort()).toEqual(["examplium", "lisinopril"]); });
});

describe("one line about more than one medicine", () => {
  it.each(["Stop Samplatine and Examplium", "Stop Samplatine, Examplium", "Stop Examplium, continue Samplatine 10 mg daily", "Change Samplatine to Examplium 5 mg daily", "Start Examplium 5 mg daily instead of Samplatine"])("%s", (say) => { const rows = after(say); expect([at(rows, "samplatine").state, at(rows, "examplium").state, at(rows, "lisinopril").state]).toEqual(["mismatch", "mismatch", "agree"]); });
  it.each(["Stop cetirizine and melatonin", "Continue melatonin, stop cetirizine", "Stop Samplatine, it interacts with melatonin", "Replace cetirizine with melatonin 5 mg"])("%s", (say) => expect(at(after(say, ["Cetirizine", "Melatonin", "Samplatine"]), "melatonin").state).toBe("mismatch"));
});

describe("words that only look like a stop order", () => {
  const same = (order: string, chart = `Samplatine ${D}`) => matchPerson({ order: l([order]), label: l([order]), chart: l([chart]) })[0]!;
  it.each([`Samplatine ${D} until discontinued`, `Samplatine ${D} until further notice`])("%s is given as before", (x) => expect(same(x).state).toBe("agree"));
  it.each([`Do not stop Samplatine ${D}`, `Samplatine ${D}, hold if SBP below 100`, `Samplatine ${D}, hold for SBP below 100`, `Samplatine ${D}. Stop if rash appears`, `Samplatine ${D} then stop`])("%s is asked about, and is not a stop", (x) => { const r = same(x); expect(r.state).toBe("ask"); expect(readLine(x)).toMatchObject({ stop: false, hold: false, act: "unclear" }); });
  it("reads 'for 7 days then stop' as a length", () => expect([readLine("Samplatine 10 mg daily for 7 days then stop"), readLine("Samplatine 10 mg daily, stop after 7 days")].map((x) => [x.stop, x.steps[0]!.days])).toEqual([[false, 7], [false, 7]]));
  it.each(["Nicotine patch 21 mg daily to stop smoking", "Samplatine 10 mg as needed for increased anxiety", "Samplatine 10 mg daily. Do not take with milk", "Samplatine 1 tablet, hold under the tongue"])("%s", (x) => expect(readLine(x).act).toBeNull());
});

describe("a last day", () => {
  const end = `Samplatine ${D} until 1/5/2027`, all = (o: string, c: string, today: string) => matchPerson({ order: l([o]), label: l([o]), chart: l([c]) }, { today })[0]!;
  it("asks when only one paper has it", () => expect(says(all(end, `Samplatine ${D}`, "2027-01-02"))).toContain("Only one of them says when it ends"));
  it("is fine through the last day, and not after it", () => expect(["2027-01-04", "2027-01-05", "2027-01-06"].map((d) => all(end, end, d).state)).toEqual(["agree", "agree", "mismatch"]));
});

it("keeps stop orders from a page, wherever the word stands", () => {
  const r = fromPage("Dr. Example, phone 555-0100\nSamplatine: discontinue\nPatient to stop Examplium today\nLisinopril 10 mg daily\nStop use and ask a doctor if rash appears\nDiscard after 1/2/2028"); expect(r.lines).toEqual(["Samplatine: discontinue", "Patient to stop Examplium today", "Lisinopril 10 mg daily"]); expect(r.skipped).toHaveLength(3);
});
