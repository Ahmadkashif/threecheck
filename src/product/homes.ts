import { createHash } from "node:crypto";
import { doseWords, matchPerson, oftenWords, type Row, type Source, SOURCES, whenWords } from "../engine/match.ts";
import { type Line, readLine } from "../engine/line.ts";
import { makePlacer } from "../engine/place.ts";
import { clockWords, dayAt, minuteAt, nextRound } from "../engine/rounds.ts";
import { db } from "../server/db.ts";
import { sendMail } from "../server/email.ts";
import { env } from "../server/env.ts";
import { Oops } from "../server/errors.ts";
import { getFile } from "../server/files.ts";
import { assertRoom } from "../server/plans.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Card, ChangeEntry, DecisionRow, EntryRow, HomeRow, Lists, NewDecision, NewEntries, NewHome, NewPerson, PersonRow, SheetRow } from "./types.ts";
import { many } from "./words.ts";

export type Desk = { id: string; userId: string | null; userName: string; role?: string; data: Scoped; record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void };
type Read = Pick<Desk, "id" | "data">;
const now = () => new Date().toISOString(), ALL = 1_000_000;

// The same words always read the same way, so each line is read once.
const seen = new Map<string, Line>();
export function read(text: string): Line { let l = seen.get(text); if (!l) { l = readLine(text); if (seen.size > 30_000) seen.clear(); seen.set(text, l); } return l; }

export const listHomes = (ws: Read) => ws.data.list<HomeRow>("home", { order: "name", limit: ALL });
export const getHome = (ws: Read, id: string) => ws.data.get<HomeRow>("home", id, "That home");
export const roundsOf = (h: HomeRow) => JSON.parse(h.rounds) as string[];
const taken = (ws: Read, name: string, but?: string) => { if (listHomes(ws).some((h) => h.id !== but && h.name.toLowerCase() === name.toLowerCase())) throw new Oops(409, "You already have a home with that name."); };
const homeColumns = (g: NewHome) => ({ name: g.name, zone: g.zone, rounds: g.rounds, pharmacy: g.pharmacy, pharmacy_fax: g.pharmacyFax });
export function addHome(ws: Desk, g: NewHome): HomeRow { taken(ws, g.name); assertRoom(ws.id, "homes"); const h = ws.data.insert<HomeRow>("home", homeColumns(g)); ws.record("home.added", h.name); return h; }
export function changeHome(ws: Desk, id: string, g: NewHome): HomeRow { const old = getHome(ws, id); taken(ws, g.name, id); const h = ws.data.update<HomeRow>("home", id, homeColumns(g)); ws.record("home.changed", h.name, { name: old.name, rounds: roundsOf(old) }, { name: h.name, rounds: g.rounds }); return h; }
export function removeHome(ws: Desk, id: string) { const h = ws.data.remove<HomeRow>("home", id, "That home"); ws.record("home.deleted", h.name); }

export const listPeople = (ws: Read, homeId?: string) => ws.data.list<PersonRow>("person", { order: "name", limit: ALL, ...(homeId ? { where: { home_id: homeId } } : {}) });
export const getPerson = (ws: Read, id: string) => ws.data.get<PersonRow>("person", id, "That person");
const known = (ws: Read, home: string, name: string, but?: string) => listPeople(ws, home).find((p) => p.id !== but && p.name.toLowerCase() === name.toLowerCase());
export function addPerson(ws: Desk, g: NewPerson): PersonRow {
  getHome(ws, g.homeId); if (known(ws, g.homeId, g.name)) throw new Oops(409, "Somebody in this home already has that name. Add an initial to tell them apart.");
  const p = ws.data.insert<PersonRow>("person", { home_id: g.homeId, name: g.name, prescriber: g.prescriber, prescriber_fax: g.prescriberFax }); ws.record("person.added", p.name); return p;
}
export function changePerson(ws: Desk, id: string, g: Partial<NewPerson> & Omit<NewPerson, "homeId">): PersonRow {
  const old = getPerson(ws, id), home = g.homeId ?? old.home_id; getHome(ws, home); if (known(ws, home, g.name, id)) throw new Oops(409, "Somebody in that home already has that name.");
  const p = ws.data.update<PersonRow>("person", id, { home_id: home, name: g.name, prescriber: g.prescriber, prescriber_fax: g.prescriberFax }); ws.record("person.changed", p.name); return p;
}
export function removePerson(ws: Desk, id: string) { const p = ws.data.remove<PersonRow>("person", id, "That person"); ws.record("person.deleted", p.name); return { homeId: p.home_id }; }

