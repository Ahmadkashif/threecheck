import Link from "next/link";
import { Brand } from "@/client/brand";
export default function NotFound() { return <main className="door"><Link href="/" aria-label="Threecheck home"><Brand /></Link><h1>This page doesn&apos;t exist</h1><p>The link may be old, switched off or mistyped. If someone sent it to you, ask them for a new one.</p><p><Link className="button" href="/">Go to the home page</Link></p></main>; }
