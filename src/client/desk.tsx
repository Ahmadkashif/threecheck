"use client";
import { useMemo, useState } from "react";
import { COLUMNS, type Column, guess, type Picked, readRows, table, unread } from "@/engine/intake";
import { readLine } from "@/engine/line";
import type { Source } from "@/engine/match";
import { ZONES } from "@/product/types";
import { many } from "@/product/words";
import { Field, Form } from "./form";
import { send } from "./send";
const reload = () => window.location.reload();

export function HomeForm({ now }: { now?: { id: string; name: string; zone: string; rounds: string; pharmacy: string; pharmacy_fax: string } }) {
  return <Form button={now ? "Save home" : "Add home"} action={async (v) => { const { home } = await send<{ home: { id: string } }>(now ? `/api/homes/${now.id}` : "/api/homes", v, now ? "PATCH" : "POST"); if (now) reload(); else window.location.assign(`/app/homes/${home.id}`); }}>
    <div className="two"><Field label="Name of the home" name="name" defaultValue={now?.name} maxLength={80} />
      <p data-part="field"><label htmlFor="zone">Time zone</label><select id="zone" name="zone" defaultValue={now?.zone ?? "America/New_York"}>{Object.entries(ZONES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p>
      <Field label="Medication rounds" name="rounds" defaultValue={now?.rounds ?? "8 am, 12 pm, 4 pm, 8 pm"} hint="We count down to the next one." />
      <Field label="Pharmacy" name="pharmacy" defaultValue={now?.pharmacy} required={false} maxLength={120} /><Field label="Pharmacy's fax" name="pharmacyFax" type="tel" defaultValue={now?.pharmacy_fax} required={false} maxLength={40} /></div></Form>;
}
export function PersonForm({ homeId, now }: { homeId: string; now?: { id: string; name: string; prescriber: string; prescriber_fax: string } }) {
  return <Form button={now ? "Save person" : "Add person"} action={async (v) => { const { person } = await send<{ person: { id: string } }>(now ? `/api/people/${now.id}` : "/api/people", { homeId, ...v }, now ? "PATCH" : "POST"); if (now) reload(); else window.location.assign(`/app/people/${person.id}`); }}>
    <div className="two"><Field label="Person" name="name" defaultValue={now?.name} maxLength={80} hint="Initials or a first name is enough." /><Field label="Prescriber" name="prescriber" defaultValue={now?.prescriber} required={false} maxLength={120} /><Field label="Prescriber's fax" name="prescriberFax" type="tel" defaultValue={now?.prescriber_fax} required={false} maxLength={40} /></div></Form>;
}
export function SignerForm({ userId, name, owner, sign, told }: { userId: string; name: string; owner: boolean; sign: boolean; told: boolean }) {
  const [at, setAt] = useState({ sign, told }), [say, setSay] = useState("");
  const set = async (x: Partial<typeof at>) => { const old = at, to = { ...at, ...x }; setAt(to); setSay(""); try { await send("/api/signers", { userId, ...to }, "PUT"); setSay("Saved."); } catch (e) { setAt(old); setSay((e as Error).message); } };
  return <span className="ticks" role="group" aria-label={name}>{owner ? <span>May sign checks</span> : <label className="tick"><input type="checkbox" checked={at.sign} onChange={(e) => set({ sign: e.target.checked })} /> May sign checks</label>}<label className="tick"><input type="checkbox" checked={at.told} onChange={(e) => set({ told: e.target.checked })} /> Gets messages</label><span role="status">{say}</span></span>;
}

const LISTS: Record<Source, string> = { chart: "Medicine chart", label: "What the pharmacy sent", order: "Doctors' orders" };
/** Reads a list for the whole home in the browser and shows it before anything is saved. */
export function ListForm({ homeId, known }: { homeId: string; known: string[] }) {
  const [file, setFile] = useState<{ name: string; rows: string[][] } | null>(null), [at, setAt] = useState<Picked>({}), [source, setSource] = useState<Source>("chart"), [say, setSay] = useState(""), [out, setOut] = useState<{ people: number; lines: number; added: string[]; settle: number } | null>(null);
  const open = async (f?: File) => { setSay(""); setFile(null); if (!f) return; if (f.size > 3e6) return setSay("That file is over 3 MB. Export one home at a time."); const t = await f.text(), rows = table(t); if (rows.length < 2 || t.includes("\u0000")) return setSay("We can't read that as a list. Save it as CSV and try again."); setFile({ name: f.name, rows }); setAt(guess(rows[0]!)); };
  const seen = useMemo(() => file && readRows(file.rows, at), [file, at]), has = new Set(known.map((k) => k.toLowerCase())), fresh = [...new Set(seen?.good.map((r) => r.person) ?? [])].filter((p) => !has.has(p.toLowerCase()));
  const marks = useMemo(() => { const n = { stop: 0, hold: 0 }, ask = new Map<string, number>(); if (at.status === undefined && at.ends === undefined) return null; for (const r of seen?.good ?? []) { const l = readLine(r.text); if (l.status === "stop" || l.status === "hold") n[l.status]++; for (const c of l.conflicts) if (/^(?:Its status is|We can't read the day)/.test(c)) ask.set(c, (ask.get(c) ?? 0) + 1); } return { ...n, ask: [...ask] }; }, [seen, at]), not = file ? unread(file.rows[0]!, at) : [];
  if (out) return <div role="status"><h3>{many(out.lines, "line")} added for {many(out.people, "person", "people")}</h3>{out.added.length > 0 && <p>New here: {out.added.join(", ")}.</p>}<p>{out.settle ? `${many(out.settle, "medicine")} in this home ${out.settle === 1 ? "needs" : "need"} someone to look.` : "Nothing to settle in this home."}</p><p><button type="button" onClick={reload}>Show the home</button></p></div>;
  return <><p data-part="field"><label htmlFor="list-kind">What is in the list?</label><select id="list-kind" value={source} onChange={(e) => setSource(e.target.value as Source)}>{Object.entries(LISTS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p>
    <p data-part="field"><label htmlFor="list-file">The list, as a CSV file</label><input id="list-file" type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" onChange={(e) => open(e.target.files?.[0])} /><small>One medicine on each row. The first row holds the column names.</small></p><p role="alert">{say}</p>
    {file && seen && <Form button={`Save ${many(seen.good.length, "line")}`} action={async (v) => { if (at.person === undefined || at.medicine === undefined) throw new Error("Choose the columns for the person and the medicine."); if (!seen.good.length) throw new Error("There is nothing to add in this file."); setOut(await send(`/api/homes/${homeId}/lists`, { source, name: file.name.slice(0, 200), rows: seen.good, mode: v.mode })); }}>
      <div className="three">{(Object.keys(COLUMNS) as Column[]).map((c) => <p data-part="field" key={c}><label htmlFor={`c-${c}`}>{COLUMNS[c].label}{COLUMNS[c].need ? "" : " (if you have it)"}</label><select id={`c-${c}`} value={at[c] ?? ""} onChange={(e) => setAt({ ...at, [c]: e.target.value === "" ? undefined : Number(e.target.value) })}><option value="">Not in the file</option>{file.rows[0]!.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}</select></p>)}</div>
      <h3>As we read it</h3><ul className="lines">{seen.good.slice(0, 5).map((r, i) => <li key={i}><b>{r.person}</b> {r.text}</li>)}</ul>{seen.good.length > 5 && <p>And {many(seen.good.length - 5, "more line")}.</p>}
      {at.status === undefined ? <p className="note">No status column is chosen, so every row counts as in use unless its words say otherwise.</p> : marks && <p>{marks.stop} stopped and {marks.hold} on hold, by the status in the file.</p>}
      {marks && marks.ask.length > 0 && <div className="note"><p>These will be asked about:</p><ul>{marks.ask.slice(0, 8).map(([c, n]) => <li key={c}>{many(n, "row")}: {c}</li>)}</ul></div>}
      {not.length > 0 && <p>Columns we don&apos;t read: {not.join(", ")}.</p>}
      {seen.bad.length > 0 && <details><summary>{many(seen.bad.length, "row")} can&apos;t be added</summary><ul>{seen.bad.slice(0, 50).map((b) => <li key={b.line}>Row {b.line}: {b.what}</li>)}</ul></details>}
      {fresh.length > 0 && <p className="note">Not in this home yet: {fresh.join(", ")}. Saving adds {fresh.length === 1 ? "this person" : "these people"}. If a name is spelled differently here, correct it first.</p>}
      <fieldset className="pick"><legend>What is here already for these people</legend><label className="tick"><input type="radio" name="mode" value="all" defaultChecked /> Replace it, the file is the full list</label><label className="tick"><input type="radio" name="mode" value="change" /> Keep it, and replace only the medicines in the file</label></fieldset></Form>}</>;
}
