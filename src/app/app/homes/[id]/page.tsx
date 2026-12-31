import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { HomeForm, ListForm, PersonForm } from "@/client/desk";
import { clockWords } from "@/engine/rounds";
import { getHome, roundsOf, sheets } from "@/product/homes";
import { Difference, Fold, Stand } from "@/product/view";
import { many } from "@/product/words";
import { notFound } from "next/navigation";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Home" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const ws = await pageWorkspace(), { id } = await params; let h; try { h = getHome(ws, id); } catch { notFound(); }
  const people = sheets(ws, { homeId: id }), settle = people.flatMap((s) => s.cards.filter((c) => c.box === "settle").map((c) => ({ s, c }))), rounds = roundsOf(h).map(clockWords).join(", ");
  return <><p className="crumb"><a href="/app/homes">All homes</a></p><h1>{h.name}</h1><p>Rounds at {rounds}. {h.pharmacy ? `Pharmacy: ${h.pharmacy}${h.pharmacy_fax ? `, fax ${h.pharmacy_fax}` : ""}.` : "No pharmacy added yet."}</p>
    {people.length > 0 ? <ul className="folk">{people.map((s) => <li key={s.person.id}><a href={`/app/people/${s.person.id}`}>{s.person.name}</a><span>{many(s.cards.length, "medicine")}</span><Stand s={s} /></li>)}</ul> : <p>Nobody here yet. Add one person, or a chart for the whole home.</p>}
    {settle.length > 0 && <><h2>To settle here</h2><ul className="diffs">{settle.map((r) => <Difference key={r.s.person.id + r.c.key} {...r} />)}</ul></>}
    <div className="folds"><Fold title="Add a person" open={!people.length}><PersonForm homeId={id} /></Fold><Fold title="Add a list for the whole home"><ListForm homeId={id} known={people.map((s) => s.person.name)} /></Fold>
      <Fold title="Change this home"><HomeForm now={{ ...h, rounds }} />{ws.role === "owner" && <p><Do path={`/api/homes/${id}`} method="DELETE" confirm={`Delete ${h.name}, its people, papers and signed checks?`} then="/app/homes">Delete this home</Do></p>}</Fold></div></>;
}
