// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms", description: "The agreement for using Threecheck, in plain words." };
export default function Page() {
  return <div className="ruled"><h1>Terms</h1><p className="lead">By using Threecheck you agree to these terms.</p>
    <h2>What it is</h2><p>A tool that compares papers and shows where they differ. It isn&apos;t medical advice and it isn&apos;t a medicine chart. It can miss a difference.</p>
    <h2>What you do</h2><p>Compare each line with the paper before you save it. Have trained staff check the order, the label and the chart at every dose, as your rules ask. Follow the prescriber and the pharmacist. Follow the medication rules of your state and your agency.</p>
    <h2>Real people</h2><p>Don&apos;t add real people to our hosted service until any agreement that the law asks for is signed between us.</p>
    <h2>Your data</h2><p>It stays yours. You let us store it and show it to the people you choose.</p>
    <h2>Paying</h2><p>Plans are paid a month ahead and renew until you cancel. Cancel at any time and keep the plan until the month ends. We tell you before a price changes.</p>
    <h2>Ending</h2><p>You can delete your account at any time. We may close an account that breaks the law or puts people at risk, and will give you time to take your data out where we can.</p>
    <h2>Limits</h2><p>We work to keep the service right and running, but can&apos;t promise it will never be wrong or unavailable. Where the law allows, our responsibility is limited to what you paid us in the past year.</p></div>;
}
