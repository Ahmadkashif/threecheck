import type { Metadata } from "next";
import { sheets } from "@/product/homes";
import type { SheetRow } from "@/product/types";
import { many, niceDate } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Signed checks" };
export default async function Page() {
  const ws = await pageWorkspace(), rows = ws.data.list<SheetRow>("sheet", { desc: true, limit: 500 }), now = new Map(sheets(ws).map((s) => [s.person.id, s]));
  return <><h1>Signed checks</h1><p>Each one keeps the lines as they were on the day it was signed.</p>{rows.length ? <div className="wide" tabIndex={0} role="region" aria-label="Signed checks"><table><thead><tr><th>Person</th><th>Home</th><th>Signed</th><th>By</th><th>Since then</th><th>File</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><a href={`/app/people/${r.person_id}`}>{r.person_name}</a></td><td>{r.home_name}</td><td>{niceDate(r.created_at, now.get(r.person_id)?.home.zone)}</td><td>{r.by_name}</td><td>{now.get(r.person_id)?.signed?.id === r.id ? "Nothing changed" : "Papers changed"}</td><td><a href={`/api/sheets/${r.id}`} download aria-label={`PDF of the check for ${r.person_name}, ${many((JSON.parse(r.rows) as unknown[]).length, "medicine")}`}>PDF</a></td></tr>)}</tbody></table></div> : <p>Nothing signed yet. When all three papers agree for a person, sign the check on that person&apos;s page.</p>}</>;
}
