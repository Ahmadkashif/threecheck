import type { Metadata } from "next";
import { nextRound, clockWords, minuteAt, waitWords } from "@/engine/rounds";
import { HomeForm } from "@/client/desk";
import { listHomes, roundsOf, sheets } from "@/product/homes";
import { Fold, Stand } from "@/product/view";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Homes" };
export default async function Page() {
  const ws = await pageWorkspace(), homes = listHomes(ws), all = sheets(ws);
  return <><h1>Homes</h1><div className="houses">{homes.map((h) => { const people = all.filter((s) => s.home.id === h.id), n = nextRound(roundsOf(h), minuteAt(h.zone)); return <section key={h.id} className="house" aria-labelledby={h.id}><h2 id={h.id}><a href={`/app/homes/${h.id}`}>{h.name}</a></h2><p>{n && `Next round at ${clockWords(n.clock)}, in ${waitWords(n.wait)}`}</p><ul>{people.map((s) => <li key={s.person.id}><a href={`/app/people/${s.person.id}`}>{s.person.name}</a><Stand s={s} /></li>)}</ul>{!people.length && <p>Nobody here yet.</p>}</section>; })}</div>
    <Fold title="Add a home" open={!homes.length}><HomeForm /></Fold></>;
}
