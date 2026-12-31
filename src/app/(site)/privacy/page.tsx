// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy", description: "What Threecheck keeps about homes, people and medicines, who can see it, and how it is deleted." };
export default function Page() {
  return <div className="ruled"><h1>Privacy</h1><p className="lead">The papers are here for one job: to compare them. We don&apos;t sell them, show ads or use trackers.</p>
    <h2>Before you add real people</h2><p>Medicine lists are health information. In the United States a federal law called HIPAA may ask for a signed business associate agreement between your agency and us. <Link href="/contact">Write to us</Link> to ask for one. Until it is signed, use the sample or made-up papers. Initials are enough for a name.</p>
    <h2>What we keep</h2><ul><li>Your name, email address and a scrambled form of your password</li><li>Homes, their medication rounds and their pharmacy</li><li>People: the name or initials you give, prescriber, and the lines from each paper</li><li>Photos and PDFs you add</li><li>Decisions, signed checks and a history of who did what</li><li>The network address and browser type of each sign-in</li><li>Messages sent from our contact page</li></ul>
    <h2>Photos</h2><p>A photo is read in your browser. When you save, a copy is stored beside the line. No other company is asked to read it.</p>
    <h2>Who can see it</h2><p>People in your workspace. Our emails to staff leave out names, medicines and doses. Stripe handles cards, and we never see the number. The companies that host our servers and send our email handle data for us.</p>
    <h2>Taking it out or deleting it</h2><p>Download everything from Settings at any time. Deleting a person, a home, a workspace or your account deletes its data from our live system straight away. Photos stay until the workspace is deleted. Backups are overwritten later. Samples are deleted after 24 hours.</p>
    <h2>Cookies</h2><p>One, which keeps you signed in.</p></div>;
}
