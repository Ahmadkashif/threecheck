import type { ReactNode } from "react";
import { SOURCES, type Source } from "@/engine/match";
import { clockWords, waitWords } from "@/engine/rounds";
import type { Sheet } from "./homes";
import type { Card } from "./types";
import { cap, niceDate } from "./words";
export const PAPER: Record<Source, string> = { order: "Order", label: "Label", chart: "Chart" };
export const BOX: Record<Card["box"], string> = { settle: "To settle", waiting: "Waiting for an answer", done: "Settled", agree: "All say the same", stopped: "Stopped" };
/** Says "the same" only for papers that are here. */
export const boxWords = (c: Card): string => { const here = SOURCES.filter((x) => c.lines[x].length).map((x) => PAPER[x].toLowerCase()); return c.box !== "agree" || here.length === 3 ? BOX[c.box] : here.length === 2 ? `${cap(here[0]!)} and ${here[1]} say the same` : `Only the ${here[0]} so far`; };
export const Next = ({ c }: { c: Card }) => (c.next ? <span className="next">Next at {clockWords(c.next.clock)}, in {waitWords(c.next.wait)}</span> : <span className="next">Given only when needed</span>);
/** One difference on the work list, with the three lines under it. */
export function Difference({ s, c }: { s: Sheet; c: Card }) {
  return <li className="diff" data-box={c.box}><div><h3><a href={`/app/people/${s.person.id}#${slug(c.key)}`}>{s.person.name}, {c.name}</a></h3><Next c={c} /></div><p className="says">{c.findings[0]?.say}{c.findings.length > 1 && ` And ${c.findings.length - 1} more.`}</p>
    <dl>{SOURCES.map((x) => <div key={x} data-source={x}><dt>{PAPER[x]}</dt><dd>{c.lines[x].map((l) => l.text).join("; ") || "Nothing"}</dd></div>)}</dl></li>;
}
export const slug = (k: string) => k.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
/** Where one person's check stands, in a few words. */
export function stand(s: Sheet): { box: Card["box"] | "empty" | "missing" | "ready" | "signed"; say: string } {
  const n = (b: Card["box"]) => s.cards.filter((c) => c.box === b).length;
  if (!s.cards.length) return { box: "empty", say: "No papers yet" };
  if (n("settle")) return { box: "settle", say: `${n("settle")} to settle` };
  if (n("waiting")) return { box: "waiting", say: `${n("waiting")} waiting for an answer` };
  if (s.missing.length) return { box: "missing", say: `No ${s.missing.map((x) => PAPER[x].toLowerCase()).join(" or ")} yet` };
  return s.signed ? { box: "signed", say: `Signed ${niceDate(s.signed.created_at, s.home.zone)}` } : { box: "ready", say: "Ready to sign" };
}
export const Stand = ({ s }: { s: Sheet }) => { const x = stand(s); return <span className="stand" data-box={x.box}>{x.say}</span>; };
export const Fold = ({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) => <details className="fold" open={open}><summary>{title}</summary><div>{children}</div></details>;
export { cap };