const hash = (s: string) => createHash("sha256").update(s).digest("base64url").slice(0, 24);
const inOrder = (rows: { text: string }[]) => rows.map((r) => r.text).sort();

function cardsFrom(entries: EntryRow[], decisions: DecisionRow[], home: HomeRow, at: number, today: string, past: () => Line[]): Card[] {
  const by = Object.fromEntries(SOURCES.map((s) => [s, entries.filter((e) => e.source === s)])) as Record<Source, EntryRow[]>;
  const lists = Object.fromEntries(SOURCES.map((s) => [s, by[s].map((e) => ({ ...read(e.text), id: e.id }))])) as Record<Source, (Line & { id: string })[]>, rounds = roundsOf(home);
  return matchPerson(lists, { today, past }).map((r: Row): Card => {
    const rows = Object.fromEntries(SOURCES.map((s) => [s, (r.have[s] as (Line & { id: string })[]).map((l) => by[s].find((e) => e.id === l.id)!)])) as Record<Source, EntryRow[]>;
    const lines = Object.fromEntries(SOURCES.map((s) => [s, rows[s].map((e) => { const l = read(e.text), j = (f: (x: Line["steps"][number]) => string) => [...new Set(l.steps.map(f))].join(", then "); return { id: e.id, text: e.text, file: e.file_id, at: e.created_at, by: e.by_name, dose: l.stop ? "Stop" : j(doseWords), often: l.stop ? "" : j(oftenWords), when: l.stop ? "" : j(whenWords), more: [l.release, l.route === "mouth" ? "by mouth" : l.route, l.prn ? `only when needed${l.reason ? ` for ${l.reason}` : ""}` : "", l.hold ? "on hold" : ""].filter(Boolean).join(", "), cautions: l.cautions }; })])) as Card["lines"];
    // The findings are part of it, so a better reader later on also opens the question again.
    const print = hash(JSON.stringify([SOURCES.map((s) => inOrder(rows[s])), r.state, r.findings.map((f) => f.say)])), decision = decisions.find((d) => d.medicine === r.key && d.print === print) ?? null;
    const ended = !lines.label.length && !lines.chart.length && rows.order.every((e) => read(e.text).stop) && !r.findings.some((f) => f.part === "stop"), clocks = r.have.chart.flatMap((l) => l.steps.flatMap((s) => s.clock)), prn = r.have.order.concat(r.have.chart).some((l) => l.prn);
    const box = ended ? "stopped" : r.state === "agree" ? "agree" : !decision ? "settle" : decision.how === "fine" ? "done" : "waiting";
    return { key: r.key, name: r.name, state: r.state, findings: r.findings, print, lines, decision, box, next: prn && !clocks.length ? null : nextRound(clocks.length ? clocks : rounds, at) };
  });
}

const ended = (ws: Read, personId: string) => ws.data.list<EntryRow>("entry", { where: { person_id: personId }, limit: ALL }).filter((e) => e.ended_at).map((e) => read(e.text));
export type Sheet = { person: PersonRow; home: HomeRow; cards: Card[]; print: string; signed: SheetRow | null; missing: Source[] };
/** Everything about these people, worked out from the lines as they stand now. */
export function sheets(ws: Read, { homeId, personId }: { homeId?: string; personId?: string } = {}): Sheet[] {
  const homes = new Map(listHomes(ws).map((h) => [h.id, h])), people = personId ? [getPerson(ws, personId)] : listPeople(ws, homeId), one = personId ? { where: { person_id: personId } } : {};
  const group = <T extends { person_id: string }>(rows: T[]) => { const m = new Map<string, T[]>(); for (const r of rows) { const l = m.get(r.person_id); if (l) l.push(r); else m.set(r.person_id, [r]); } return m; };
  const entries = group(ws.data.list<EntryRow>("entry", { limit: ALL, where: { ...one.where, ended_at: null } })), decisions = group(ws.data.list<DecisionRow>("decision", { desc: true, limit: ALL, where: { ...one.where, undone_at: null } }));
  const last = new Map((db().prepare(`select * from sheet where workspace_id = ? ${personId ? "and person_id = ?" : ""} order by created_at`).all(...(personId ? [ws.id, personId] : [ws.id])) as SheetRow[]).map((s) => [s.person_id, s]));
  return people.map((person) => {
    const home = homes.get(person.home_id)!, mine = entries.get(person.id) ?? [], cards = cardsFrom(mine, decisions.get(person.id) ?? [], home, minuteAt(home.zone), dayAt(home.zone), () => ended(ws, person.id)), print = hash(cards.map((c) => c.print).sort().join()), s = last.get(person.id);
    return { person, home, cards, print, signed: s && s.print === print ? s : null, missing: SOURCES.filter((x) => !mine.some((e) => e.source === x)) };
  });
}
export const sheetOf = (ws: Read, id: string) => sheets(ws, { personId: id })[0]!;
export const boxes = (s: Sheet[]) => { const t = { settle: 0, waiting: 0, done: 0, agree: 0, stopped: 0 }; for (const x of s) for (const c of x.cards) t[c.box]++; return t; };

