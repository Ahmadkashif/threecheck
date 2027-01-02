import { describe, expect, it } from "vitest";
import { fromPage, guess, readRows, table, unread } from "../../src/engine/intake.ts";
import { readLine } from "../../src/engine/line.ts";
import { matchPerson, type Source } from "../../src/engine/match.ts";
import { dayOf, statusOf } from "../../src/engine/status.ts";

const D = "10 mg by mouth daily", TODAY = "2027-01-02", HEAD = "Resident,Medication,Strength,Route,Frequency";
const rows = (head: string, ...values: string[]) => { const t = table([`${HEAD},${head}`, ...values.map((v) => `Jordan S.,Samplatine,10 mg,by mouth,daily,${v}`)].join("\n")); return readRows(t, guess(t[0]!)).good.map((r) => r.text); };
/** The list stands for one paper. The other two say the medicine is given. */
const against = (source: Source, text: string[]) => { const o = [readLine(`Samplatine ${D}`)], all = { order: o, label: o, chart: o, [source]: text.map(readLine) }; return matchPerson(all, { today: TODAY })[0]!; };
const state = (source: Source, head: string, ...values: string[]) => against(source, rows(head, ...values)).state;

describe("a status column", () => {
  const on: Source[] = ["chart", "label", "order"];
  it.each(["Active", "ACTIVE", "Current", "Ongoing", "Continued", "Active 12/1/2026"])("%s is in use", (v) => { for (const s of on) expect(state(s, "Status", v), s).toBe("agree"); });
  it.each(["Discontinued", "DISCONTINUED", "D/C", "D/C'd", "DC'd", "D.C.", "Inactive", "In-active", "Stopped", "Expired", "Completed", "Cancelled", "Not active", "Discontinued 12/28/2026", "discontinued on 2026-12-28", "No longer active"])("%s is stopped", (v) => { for (const s of on) expect(state(s, "Status", v), s).toBe("mismatch"); });
  it.each(["On Hold", "on-hold", "HOLD", "Held", "ON_HOLD", "Suspended", "On hold until 1/9/2027"])("%s is on hold", (v) => { for (const s of on) { const r = against(s, rows("Status", v)); expect(r.state, s).toBe("mismatch"); expect(r.have[s][0]!.hold).toBe(true); } });
  it.each(["Pending", "New", "A", "D", "Unverified", "Active - pending review", "Active until 1/1/2027", "Entered in error", "3", "Draft", "N/A", "", "Yes", "Not discontinued", "Actve", "activ / dc"])("%j is asked about, never taken as in use", (v) => { for (const s of on) { const r = against(s, rows("Status", v)); expect(r.state, s).toBe("ask"); expect(r.findings.map((f) => f.say).join()).toMatch(/status is/); } });
  it("knows no word twice, and nothing by chance", () => expect(["act", "hol", "stat", "disc", "stopgap"].map(statusOf)).toEqual([null, null, null, null, null]));
  it.each([["Active", "Yes", "agree"], ["Active?", "N", "mismatch"], ["Is Active", "FALSE", "mismatch"], ["Discontinued", "No", "agree"], ["Discontinued", "Yes", "mismatch"], ["Discontinued", "X", "mismatch"], ["Discontinued", "12/28/2026", "mismatch"], ["On hold", "Yes", "mismatch"], ["On hold", "No", "agree"], ["Discontinued", "", "ask"]] as const)("a column called %s with %j", (head, v, want) => expect(state("chart", head, v)).toBe(want));
  it("reads a second status column too, and the one that stops counts", () => { expect(state("chart", "Status,On hold", "Active,Yes")).toBe("mismatch"); expect(state("chart", "Status,Discontinued", "Active,Yes")).toBe("mismatch"); expect(state("chart", "Status,On hold", "Active,No")).toBe("agree"); expect(state("chart", "Status,On hold", "Active,")).toBe("agree"); });
  it("finds the columns under other names, and leaves other kinds of status alone", () => {
    for (const h of ["Status", "Order Status", "Medication Status", "med_status", "Rx Status", "Active"]) expect(guess(["Resident", h, "Medication"]), h).toMatchObject({ person: 0, status: 1, medicine: 2 });
    for (const h of ["Code Status", "Marital Status", "Resident Status", "Refill Status", "Status Date", "Active Ingredient"]) expect(guess(["Name", h, "Drug"]).status, h).toBeUndefined();
  });
  it("names the columns that nobody reads", () => { const h = ["Resident", "Medication", "Status", "On Hold", "Prescriber"]; expect(unread(h, guess(h))).toEqual(["Prescriber"]); expect(unread(h, { person: 0, medicine: 1 })).toEqual(["Status", "On Hold", "Prescriber"]); });
  it("sees a stopped medicine when only the chart is here with a label", () => expect(matchPerson({ order: [], label: [readLine(`Samplatine ${D}`)], chart: rows("Status", "Discontinued").map(readLine) })[0]!.state).toBe("mismatch"));
  it("asks which one is old when the list has both the stopped and the new one", () => expect(state("chart", "Status", "Discontinued", "Active")).toBe("mismatch"));
  it("agrees when all three say stopped", () => { const l = rows("Status", "Discontinued").map(readLine); expect(matchPerson({ order: l, label: [], chart: l }, { today: TODAY })[0]!.state).toBe("agree"); });
  it("doubts a row that says both", () => expect(against("chart", ["Samplatine 10 mg daily, discontinued, status: Active"]).state).toBe("ask"));
});

