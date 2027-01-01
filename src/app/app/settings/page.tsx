import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { product } from "@config";
import { Do, InviteForm, RenameForm } from "@/client/account-forms";
import { SignerForm } from "@/client/desk";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { pageWorkspace } from "@/server/page";
import { standing, usage } from "@/server/plans";
import { workspacesOf } from "@/server/workspace";
import { dayOf } from "@/server/zone";

export const metadata: Metadata = { title: "Settings" };

const names: Record<string, string> = { homes: "Homes", members: "People, with invitations", storageMb: "Pictures of papers, in MB" };
type Person = { id: string; userId: string; name: string; email: string; role: string };
type Invitation = { id: string; email: string; role: string };

export default async function Page() {
  const ws = await pageWorkspace();
  const owner = ws.role === "owner";
  const people = db().prepare("select m.id, m.userId, u.name, u.email, m.role from member m join user u on u.id = m.userId where m.organizationId = ? order by m.createdAt").all(ws.id) as Person[];
  const waiting = db().prepare("select id, email, role from invitation where organizationId = ? and status = 'pending' and expiresAt > ? order by createdAt").all(ws.id, new Date().toISOString()) as Invitation[];
  const s = standing(ws.id);
  const others = workspacesOf(ws.userId).filter((w) => w.id !== ws.id);
  const signers = new Map((db().prepare("select user_id, sign, told from signer where workspace_id = ?").all(ws.id) as { user_id: string; sign: number; told: number }[]).map((x) => [x.user_id, x]));
  const used = <ul className="plainrows">{usage(ws.id).map((u) => <li key={u.name} className="meter"><span>{names[u.name]}: {Math.ceil(u.used)} of {u.max}</span><i aria-hidden="true" style={{ "--at": `${Math.min(100, (u.used / u.max) * 100)}%` } as CSSProperties} /></li>)}</ul>;
  if (ws.sample) return (
    <>
      <h1>Settings</h1>
      <section aria-labelledby="us"><h2 id="us">What you can add to this sample</h2>{used}</section>
      <section aria-labelledby="data"><h2 id="data">Data</h2><p><a href="/api/workspace/export" download>Download everything in this workspace</a></p></section>
      <section aria-labelledby="own"><h2 id="own">With your own account</h2><ul><li>Invite people and choose who is an owner</li><li>Pick a plan, or stay on the free trial</li><li>Keep your work past 24 hours</li></ul><p><a className="button" href="/sign-up">Create an account</a></p></section>
    </>
  );
  return (
    <>
      <h1>Settings</h1>
      {owner && <RenameForm id={ws.id} name={ws.name} />}
      {others.length > 0 && <section aria-labelledby="sw"><h2 id="sw">Your other workspaces</h2><ul>{others.map((w) => <li key={w.id}>{w.name} <Do path="/api/auth/organization/set-active" body={{ organizationId: w.id }} then="/app">Open</Do></li>)}</ul></section>}

      <section aria-labelledby="people">
        <h2 id="people">People</h2><p>Everyone can add papers. Owners, and the people you tick, can settle differences and sign checks. Whoever gets messages is told when a new paper doesn&apos;t match. The message leaves out names and medicines.</p>
        <ul className="plainrows">{people.map((p) => (
          <li key={p.id}>
            <span>{p.name} ({p.email}), {p.role}</span>
            {owner ? <SignerForm userId={p.userId} name={p.name} owner={p.role === "owner"} sign={!!signers.get(p.userId)?.sign} told={!!signers.get(p.userId)?.told} /> : <span>{p.role === "owner" || signers.get(p.userId)?.sign ? "May sign checks" : "May add papers, not sign"}</span>}
            {owner && p.userId !== ws.userId && <>
              <Do path="/api/auth/organization/update-member-role" body={{ memberId: p.id, role: p.role === "owner" ? "member" : "owner", organizationId: ws.id }}>{p.role === "owner" ? "Make member" : "Make owner"}</Do>
              <Do path="/api/auth/organization/remove-member" body={{ memberIdOrEmail: p.id, organizationId: ws.id }} confirm={`Remove ${p.name}?`}>Remove</Do>
            </>}
          </li>
        ))}</ul>
        {owner && waiting.length > 0 && <><h3>Invited</h3><ul>{waiting.map((i) => (
          <li key={i.id}>{i.email}, {i.role}. Link to send them: <code>{env.appUrl}/invite/{i.id}</code> <Do path="/api/auth/organization/cancel-invitation" body={{ invitationId: i.id }}>Cancel</Do></li>
        ))}</ul></>}
        {owner && <InviteForm />}
      </section>

      <section aria-labelledby="plan">
        <h2 id="plan">Plan</h2>
        <p>{s.plan.name}{s.state === "trial" && s.billing && ` until ${dayOf(ws, s.trialEndsAt)}`}{s.state === "ended" && ", ended"}</p>
        {used}
        {!s.billing && <p>Payments are not switched on yet. The free trial goes on until they are.</p>}
        {owner && s.billing && (s.state === "paid"
          ? <Do path="/api/billing/portal" then="url">Change plan or card</Do>
          : <ul className="plainrows">{product.plans.map((p) => <li key={p.id}>{p.name}, ${p.monthly} a month <Do path="/api/billing/checkout" body={{ plan: p.id }} then="url">{`Choose ${p.name}`}</Do></li>)}</ul>)}
      </section>

      {owner && <section aria-labelledby="data">
        <h2 id="data">Data</h2>
        <p><a href="/api/workspace/export" download>Download everything in this workspace</a></p>
        <Do path="/api/auth/organization/delete" body={{ organizationId: ws.id }} confirm={`Delete ${ws.name} and all its data for everyone? This can't be undone.`} then="/app">Delete workspace</Do>
      </section>}
      {!owner && <Do path="/api/auth/organization/leave" body={{ organizationId: ws.id }} confirm={`Leave ${ws.name}?`} then="/app">Leave workspace</Do>}
    </>
  );
}