/** Owners may sign, and so may anyone an owner has named. */
export const maySign = (ws: Desk) => ws.role === "owner" || !!db().prepare("select 1 from signer where workspace_id = ? and user_id = ? and sign = 1").get(ws.id, ws.userId);
const mustSign = (ws: Desk) => { if (!maySign(ws)) throw new Oops(403, "Only an owner, or someone an owner has allowed to sign, can do that. An owner can change it in Settings.", "not_signer"); };

/** Tells the nurse that something needs settling. No name, medicine or dose goes into the message. */
async function tell(ws: Desk, home: HomeRow, path: string, before: number, after: number) {
  if (after <= before) return 0;
  const to = db().prepare("select u.email from signer s join user u on u.id = s.user_id join member m on m.userId = s.user_id and m.organizationId = s.workspace_id where s.workspace_id = ? and s.told = 1").all(ws.id) as { email: string }[];
  const next = nextRound(roundsOf(home), minuteAt(home.zone));
  for (const t of to) await sendMail({ to: t.email, subject: `Papers to compare at ${home.name}`, text: `${ws.userName} added a paper at ${home.name}, and ${many(after, "medicine")} there now ${after === 1 ? "needs" : "need"} someone to look.${next ? ` The next medication round is at ${clockWords(next.clock)}.` : ""}\n\nOpen it here: ${env.appUrl}${path}\n\nThis message leaves out names and medicines on purpose.` });
  return to.length;
}
const end = (ws: Desk, ids: string[]) => { const t = now(); for (const id of ids) ws.data.update("entry", id, { ended_at: t }); };
function put(ws: Desk, personId: string, source: Source, lines: string[], mode: NewEntries["mode"], fileId: string | null) {
  const old = ws.data.list<EntryRow>("entry", { where: { person_id: personId, source, ended_at: null }, limit: ALL }), all = ws.data.list<EntryRow>("entry", { where: { person_id: personId, ended_at: null }, limit: ALL }), place = makePlacer([...all.map((e) => read(e.text)), ...lines.map(read)]), keys = new Set(lines.map((t) => place(read(t))));
  const gone = mode === "all" ? old : mode === "beside" ? [] : old.filter((e) => keys.has(place(read(e.text))));
  end(ws, gone.map((e) => e.id));
  for (const text of new Set(lines)) ws.data.insert("entry", { person_id: personId, source, text, file_id: fileId, by_name: ws.userName });
  return gone.length;
}
export async function addEntries(ws: Desk, personId: string, g: NewEntries) {
  const p = getPerson(ws, personId), home = getHome(ws, p.home_id); if (g.fileId) getFile(ws.id, g.fileId);
  const before = boxes([sheetOf(ws, personId)]).settle, replaced = db().transaction(() => { const n = put(ws, personId, g.source, g.lines, g.mode, g.fileId ?? null); ws.record(`${g.source}.added`, p.name, undefined, g.lines.join("\n")); return n; })();
  const s = sheetOf(ws, personId), told = await tell(ws, home, `/app/people/${personId}`, before, boxes([s]).settle);
  return { replaced, told, settle: boxes([s]).settle };
}
export function changeEntry(ws: Desk, id: string, g: ChangeEntry) {
  const e = ws.data.get<EntryRow>("entry", id, "That line"), p = getPerson(ws, e.person_id);
  if (g.do === "fix") { if (e.ended_at) throw new Oops(409, "That line is no longer in use. Put it back first."); return db().transaction(() => { end(ws, [id]); const n = ws.data.insert<EntryRow>("entry", { person_id: e.person_id, source: e.source, text: g.text, file_id: e.file_id, by_name: ws.userName }); ws.record("line.changed", p.name, e.text, g.text); return n; })(); }
  const row = ws.data.update<EntryRow>("entry", id, { ended_at: g.do === "end" ? now() : null }); ws.record(g.do === "end" ? "line.ended" : "line.back", p.name, e.text); return row;
}
export async function addLists(ws: Desk, homeId: string, g: Lists) {
  const home = getHome(ws, homeId), before = boxes(sheets(ws, { homeId })).settle, by = new Map<string, { name: string; lines: string[] }>();
  for (const r of g.rows) { const k = r.person.toLowerCase(), l = by.get(k); if (l) l.lines.push(r.text); else by.set(k, { name: r.person, lines: [r.text] }); }
  const out = db().transaction(() => {
    const added: string[] = [];
    for (const { name, lines } of by.values()) { let p = known(ws, homeId, name); if (!p) { p = addPerson(ws, { homeId, name, prescriber: "", prescriberFax: "" }); added.push(name); } put(ws, p.id, g.source, lines, g.mode, null); }
    ws.record(`list.${g.source}`, home.name, undefined, `${g.name}: ${many(g.rows.length, "line")}`); return { people: by.size, lines: g.rows.length, added };
  })();
  const settle = boxes(sheets(ws, { homeId })).settle; await tell(ws, home, `/app/homes/${homeId}`, before, settle); return { ...out, settle };
}

