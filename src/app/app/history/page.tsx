import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "History" };
const says: Record<string, string> = {"workspace.created": "made the workspace", "workspace.exported": "downloaded the workspace", "file.added": "added a picture or PDF", "file.deleted": "deleted a picture or PDF", "home.added": "added a home", "home.changed": "changed a home", "home.deleted": "deleted a home", "person.added": "added a person", "person.changed": "changed a person", "person.deleted": "deleted a person", "order.added": "added an order", "label.added": "added a pharmacy label", "chart.added": "added to the chart", "list.order": "added a list of orders", "list.label": "added a pharmacy list", "list.chart": "added a chart list", "line.changed": "corrected a line", "line.ended": "took a line out of use", "line.back": "put a line back", "decided.pharmacy": "asked the pharmacy", "decided.prescriber": "asked the prescriber", "decided.fine": "settled a difference", "decided.undone": "took a decision back", "sheet.signed": "signed the check", "signer.changed": "changed who may sign"};
export default async function Page() {
  const ws = await pageWorkspace();
  return <><h1>History</h1><p>The last 200 changes. The full record, with every line as it was, is in the export.</p>
    <ul className="log">{history(ws.id, { count: 200 }).map((h) => <li key={h.id}><time dateTime={h.at}>{h.at.slice(0, 16).replace("T", " ")} UTC</time> <b>{h.user_name}</b> {says[h.action] ?? h.action.replace(".", " ")}{h.subject && `: ${h.subject}`}</li>)}</ul></>;
}