describe("the day it ends", () => {
  const ends = (v: string) => readLine(rows("Status,End Date", `Active,${v}`)[0]!);
  it.each([["12/3/2026", "2026-12-03"], ["2026-12-03", "2026-12-03"], ["12/3/26", "2026-12-03"], ["2026-12-03T00:00:00", "2026-12-03"], ["12/3/2026 12:00 AM", "2026-12-03"], ['"Dec 3, 2026"', "2026-12-03"], ["03-Dec-2026", "2026-12-03"]])("reads %s", (v, want) => expect(ends(v).end).toBe(want));
  it.each(["", "None", "N/A", "Ongoing", "--"])("%j is no end", (v) => expect(ends(v)).toMatchObject({ end: null, conflicts: [] }));
  it.each(["13/40/2026", "2/30/2026", "28/12/2026", "soon", "12/2026", "0/0/0000"])("%s is asked about", (v) => { expect(dayOf(v)).toBeNull(); expect(against("chart", rows("End Date", v)).state).toBe("ask"); });
  it("is a fault once it has passed, a question before, and compares with the order", () => {
    expect(state("chart", "Status,End Date", "Active,1/1/2027")).toBe("mismatch"); expect(state("chart", "Status,End Date", "Active,1/2/2027")).toBe("ask");
    const l = rows("Status,End Date", "Active,1/2/2027").map(readLine); expect(matchPerson({ order: l, label: l, chart: l }, { today: TODAY })[0]!.state).toBe("agree"); expect(matchPerson({ order: l, label: l, chart: l }, { today: "2027-01-03" })[0]!.state).toBe("mismatch");
  });
  it("asks when it is marked stopped and the day is still to come", () => { const l = rows("Status,Discontinue Date", "Discontinued,1/9/2027").map(readLine), r = (today: string) => matchPerson({ order: l, label: [], chart: l }, { today })[0]!.state; expect([r(TODAY), r("2027-01-09"), r("2027-01-10")]).toEqual(["ask", "agree", "agree"]); });
  it("asks when the row gives two days", () => expect(readLine("Samplatine 10 mg daily until 1/5/2027, ends: 1/9/2027").conflicts.join()).toContain("two days"));
  it.each(["End Date", "Stop Date", "D/C Date", "Discontinued On", "Order End Date", "discontinue_date", "Date Discontinued", "Ends"])("finds the column %s", (h) => expect(guess(["Resident", "Medication", "Status", h])).toMatchObject({ status: 2, ends: 3 }));
});

describe("a status on a typed or printed page", () => {
  it.each([["Discontinued", "stop"], ["On hold", "hold"]] as const)("%s, beside the medicine and under it", (v, k) => { for (const t of [`Samplatine ${D} Status: ${v}`, `Samplatine ${D}, status: ${v}`, `Samplatine ${D}\nStatus: ${v}`]) { const l = fromPage(t).lines; expect(l, t).toHaveLength(1); expect(readLine(l[0]!)[k], t).toBe(true); expect(readLine(l[0]!).name).toBe("samplatine"); } });
  it("asks about one it doesn't know, and keeps one that is active", () => { const at = (v: string) => against("chart", fromPage(`Samplatine ${D}\nStatus: ${v}\nStop date: 1/9/2027`).lines); expect(at("Pending").findings.map((f) => f.say).join()).toContain("Pending"); expect(at("Active").have.chart[0]).toMatchObject({ stop: false, end: "2027-01-09" }); });
  it("doesn't give a status printed above a medicine to the one before", () => { const l = fromPage(`Status: Active\nSamplatine ${D}\nStatus: Discontinued\nLisinopril ${D}`).lines.map(readLine); expect(l.filter((x) => x.name).map((x) => [x.name, x.stop])).toEqual([["samplatine", false], ["lisinopril", false]]); expect(l.some((x) => !x.name && x.stop)).toBe(true); });
});