export function decide(ws: Desk, personId: string, g: NewDecision) {
  mustSign(ws); const s = sheetOf(ws, personId), c = s.cards.find((x) => x.key === g.medicine);
  if (!c || c.print !== g.print) throw new Oops(409, "The papers have changed since you opened this page. Look at it again.", "changed");
  if (c.box === "agree" || c.box === "stopped") throw new Oops(409, "The papers agree on this one. There is nothing to settle.");
  if (g.how === "fine" && g.note.length < 3) throw new Oops(400, "Write in a few words why it is fine. It goes into the history.");
  const d = ws.data.insert<DecisionRow>("decision", { person_id: personId, medicine: c.key, print: c.print, how: g.how, note: g.note, shown: { findings: c.findings.map((f) => f.say), lines: Object.fromEntries(SOURCES.map((x) => [x, c.lines[x].map((l) => l.text)])) }, by_name: ws.userName });
  ws.record(`decided.${g.how}`, `${s.person.name}, ${c.name}`, c.findings.map((f) => f.say).join(" "), g.note); return d;
}
export function undo(ws: Desk, id: string) { mustSign(ws); const d = ws.data.get<DecisionRow>("decision", id, "That decision"); if (d.undone_at) throw new Oops(409, "That was already taken back."); ws.data.update("decision", id, { undone_at: now() }); ws.record("decided.undone", `${getPerson(ws, d.person_id).name}, ${d.medicine}`, d.note); }

export function sign(ws: Desk, personId: string, print: string): SheetRow {
  mustSign(ws); const s = sheetOf(ws, personId), t = boxes([s]);
  if (s.print !== print) throw new Oops(409, "The papers have changed since you opened this page. Look at it again.", "changed");
  if (!s.cards.length) throw new Oops(409, "There is nothing to sign yet. Add the papers first.");
  if (s.missing.length) throw new Oops(409, "All three papers must be here before you sign.");
  if (t.settle || t.waiting) throw new Oops(409, `${many(t.settle + t.waiting, "medicine")} ${t.settle + t.waiting === 1 ? "is" : "are"} not settled yet.`);
  if (s.signed) throw new Oops(409, "This is already signed, and nothing has changed since.");
  const row = ws.data.insert<SheetRow>("sheet", { person_id: personId, home_name: s.home.name, person_name: s.person.name, print, by_name: ws.userName, rows: s.cards.map((c) => ({ name: c.name, box: c.box, order: c.lines.order.map((l) => l.text), label: c.lines.label.map((l) => l.text), chart: c.lines.chart.map((l) => l.text), note: c.decision ? `${c.decision.note} (${c.decision.by_name})` : "" })) });
  ws.record("sheet.signed", s.person.name, undefined, many(s.cards.length, "medicine")); return row;
}
