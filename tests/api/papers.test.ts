import { describe, expect, it, test } from "vitest";
import { ZONES } from "@/product/types";
import { Browser, join, lastMail, pdf, type Person, signUp, upload } from "./helpers";

type C = { key: string; name: string; state: string; box: string; print: string; findings: { say: string }[]; lines: Record<string, { id: string; text: string }[]> };
type S = { print: string; cards: C[]; signed: { id: string } | null; missing: string[] };
const home = async (p: Person, x = {}) => (await p.ok("POST", "/api/homes", { name: "Sample House", ...x })).home.id as string;
const person = async (p: Person, homeId: string, name = "Jordan S.") => (await p.ok("POST", "/api/people", { homeId, name })).person.id as string;
const add = (p: Person, id: string, source: string, lines: string[], x = {}) => p.ok("POST", `/api/people/${id}/entries`, { source, lines, ...x });
const see = (p: Browser, id: string) => p.ok("GET", `/api/people/${id}`) as Promise<S>;
const three = async (p: Person, id: string, order: string, label = order, chart = order) => { await add(p, id, "order", [order]); await add(p, id, "label", [label]); await add(p, id, "chart", [chart]); };

test("a new order brings up the difference, and the check can be signed once it is fixed", async () => {
  const p = await signUp(), id = await person(p, await home(p)); await three(p, id, "Lamotrigine 25 mg twice daily", "Lamotrigine 25 mg tablet. Take 1 tablet twice daily", "Lamictal 25 mg twice daily 8am 8pm");
  let s = await see(p, id); expect(s.cards.map((c) => c.box)).toEqual(["agree"]);
  await p.ok("POST", `/api/people/${id}/sheets`, { print: s.print }); expect((await see(p, id)).signed).toBeTruthy();
  expect((await add(p, id, "order", ["Lamotrigine 100 mg PO BID"])).replaced).toBe(1);
  s = await see(p, id); expect([s.signed, s.cards[0]!.box, s.cards[0]!.findings.length]).toEqual([null, "settle", 2]);
  expect((await p.post(`/api/people/${id}/sheets`, { print: s.print })).status).toBe(409);
  await add(p, id, "label", ["Lamotrigine 25 mg tablet. Take 4 tablets twice daily"]); s = await see(p, id); expect(s.cards[0]!.findings.map((f) => f.say)).toEqual(["The order and the chart: 100 mg is not 25 mg."]);
  await p.ok("PATCH", `/api/entries/${s.cards[0]!.lines.chart![0]!.id}`, { do: "fix", text: "Lamictal 100 mg twice daily 8am 8pm" });
  s = await see(p, id); expect(s.cards[0]!.box).toBe("agree"); const { sheet } = await p.ok("POST", `/api/people/${id}/sheets`, { print: s.print });
  const file = await p.get(`/api/sheets/${sheet.id}`); expect(file.headers.get("content-type")).toBe("application/pdf"); expect(Buffer.from(await file.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
});
test("nothing can be signed until all three papers are here", async () => {
  const p = await signUp(), id = await person(p, await home(p)), none = await see(p, id); expect((await p.post(`/api/people/${id}/sheets`, { print: none.print })).status).toBe(409);
  await add(p, id, "order", ["Aspirin 81 mg daily"]); await add(p, id, "chart", ["Aspirin 81 mg daily"]); const s = await see(p, id); expect([s.cards[0]!.box, s.missing]).toEqual(["agree", ["label"]]);
  expect((await (await p.post(`/api/people/${id}/sheets`, { print: s.print })).json()).error).toContain("All three papers");
});
describe("each way to settle a difference", () => {
  it.each([["pharmacy", "waiting"], ["prescriber", "waiting"], ["fine", "done"]])("%s", async (how, box) => {
    const p = await signUp(), id = await person(p, await home(p)); await three(p, id, "Keppra 500 mg twice daily", "Keppra 500 mg daily"); let s = await see(p, id); const c = s.cards[0]!; expect(c.box).toBe("settle");
    if (how === "fine") expect((await p.post(`/api/people/${id}/decisions`, { medicine: c.key, print: c.print, how })).status).toBe(400);
    const { decision } = await p.ok("POST", `/api/people/${id}/decisions`, { medicine: c.key, print: c.print, how, note: "Called them" }); s = await see(p, id); expect(s.cards[0]!.box).toBe(box);
    expect((await p.post(`/api/people/${id}/sheets`, { print: s.print })).status).toBe(how === "fine" ? 200 : 409);
    await p.ok("DELETE", `/api/decisions/${decision.id}`); expect((await see(p, id)).cards[0]!.box).toBe("settle"); expect((await p.call("DELETE", `/api/decisions/${decision.id}`)).status).toBe(409);
  });
  it("opens again when a paper changes", async () => {
    const p = await signUp(), id = await person(p, await home(p)); await three(p, id, "Keppra 500 mg twice daily", "Keppra 500 mg daily"); const c = (await see(p, id)).cards[0]!;
    await p.ok("POST", `/api/people/${id}/decisions`, { medicine: c.key, print: c.print, how: "fine", note: "Checked" }); await add(p, id, "label", ["Keppra 250 mg daily"]); expect((await see(p, id)).cards[0]!.box).toBe("settle");
    expect((await p.post(`/api/people/${id}/decisions`, { medicine: c.key, print: c.print, how: "fine", note: "Old page" })).status).toBe(409);
  });
});
test("each paper can be a photo, and each way of adding does what it says", async () => {
  const p = await signUp(), id = await person(p, await home(p));
  for (const source of ["order", "label", "chart"]) {
    const { file } = await p.ok("POST", "/api/files", upload("paper.pdf", pdf)); await add(p, id, source, ["Aspirin 81 mg daily", "Zoloft 50 mg daily"], { fileId: file.id });
    await add(p, id, source, ["Aspirin 162 mg daily"]); const n = async () => (await see(p, id)).cards.flatMap((c) => c.lines[source]!).map((l) => l.text).sort(); expect(await n()).toEqual(["Aspirin 162 mg daily", "Zoloft 50 mg daily"]);
    await add(p, id, source, ["Aspirin 81 mg daily"], { mode: "beside" }); expect(await n()).toHaveLength(3); await add(p, id, source, ["Zoloft 50 mg daily"], { mode: "all" }); expect(await n()).toEqual(["Zoloft 50 mg daily"]);
  }
  expect((await p.post(`/api/people/${id}/entries`, { source: "order", lines: ["Aspirin 81 mg daily"], fileId: "someone-elses" })).status).toBe(404);
});
test("a line can be taken out of use and put back, and a stop order alone needs nothing", async () => {
  const p = await signUp(), id = await person(p, await home(p)); await three(p, id, "Seroquel 50 mg at bedtime"); await add(p, id, "order", ["Discontinue Seroquel"]); let s = await see(p, id); expect(s.cards[0]!.box).toBe("settle");
  const { label, chart } = s.cards[0]!.lines; for (const l of [...label!, ...chart!]) await p.ok("PATCH", `/api/entries/${l.id}`, { do: "end" }); s = await see(p, id); expect(s.cards[0]!.box).toBe("stopped");
  await p.ok("PATCH", `/api/entries/${chart![0]!.id}`, { do: "back" }); expect((await see(p, id)).cards[0]!.findings[0]!.say).toContain("still on the chart");
});
test("a list for a whole home adds people and compares each kind of paper", async () => {
  for (const source of ["order", "label", "chart"]) {
    const p = await signUp(), h = await home(p), id = await person(p, h); for (const x of ["order", "label", "chart"].filter((x) => x !== source)) await add(p, id, x, ["Keppra 500 mg twice daily"]);
    const out = await p.ok("POST", `/api/homes/${h}/lists`, { source, name: "list.csv", rows: [{ person: "jordan s.", text: "Keppra 750 mg twice daily" }, { person: "New One", text: "Aspirin 81 mg daily" }] }); expect(out).toMatchObject({ people: 2, lines: 2, added: ["New One"], settle: 1 });
  }
});
test("every time zone on the form is taken, and rounds must be hours", async () => {
  const p = await signUp(), { home: h } = await p.ok("POST", "/api/homes", { name: "One" }); for (const zone of Object.keys(ZONES)) { await p.ok("PATCH", `/api/homes/${h.id}`, { name: "One", zone }); const id = await person(p, h.id, zone); await add(p, id, "order", ["Aspirin 81 mg daily"]); expect((await see(p, id)).cards[0]).toMatchObject({ next: { clock: expect.any(String) } }); }
  expect((await p.post("/api/homes", { name: "Two", rounds: "after lunch" })).status).toBe(400); expect((await p.post("/api/homes", { name: "Two", zone: "Mars" })).status).toBe(400); expect((await p.post("/api/homes", { name: "ONE" })).status).toBe(409);
});
test("staff add papers, only signers settle and sign, and the message names nobody", async () => {
  const o = await signUp(), m = await join(o), id = await person(o, await home(o)); await o.ok("PUT", "/api/signers", { userId: o.userId, sign: true, told: true });
  await three(m, id, "Risperidone 1 mg twice daily", "Risperidone 1 mg twice daily", "Risperdal 1 mg daily"); const mail = lastMail(o.email)!; expect(mail.subject).toBe("Papers to compare at Sample House"); expect(mail.body).not.toMatch(/jordan|risper|1 mg/i);
  const c = (await see(m, id)).cards[0]!, body = { medicine: c.key, print: c.print, how: "fine", note: "Checked" }; expect((await m.post(`/api/people/${id}/decisions`, body)).status).toBe(403); expect((await m.call("PUT", "/api/signers", { userId: m.userId, sign: true, told: false })).status).toBe(403);
  await o.ok("PUT", "/api/signers", { userId: m.userId, sign: true, told: false }); expect((await m.post(`/api/people/${id}/decisions`, body)).status).toBe(200); expect((await m.post(`/api/people/${id}/sheets`, { print: (await see(m, id)).print })).status).toBe(200);
  await o.ok("PUT", "/api/signers", { userId: m.userId, sign: false, told: false }); expect((await m.call("DELETE", `/api/people/${id}`)).status).toBe(403);
});
test("the question can go to either of them, and the open list downloads", async () => {
  const p = await signUp(), id = await person(p, await home(p, { pharmacy: "Example Care Pharmacy" })); await three(p, id, "Keppra 500 mg twice daily", "Keppra 500 mg daily");
  for (const to of ["pharmacy", "prescriber"]) { const r = await p.get(`/api/people/${id}/question?medicine=levetiracetam&to=${to}`); expect(r.status).toBe(200); expect(decodeURIComponent(r.headers.get("content-disposition")!)).toContain(to); }
  expect((await p.get(`/api/people/${id}/question?medicine=aspirin`)).status).toBe(404); expect(await (await p.get("/api/todo")).text()).toContain("Sample House,Jordan S.,levetiracetam,Not settled");
});
test("the sample fills every pile, and holds a signed check and a paper to open", async () => {
  const p = new Browser(); await p.ok("POST", "/api/sample"); const { homes } = await p.ok("GET", "/api/homes"), sheets: S[] = []; expect(homes).toHaveLength(3);
  for (const h of homes) for (const x of (await p.ok("GET", `/api/homes/${h.id}`)).people) sheets.push(await see(p, x.id));
  const at = sheets.flatMap((s) => s.cards.map((c) => c.box)); expect(Object.fromEntries(["settle", "waiting", "done", "agree"].map((b) => [b, at.filter((x) => x === b).length]))).toEqual({ settle: 5, waiting: 1, done: 1, agree: 10 });
  expect(sheets.filter((s) => s.signed)).toHaveLength(2); expect(sheets.every((s) => s.cards.length)).toBe(true);
});

describe("a stop order for a name we don't know", () => {
  const d = "10 mg by mouth daily", start = async () => { const p = await signUp(), id = await person(p, await home(p)); for (const s of ["order", "label", "chart"]) await add(p, id, s, [`Samplatine ${d}`, `Lisinopril ${d}`]); return { p, id, get: async () => Object.fromEntries((await see(p, id)).cards.map((c) => [c.name, c])) as Record<string, C> }; };
  it("takes the place of the old order, blocks the signature, and ends under Stopped", async () => {
    const { p, id, get } = await start(); expect(Object.values(await get()).map((c) => c.box)).toEqual(["agree", "agree"]);
    expect((await add(p, id, "order", ["Discontinue Samplatine"])).replaced).toBe(1);
    let c = await get(); expect(Object.keys(c).sort()).toEqual(["lisinopril", "samplatine"]); expect(c.samplatine!.box).toBe("settle"); expect(c.samplatine!.findings.map((f) => f.say)).toContain("The order says stop, and it is still on the chart."); expect(c.lisinopril!.box).toBe("agree");
    expect((await p.post(`/api/people/${id}/sheets`, { print: (await see(p, id)).print })).status).toBe(409);
    for (const s of ["label", "chart"]) await p.ok("PATCH", `/api/entries/${(await get()).samplatine!.lines[s]![0]!.id}`, { do: "end" });
    c = await get(); expect([c.samplatine!.box, c.lisinopril!.box]).toEqual(["stopped", "agree"]); await p.ok("POST", `/api/people/${id}/sheets`, { print: (await see(p, id)).print });
  });
  it("leaves nothing green until the line says which one", async () => {
    const { p, id, get } = await start(); await add(p, id, "order", ["Stop Otherbrand"]); let c = await get(); expect(Object.values(c).map((x) => x.box)).toEqual(["settle", "settle", "settle"]);
    await p.ok("PATCH", `/api/entries/${c.otherbrand!.lines.order![0]!.id}`, { do: "fix", text: "Stop Lisinopril" }); c = await get(); expect(Object.keys(c).sort()).toEqual(["lisinopril", "samplatine"]); expect([c.lisinopril!.box, c.samplatine!.box]).toEqual(["settle", "agree"]);
  });
  it("keeps the status another system gave it, from the list to the signature", async () => {
    const { p, id, get } = await start(), homeId = (await p.ok("GET", `/api/people/${id}`)).person.home_id, send = (text: string) => p.ok("POST", `/api/homes/${homeId}/lists`, { name: "chart.csv", source: "chart", mode: "change", rows: [{ person: "Jordan S.", text }] }), was = (await get()).samplatine!.lines.chart[0].text as string;
    for (const status of ["Discontinued", "On hold", "Pending", "empty"]) { await send(`${was}, status: ${status}`); const c = (await get()).samplatine!; expect(c.box, status).toBe("settle"); expect(c.lines.chart[0].text).toContain(status); }
    await send(`${was}, status: Active`); expect((await get()).samplatine!.box).toBe("agree");
    await send(`${was}, status: Active, ends: 1/1/2020`); expect((await get()).samplatine!.box).toBe("settle");
  });
  it("counts in a list for the whole home too", async () => { const { p, id, get } = await start(), homeId = (await p.ok("GET", `/api/people/${id}`)).person.home_id; await p.ok("POST", `/api/homes/${homeId}/lists`, { name: "orders.csv", source: "order", mode: "change", rows: [{ person: "Jordan S.", text: "Samplatine discontinued" }] }); expect((await get()).samplatine!.box).toBe("settle"); });
});
