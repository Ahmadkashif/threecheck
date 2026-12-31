import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Write to Threecheck about your account or a line it reads wrong." };
export default function Page() { return <div className="contact"><div><h1>Write to us</h1><p>Please leave out the names of the people you care for.</p><h2>A line we read wrong</h2><p>Send the words as they are on the paper, and what they mean. We use them to improve the reader.</p><h2>Someone may have had a wrong dose</h2><p>Don&apos;t wait for us. Call the pharmacist, the prescriber or your local emergency number.</p></div><ContactForm /></div>; }
