import { describe, expect, it } from "vitest";
import { fromPage, guess, readRows, table } from "../../src/engine/intake.ts";
import { minuteAt, nextRound, readRounds, waitWords } from "../../src/engine/rounds.ts";
import { ZONES } from "../../src/product/types.ts";
import { matchRow } from "../../src/engine/match.ts";
import { readLine } from "../../src/engine/line.ts";

describe("a page of words", () => {
  it("joins a label that runs over three lines, and leaves the address out", () => {
    const r = fromPage("EXAMPLE CARE PHARMACY (555) 555-0142\nRX# 1002931  DR. EXAMPLE\nJORDAN SAMPLE\nLAMOTRIGINE 25 MG TABLET\nTAKE 4 TABLETS BY MOUTH TWICE\nDAILY\nCAUTION: FEDERAL LAW PROHIBITS TRANSFER");
    expect(r.lines).toEqual(["LAMOTRIGINE 25 MG TABLET TAKE 4 TABLETS BY MOUTH TWICE DAILY"]); expect(r.skipped).toContain("JORDAN SAMPLE");
    expect(matchRow({ order: [readLine("Lamotrigine 100 mg PO BID")], label: [readLine(r.lines[0]!)], chart: [readLine("Lamictal 100 mg by mouth twice daily")] }).state).toBe("agree");
  });
  it("joins directions printed above the medicine, for one label and for two on a page", () => {
    const one = "RX# 1002931  DR. EXAMPLE\nTAKE 4 TABLETS BY MOUTH TWICE\nDAILY\nLAMOTRIGINE 25 MG TABLET\nQTY 120", two = "TAKE ONE TABLET BY MOUTH AT BEDTIME\nSERTRALINE 50 MG TABLET";
    expect(fromPage(one).lines).toEqual(["LAMOTRIGINE 25 MG TABLET. TAKE 4 TABLETS BY MOUTH TWICE DAILY QTY 120"]);
    const l = fromPage(`${one}\n${two}`).lines.map(readLine); expect(l).toHaveLength(2);
    for (const [i, o] of ["Lamotrigine 100 mg PO BID", "Sertraline 50 mg PO QHS"].entries()) expect(matchRow({ order: [readLine(o)], label: [l[i]!], chart: [readLine(o)] }).state).toBe("agree");
  });
  it("never gives one medicine the directions of another whose name wasn't read", () => {
    const r = fromPage("TAKE 4 TABLETS BY MOUTH TWICE DAILY\nSERTRALINE 50 MG TABLET\nTAKE 1 TABLET BY MOUTH AT BEDTIME");
    expect(r.lines).toEqual(["SERTRALINE 50 MG TABLET TAKE 1 TABLET BY MOUTH AT BEDTIME"]); expect(r.skipped).toContain("TAKE 4 TABLETS BY MOUTH TWICE DAILY");
  });
  it("takes one line for each order, stop orders too", () => expect(fromPage("Physician order\nPatient: Riley E.\n1. Depakote ER 500 mg PO QHS\n2. Discontinue Seroquel\nSignature: Dr. Example").lines).toHaveLength(2));
  it("keeps a medicine it doesn't know, when a dose stands beside it", () => expect(fromPage("Zorbulane 5 mg daily").lines).toEqual(["Zorbulane 5 mg daily"]));
});
describe("a list from another system", () => {
  it("finds the columns and writes each row as one line", () => {
    const t = table('Individual Name,Medication,Strength,Dose,Route,Frequency,Times\n"Sample, Jordan",Lamotrigine,25 mg,4 tablets,by mouth,twice daily,8am 8pm\n,Aspirin,81 mg,,,daily,'), r = readRows(t, guess(t[0]!));
    expect(r).toEqual({ good: [{ person: "Sample, Jordan", text: "Lamotrigine 25 mg, give 4 tablets by mouth twice daily 8am 8pm" }], bad: [{ line: 3, what: "no person" }] });
    expect(matchRow({ order: [readLine("Lamotrigine 100 mg PO BID")], label: [], chart: [readLine(r.good[0]!.text)] }, ["label"]).state).toBe("agree");
  });
  it.each([[","], ["\t"], [";"], ["|"]])("reads a file split by %j", (s) => expect(table(["Resident", "Drug"].join(s) + "\r\n" + ["A", "Keppra 500 mg bid"].join(s))).toEqual([["Resident", "Drug"], ["A", "Keppra 500 mg bid"]]));
});
describe("medication rounds", () => {
  it("counts to the next one, over midnight too", () => { expect(nextRound(["17:00", "08:00"], 14 * 60 + 5)).toEqual({ clock: "17:00", wait: 175 }); expect(nextRound(["08:00", "17:00"], 23 * 60)).toEqual({ clock: "08:00", wait: 540 }); expect(waitWords(175)).toBe("2 h 55 min"); });
  it("reads hours as people write them", () => { expect(readRounds("8 am, 12pm and 20:00")).toEqual(["08:00", "12:00", "20:00"]); expect(readRounds("after lunch")).toBeNull(); expect(readRounds("25:00")).toBeNull(); });
  // 17:00 UTC on 15 January, when no state is on summer time.
  it.each([["America/New_York", 12], ["America/Chicago", 11], ["America/Denver", 10], ["America/Phoenix", 10], ["America/Los_Angeles", 9], ["America/Anchorage", 8], ["Pacific/Honolulu", 7]])("knows the hour in %s", (zone, hour) => { expect(Object.keys(ZONES)).toContain(zone); expect(minuteAt(zone, new Date("2026-01-15T17:00:00Z"))).toBe(hour * 60); });
});
