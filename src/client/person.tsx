"use client";
import { useMemo, useState } from "react";
import { fromPage } from "@/engine/intake";
import { readLine } from "@/engine/line";
import { doseWords, oftenWords, type Source, whenWords } from "@/engine/match";
import { HOW, type How } from "@/product/types";
import { Form } from "./form";
import { wordsIn } from "./scan";
import { send } from "./send";
const reload = () => window.location.reload();
const NAMES: Record<Source, string> = { order: "Order", label: "Pharmacy label", chart: "Chart" };
const EXAMPLE: Record<Source, string> = { order: "Lamotrigine 100 mg PO BID", label: "Lamotrigine 25 mg tablet, take 4 tablets by mouth twice daily", chart: "Lamictal 100 mg by mouth twice daily 8am 8pm" };

function Reads({ text }: { text: string }) {
  const l = useMemo(() => readLine(text), [text]), all = (f: (s: (typeof l.steps)[number]) => string) => [...new Set(l.steps.map(f))].join(", then ");
  const medicine: [string, string] = ["Medicine", l.key ? (l.key === l.name.toLowerCase() ? l.key : `${l.name}, which is ${l.key}`) : l.name ? `${l.name}, a name we don't know` : "not read"];
  const facts: [string, string][] = l.stop ? [medicine, ["Dose", "stop"]] : [medicine, ...(l.hold ? [["Order", "hold"]] as [string, string][] : l.act === "unclear" ? [["Order", "about stopping or holding, not said plainly"]] as [string, string][] : []), ["Dose", all(doseWords)], ["How often", all(oftenWords) + (l.prn ? ", when needed" : "")], ["When", all(whenWords)]];
  return <li><dl>{facts.map(([k, v]) => <div key={k} data-ask={/^not (?:said|read)$|no unit|don't know|not said plainly/.test(v) && k !== "When" ? "" : undefined}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{l.cautions.length > 0 && <p className="note">{l.cautions.join(" ")}</p>}</li>;
}
export function PaperForm({ personId, first }: { personId: string; first: Source }) {
  const [source, setSource] = useState<Source>(first), [text, setText] = useState(""), [file, setFile] = useState<File | null>(null), [url, setUrl] = useState(""), [say, setSay] = useState(""), [share, setShare] = useState<number | null>(null), [skipped, setSkipped] = useState<string[]>([]), [wrong, setWrong] = useState("");
  const lines = text.split("\n").map((s) => s.trim()).filter(Boolean);
  const open = async (f?: File) => {
    setWrong(""); setSkipped([]); setFile(f ?? null); if (url) URL.revokeObjectURL(url); setUrl(f ? URL.createObjectURL(f) : ""); if (!f) return;
    if (f.size > 20e6) { setFile(null); return setWrong("That file is over 20 MB."); }
    try { const r = await wordsIn(f, (w, n) => { setSay(w); setShare(n); }), p = fromPage(r.text); setText(p.lines.join("\n")); setSkipped(p.skipped); setSay(p.lines.length ? "Read. Compare each line with the paper." : "We found no medicine line. Type it from the picture."); if (r.left) setWrong(`Only the first ${r.pages} pages were read.`); }
    catch (e) { setWrong((e as Error).message); setSay(""); } setShare(null);
  };
  return <Form className="paper-form" button={`Add to ${NAMES[source].toLowerCase()}`} action={async (v) => {
    if (!lines.length) throw new Error("Write at least one medicine line."); let fileId: string | undefined;
    if (file) { const f = new FormData(); f.set("file", file); fileId = (await send<{ file: { id: string } }>("/api/files", f)).file.id; }
    await send(`/api/people/${personId}/entries`, { source, lines, mode: v.mode, fileId }); window.location.assign(`/app/people/${personId}`); reload();
  }}>
    <fieldset className="tabs"><legend>Which paper is it?</legend>{(Object.keys(NAMES) as Source[]).map((s) => <label key={s} data-source={s}><input type="radio" name="source" checked={source === s} onChange={() => setSource(s)} />{NAMES[s]}</label>)}</fieldset>
    <div className="sides"><div><p data-part="field"><label htmlFor="photo">Photo or PDF of the paper (if you have it)</label><input id="photo" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => open(e.target.files?.[0])} /><small>Read on this computer, then kept beside the line. Printed text only, not handwriting.</small></p>
      <p role="status" className="reading">{say}{share !== null && <progress value={share} max={1} aria-label="Reading" />}</p><p role="alert">{wrong}</p>
      {url && file?.type.startsWith("image/") && <img src={url} alt="The paper you chose" className="photo" />}{url && file?.type === "application/pdf" && <p><a href={url} target="_blank" rel="noreferrer">Open the PDF beside this page</a></p>}</div>
      <div><p data-part="field"><label htmlFor="lines">Medicine lines, one on each row</label><textarea id="lines" value={text} onChange={(e) => setText(e.target.value)} rows={Math.max(3, lines.length + 1)} maxLength={9000} aria-describedby="lines-hint" /><small id="lines-hint">Write what the paper says. For example: {EXAMPLE[source]}</small></p>
        {lines.length > 0 && <><h3>As we read it</h3><ul className="reads">{lines.slice(0, 60).map((l, i) => <Reads key={`${i}${l}`} text={l} />)}</ul></>}
        {skipped.length > 0 && <details><summary>Words left out ({skipped.length})</summary><ul>{skipped.map((s, i) => <li key={i}>{s}</li>)}</ul></details>}</div></div>
    <fieldset className="pick"><legend>If the same medicine is already on this paper</legend><label className="tick"><input type="radio" name="mode" value="change" defaultChecked /> This line takes its place</label><label className="tick"><input type="radio" name="mode" value="beside" /> Keep both, as with two cards</label><label className="tick"><input type="radio" name="mode" value="all" /> This is the full list, replace everything on this paper</label></fieldset>
    {file && <p><label className="tick"><input type="checkbox" required /> I compared each line with the paper.</label></p>}</Form>;
}
export function LineActions({ id, text }: { id: string; text: string }) {
  const [open, setOpen] = useState(false), [to, setTo] = useState(text);
  if (!open) return <button type="button" className="plain" onClick={() => setOpen(true)} aria-label={`Correct ${text}`}>Correct</button>;
  return <Form className="fix" button="Save line" action={async () => { await send(`/api/entries/${id}`, { do: "fix", text: to }, "PATCH"); reload(); }}><p data-part="field"><label htmlFor={`l${id}`}>What the paper says</label><textarea id={`l${id}`} value={to} onChange={(e) => setTo(e.target.value)} rows={3} maxLength={300} /></p>
    <p className="go"><button type="button" className="second" onClick={async () => { await send(`/api/entries/${id}`, { do: "end" }, "PATCH"); reload(); }}>Not in use any more</button><button type="button" className="second" onClick={() => { setTo(text); setOpen(false); }}>Cancel</button></p></Form>;
}
export function SettleForm({ personId, medicine, print }: { personId: string; medicine: string; print: string }) {
  const [how, setHow] = useState<How>("pharmacy");
  return <Form className="settle" button={how === "fine" ? "Settle it" : "Mark as asked"} action={async (v) => { await send(`/api/people/${personId}/decisions`, { medicine, print, how, note: v.note }); reload(); }}>
    <fieldset><legend>What did you do about it?</legend>{(Object.keys(HOW) as How[]).map((h) => <label key={h} className="tick"><input type="radio" name="how" checked={how === h} onChange={() => setHow(h)} /> {HOW[h]}</label>)}</fieldset>
    <p data-part="field"><label htmlFor={`n${print}`}>{how === "fine" ? "Why is it fine?" : "Note (if you want)"}</label><input id={`n${print}`} name="note" type="text" maxLength={500} required={how === "fine"} /></p></Form>;
}
export function SignForm({ personId, print, n }: { personId: string; print: string; n: number }) {
  return <Form button="Sign this check" action={async () => { await send(`/api/people/${personId}/sheets`, { print }); reload(); }}><p><label className="tick"><input type="checkbox" required /> I looked at {n === 1 ? "the one medicine" : `all ${n} medicines`} on the order, the label and the chart.</label></p></Form>;
}
