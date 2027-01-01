import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Brand } from "@/client/brand";
import { Menu } from "@/client/menu";
import { AppNav } from "@/client/site-menu";
import { niceDate } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { zoneOf } from "@/server/zone";
export const metadata: Metadata = { robots: "noindex" };
export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace(), { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="top"><a href="/app" aria-label="Threecheck, what to settle"><Brand /></a><Menu><AppNav account={!ws.sample} /><span className="who">{!ws.sample && <>{ws.name} <Do path="/api/auth/sign-out" then="/">Sign out</Do></>}</span></Menu></header>
      <main id="main" className="page">
        {state === "sample" && <p role="note" className="strip">Made-up sample data, deleted after 24 hours. <a href="/sign-up">Create an account for your own homes</a></p>}
        {state === "trial" && billing && <p role="note" className="strip">Free trial until {niceDate(trialEndsAt, zoneOf(ws).zone)}. <a href="/app/settings#plan">See plans</a></p>}
        {state === "ended" && <p role="note" className="strip">Your free trial has ended. You can still read and download everything. <a href="/app/settings#plan">Choose a plan to make changes</a></p>}
        {children}
      </main>
    </>
  );
}
