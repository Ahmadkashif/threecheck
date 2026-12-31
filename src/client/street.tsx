"use client";
import { useState } from "react";
type P = { id: string; name: string; monthly: number; homes: number; people: number };
/** Pick how many homes you run, and see the street and the plan. */
export function Street({ plans }: { plans: P[] }) {
  const [n, setN] = useState(12), top = plans.at(-1)!.homes, on = plans.find((p) => n <= p.homes)!;
  return <><div className="street"><p><label htmlFor="homes">How many homes do you run?</label> <output htmlFor="homes">{n}</output></p><input id="homes" type="range" min={1} max={top} value={n} onChange={(e) => setN(Number(e.target.value))} /><div className="row-of" aria-hidden="true">{Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 46 50"><path d="M3 22 23 4l20 18v28H3z" fill={["#f3b4c6", "#fff", "#ffd98a", "#bcd9c9"][(i * 7) % 4]} stroke="#0f3d2e" strokeWidth="2.500" /><path d="M18 50V34h10v16M9 27h7v6H9zM30 27h7v6h-7z" fill={i % 3 ? "#fff" : "#ffe9ad"} stroke="#0f3d2e" strokeWidth="2" /></svg>)}</div><div className="road" /></div>
    <ul className="plans">{plans.map((p) => <li key={p.id} data-on={p === on || undefined}><h2>{p.name}</h2><p className="price">${p.monthly.toLocaleString("en-US")} <small>a month</small></p><p>Up to {p.homes} homes and {p.people} staff.</p>{p === on && <p role="status"><b>Fits {n} {n === 1 ? "home" : "homes"}. ${(p.monthly / n).toFixed(2)} a home.</b></p>}</li>)}</ul></>;
}
