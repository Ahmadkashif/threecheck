import type { Metadata } from "next";
import Link from "next/link";
import { Start } from "@/client/start";
export const metadata: Metadata = { title: "How it works", description: "Add the three papers, settle the differences before the next round, and sign the check." };
const steps: [string, string, string, string, string][] = [
  ["add", "Add the papers you already have", "Upload the chart for a whole home as a CSV file. For one person, take a photo of the order or the label, or type the line. The photo is read in your browser, and you compare the result before saving.", "The page for adding a paper, with a photo of a label on the left and the lines read from it on the right", "1280x860"],
  ["person", "See the three lines side by side", "Each medicine has its order, its label and its chart line in one row. Under them, a short sentence says what differs. The words from each paper stay as they were written.", "One medicine with its order, label and chart next to each other, and the difference written below", "1280x860"],
  ["fax", "Ask, and keep the question open", "Download a page for the pharmacy or the prescriber, with tick boxes for the answer. The medicine stays on the list as waiting. If anyone changes a paper, the question opens again.", "A one-page question for the pharmacy with the three lines and tick boxes", "1000x1294"],
  ["sheet", "Sign when all three agree", "An owner, or a nurse the owner has allowed, signs. The signed check keeps every line as it was that day. When a new paper comes in, the check shows as out of date.", "A signed check as a PDF, with a row for each medicine", "1000x1294"],
];
export default function Page() {
  return <div><h1>From a pile of papers to a signed check</h1><p className="lead">Four steps for each person. After the first time, you only add what changed.</p>
    <ol className="steps">{steps.map(([k, t, p, alt, size], i) => { const [w, h] = size.split("x").map(Number); return <li key={k}><div><b>Step {i + 1}</b><h2>{t}</h2><p>{p}</p></div><figure><img src={`/shots/${k}.webp`} alt={alt} width={w} height={h} loading={i ? "lazy" : "eager"} /></figure></li>; })}</ol>
    <h2>Try it with made-up papers</h2><p>The sample has three homes and seven people. Nothing in it is real. It is deleted after 24 hours.</p><p className="go"><Start /><Link href="/pricing">See prices</Link></p></div>;
}
