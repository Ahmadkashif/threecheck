import type { Metadata } from "next";
import { sheets } from "@/product/homes";
import { Difference, Stand, stand } from "@/product/view";
import { many } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "To settle" };
export default async function Page() {
  const ws = await pageWorkspace(), all = sheets(ws), rows = all.flatMap((s) => s.cards.map((c) => ({ s, c }))), at = (b: string) => rows.filter((r) => r.c.box === b).sort((x, y) => Number(y.c.state === "mismatch") - Number(x.c.state === "mismatch") || (x.c.next?.wait ?? 9999) - (y.c.next?.wait ?? 9999));
  const settle = at("settle"), waiting = at("waiting"), rest = all.filter((s) => ["ready", "missing", "empty"].includes(stand(s).box));
  if (!all.length) return <><h1>Start with one home</h1><ol className="first"><li><h2>Add a home</h2><p>Give it a name, its time zone and the hours of its medication rounds.</p></li><li><h2>Add its chart</h2><p>Export the chart as a CSV file, or type one person&apos;s lines.</p></li><li><h2>Add the orders and labels</h2><p>Take a photo of each paper. Every difference comes up on this page.</p></li></ol><p><a className="button" href="/app/homes">Add your first home</a></p></>;
  return <><div className="head"><h1>{settle.length ? `${many(settle.length, "medicine")} to settle` : "Nothing to settle"}</h1>{settle.length + waiting.length > 0 && <a href="/api/todo" download>Download the list</a>}</div>
    {settle.length ? <><p>Differences come first, then questions. The next round is at the top.</p><ul className="diffs">{settle.map((r) => <Difference key={r.s.person.id + r.c.key} {...r} />)}</ul></> : <p>Every line you added says the same on each paper, or somebody has dealt with it.</p>}
    <div className="pair"><section aria-labelledby="w"><h2 id="w">Waiting for an answer</h2>{waiting.length ? <ul className="plainrows">{waiting.map(({ s, c }) => <li key={s.person.id + c.key}><a href={`/app/people/${s.person.id}`}>{s.person.name}, {c.name}</a><span>{c.decision!.how === "pharmacy" ? "Pharmacy" : "Prescriber"} asked by {c.decision!.by_name}{c.decision!.note && `: ${c.decision!.note}`}</span></li>)}</ul> : <p>Nobody is waiting for the pharmacy or a prescriber.</p>}</section>
      <section aria-labelledby="r"><h2 id="r">Next for signing</h2>{rest.length ? <ul className="plainrows">{rest.map((s) => <li key={s.person.id}><a href={`/app/people/${s.person.id}`}>{s.person.name}</a><span>{s.home.name}</span><Stand s={s} /></li>)}</ul> : <p>Everyone else is signed, or has something to settle first.</p>}</section></div></>;
}
