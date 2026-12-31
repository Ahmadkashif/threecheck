import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { PersonForm } from "@/client/desk";
import { LineActions, PaperForm, SettleForm, SignForm } from "@/client/person";
import { SOURCES } from "@/engine/match";
import { boxes, maySign, sheetOf } from "@/product/homes";
import { type Card, type EntryRow, HOW, type SheetRow } from "@/product/types";
import { boxWords, Fold, Next, PAPER, slug, stand } from "@/product/view";
import { many, niceTime } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "One person" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const ws = await pageWorkspace(), { id } = await params; let s; try { s = sheetOf(ws, id); } catch { notFound(); }
  const signer = maySign(ws), t = boxes([s]), zone = s.home.zone, at = stand(s), old = ws.data.list<EntryRow>("entry", { where: { person_id: id }, desc: true, limit: 500 }).filter((e) => e.ended_at), signed = ws.data.list<SheetRow>("sheet", { where: { person_id: id }, desc: true, limit: 100 });
  const card = (c: Card) => <article key={c.key} className="med" id={slug(c.key)} data-box={c.box}><header><h2>{c.name}</h2><span className="stand" data-box={c.box === "agree" && SOURCES.some((x) => !c.lines[x].length) ? "missing" : c.box}>{boxWords(c)}</span>{c.box !== "stopped" && <Next c={c} />}</header>
    <div className="three-papers">{SOURCES.map((x) => <section key={x} data-source={x} aria-label={`${PAPER[x]} for ${c.name}`}><h3>{PAPER[x]}</h3>{c.lines[x].map((l) => <div key={l.id}><p className="dose">{l.dose}{l.often && <span>{l.often}</span>}</p>{(l.when !== "not said" || l.more) && l.when !== "" && <p className="how">{[l.when === "not said" ? "" : l.when, l.more].filter(Boolean).join(", ")}</p>}<p className="as">{l.text}</p>{l.cautions.map((w) => <p key={w} className="note">{w}</p>)}<p className="by">{l.by}, {niceTime(l.at, zone)}{l.file && <> <a href={`/api/files/${l.file}`} target="_blank" rel="noreferrer">See the paper</a></>}</p><LineActions id={l.id} text={l.text} /></div>)}{!c.lines[x].length && <p>{s.missing.includes(x) ? "This paper isn't here yet." : "Nothing for this medicine."}</p>}</section>)}</div>
    {c.findings.length > 0 && <div className="after"><ul className="findings">{c.findings.map((f) => <li key={f.say} data-state={f.state}>{f.say}</li>)}</ul>
      {c.decision ? <p className="decided"><b>{HOW[c.decision.how]}.</b> {c.decision.note} <span>{c.decision.by_name}, {niceTime(c.decision.created_at, zone)}</span>{signer && <Do path={`/api/decisions/${c.decision.id}`} method="DELETE">Take this back</Do>}</p> : null}
      <p className="go">Question to fax: <a href={`/api/people/${id}/question?medicine=${encodeURIComponent(c.key)}&to=pharmacy`} download>for the pharmacy</a><a href={`/api/people/${id}/question?medicine=${encodeURIComponent(c.key)}&to=prescriber`} download>for the prescriber</a></p>
      {c.box === "settle" && (signer ? <><p>Is one of the papers wrong? Correct that line, or add the new paper above. Otherwise say what you did.</p><SettleForm personId={id} medicine={c.key} print={c.print} /></> : <p>Correct a line if it was typed wrong. Only an owner, or someone an owner allows, can settle it.</p>)}</div>}</article>;
  const show = (b: Card["box"][]) => s.cards.filter((c) => b.includes(c.box));
  return <><p className="crumb"><a href={`/app/homes/${s.home.id}`}>{s.home.name}</a></p><div className="head"><h1>{s.person.name}</h1><span className="stand" data-box={at.box}>{at.say}</span></div>
    {s.person.prescriber && <p>Prescriber: {s.person.prescriber}{s.person.prescriber_fax && `, fax ${s.person.prescriber_fax}`}</p>}
    <Fold title="Add a paper" open={!s.cards.length}><PaperForm key={s.print} personId={id} first={s.missing[0] ?? "order"} /></Fold>
    {s.cards.length > 0 && s.missing.length > 0 && <p className="note">No {s.missing.map((x) => PAPER[x].toLowerCase()).join(" or ")} here yet. Nothing can be signed until all three papers are here.</p>}
    {show(["settle"]).map(card)}{show(["waiting"]).map(card)}{show(["done", "agree"]).map(card)}
    {t.stopped > 0 && <section><h2>Stopped</h2><ul>{show(["stopped"]).map((c) => <li key={c.key}>{c.name}. {c.lines.order.map((l) => l.text).join("; ")}</li>)}</ul></section>}
    <section className="sign" id="sign"><div><h2>{s.signed ? "Signed, and nothing has changed since" : "Sign this check"}</h2>{s.signed ? <p>{s.signed.by_name}, {niceTime(s.signed.created_at, zone)}. <a href={`/api/sheets/${s.signed.id}`} download>Download the signed check</a></p> : t.settle + t.waiting > 0 ? <p>{many(t.settle + t.waiting, "medicine")} must be settled first.</p> : !s.cards.length || s.missing.length ? <p>Add all three papers first.</p> : signer ? <SignForm personId={id} print={s.print} n={s.cards.length} /> : <p>Everything is settled. An owner, or someone an owner allows, can sign it now.</p>}</div>
      <div><h3>Earlier checks</h3>{signed.length ? <ul>{signed.map((x) => <li key={x.id}><a href={`/api/sheets/${x.id}`} download>{niceTime(x.created_at, zone)}</a>, {x.by_name}</li>)}</ul> : <p>None yet.</p>}</div></section>
    <div className="folds">{old.length > 0 && <Fold title={`Lines no longer in use (${old.length})`}><ul className="plainrows">{old.slice(0, 100).map((e) => <li key={e.id}><span><b>{PAPER[e.source]}:</b> {e.text}</span><span>Until {niceTime(e.ended_at!, zone)}</span><Do path={`/api/entries/${e.id}`} method="PATCH" body={{ do: "back" }}>Put it back</Do></li>)}</ul></Fold>}
      <Fold title="Change this person"><PersonForm homeId={s.home.id} now={s.person} />{ws.role === "owner" && <p><Do path={`/api/people/${id}`} method="DELETE" confirm={`Delete ${s.person.name}, with every paper and signed check?`} then={`/app/homes/${s.home.id}`}>Delete this person</Do></p>}</Fold></div></>;
}
