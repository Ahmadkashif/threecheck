"use client";
import { type CSSProperties, useId, useState } from "react";
import { type Bench as B, COUNTS, FIRST, fresh, judge, MEDS, OFTEN } from "@/product/bench";
type Pick = { label: string; value: number; set: (n: number) => void; options: [number, string][] };
function Choose({ label, value, set, options }: Pick) { const id = useId(); return <p className="choose"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={(e) => set(Number(e.target.value))}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></p>; }
const Knot = ({ ok, to }: { ok: boolean; to: string }) => <p className="knot" data-ok={ok || undefined}><b aria-hidden="true">{ok ? "=" : "\u2260"}</b><span>{ok ? `Order and ${to} match` : `Order and ${to} differ`}</span></p>;

/** The three papers for one medicine. Change any of them, and the engine compares them again. */
export function Bench() {
  const [b, setB] = useState<B>(FIRST), set = (x: Partial<B>) => setB({ ...b, ...x }), m = MEDS[b.med]!, j = judge(b), often = OFTEN.map((o, i) => [i, o.say] as [number, string]), clocks = OFTEN[b.chartOften]!.clocks, slots = OFTEN[b.labelOften]!.clocks;
  return <div className="bench" data-ok={j.state === "agree" || undefined}>
    <section className="card-back" aria-label="Pharmacy label"><h2>Pharmacy label</h2>
      <div className="sticker"><b>{(b.other ? m.like : m.generic).toUpperCase()} {b.tablet} MG</b><span>Take {b.count} {b.count > 1 ? "tablets" : "tablet"} by mouth {OFTEN[b.labelOften]!.label}</span></div>
      <div className="blisters" aria-hidden="true" style={{ "--rows": slots.length } as CSSProperties}>{slots.map((c) => <div key={c}><i>{c}</i>{Array.from({ length: 5 }, (_, d) => <span key={d} data-n={b.count}>{Array.from({ length: b.count }, (_, k) => <em key={k} style={{ "--size": 0.72 + 0.28 * (m.tablets.indexOf(b.tablet) / Math.max(1, m.tablets.length - 1)) } as CSSProperties} data-shape={b.other ? "long" : "round"} />)}</span>)}</div>)}</div>
      <div className="picks"><Choose label="Medicine sent" value={+b.other} set={(n) => set({ other: !!n })} options={[[0, m.generic], [1, m.like]]} /><Choose label="Each tablet" value={b.tablet} set={(tablet) => set({ tablet })} options={m.tablets.map((t) => [t, `${t} mg`])} /><Choose label="Tablets each time" value={b.count} set={(count) => set({ count })} options={COUNTS.map((c) => [c, String(c)])} /><Choose label="How often, on the label" value={b.labelOften} set={(labelOften) => set({ labelOften })} options={often} /></div></section>
    <Knot ok={j.label === "agree"} to="label" />
    <section className="slip" aria-label="Doctor's order"><h2>Doctor&apos;s order</h2><p className="written">{j.lines.order}</p><p className="signed" aria-hidden="true"><svg viewBox="0 0 160 40" width="160" height="40"><path d="M6 28c10-22 18-24 17-8s-9 14-3 4 14-14 15-4 6 8 11-2 8-6 9 1 8 6 14-3 9-8 12 1 10 7 18-1 16-7 30-3" fill="none" stroke="#0f3d2e" strokeWidth="1.800" /></svg></p>
      <div className="picks"><Choose label="Medicine" value={b.med} set={(n) => setB(fresh(n))} options={MEDS.map((x, i) => [i, x.generic])} /><Choose label="Dose ordered" value={b.dose} set={(dose) => set({ dose })} options={m.order.map((d) => [d, `${d} mg`])} /><Choose label="How often, on the order" value={b.often} set={(n) => set({ often: n })} options={often} /></div></section>
    <Knot ok={j.chart === "agree"} to="chart" />
    <section className="grid" aria-label="Medicine chart"><h2>Medicine chart</h2><p className="row"><b>{m.brand} {b.chartDose} mg</b> by mouth, {OFTEN[b.chartOften]!.say.toLowerCase()}</p>
      <table aria-hidden="true"><thead><tr><th>Time</th>{["M", "T", "W", "T", "F"].map((d, i) => <th key={i}>{d}</th>)}</tr></thead><tbody>{clocks.map((c, r) => <tr key={c}><th>{c}</th>{[0, 1, 2, 3, 4].map((d) => <td key={d}>{d < 2 || (d === 2 && r === 0 && clocks.length > 1) ? ["RE", "JS", "RE"][d] : ""}</td>)}</tr>)}</tbody></table>
      <div className="picks"><Choose label="Dose on the chart" value={b.chartDose} set={(chartDose) => set({ chartDose })} options={m.order.map((d) => [d, `${d} mg`])} /><Choose label="How often, on the chart" value={b.chartOften} set={(chartOften) => set({ chartOften })} options={often} /></div></section>
    <p className="verdict" role="status"><b>{j.state === "agree" ? "All three say the same." : "Stop and ask before the next round."}</b> {j.state === "agree" ? "This one can be signed." : j.says.join(" ")}</p></div>;
}
