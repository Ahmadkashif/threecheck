import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Street } from "@/client/street";
export const metadata: Metadata = { title: "Pricing", description: "From $145 a month for five homes. 30 days and three homes free, no card." };
export default function Page() {
  return <div className="pricing"><h1>You pay for homes, not for staff</h1><Street plans={product.plans.map((p) => ({ id: p.id, name: p.name, monthly: p.monthly, homes: p.limits.homes!, people: p.limits.members }))} />
    <dl className="asks"><dt>What is in every plan?</dt><dd>Everything: photo reading, lists for a whole home, questions to fax, signed checks, history and exports. Plans differ in size only.</dd><dt>What counts as a home?</dt><dd>One address with its own medicine chart. There is no limit on people or medicines.</dd><dt>What is free?</dt><dd>30 days, three homes and ten staff. That covers one full changeover. No card.</dd><dt>And after that?</dt><dd>You can still read and download everything. Choose a plan to add or change papers.</dd><dt>More than 60 homes?</dt><dd><Link href="/contact">Write to us</Link> with the number of homes.</dd><dt>Can we stop?</dt><dd>Any month. The plan runs to the end of the month you paid for.</dd></dl>
    <p className="go"><Link className="button" href="/sign-up">Check your first home free</Link></p></div>;
}
