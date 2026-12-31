import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { product } from "@config";
import { Brand } from "@/client/brand";
import { SiteMenu } from "@/client/site-menu";
// Made on request, because the public address is only known when the server runs.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? `http://127.0.0.1:${product.port}`),
  openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "Threecheck. An order, a pharmacy label and a medicine chart side by side." }] },
  twitter: { card: "summary_large_image" },
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="site-top"><Link href="/" aria-label="Threecheck home"><Brand /></Link><SiteMenu /></header>
      <main id="main" className="site">{children}</main>
      <footer className="site-end"><nav aria-label="More"><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav><p>Threecheck compares papers. It doesn&apos;t say whether an order is right for a person, and it isn&apos;t medical advice. A nurse or pharmacist decides.</p></footer>
    </>
  );
}
