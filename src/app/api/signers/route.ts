import { SetSigner } from "@/product/types";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
export const PUT = api(async ({ ws, body }) => {
  const g = await body(SetSigner), who = db().prepare("select u.name from member m join user u on u.id = m.userId where m.organizationId = ? and m.userId = ?").get(ws.id, g.userId) as { name: string } | undefined; if (!who) throw new Oops(404, "That person is not in this workspace.");
  const old = ws.data.list<{ id: string }>("signer", { where: { user_id: g.userId } })[0];
  if (old) ws.data.update("signer", old.id, { sign: g.sign, told: g.told }); else ws.data.insert("signer", { user_id: g.userId, sign: g.sign, told: g.told });
  ws.record("signer.changed", who.name, undefined, `${g.sign ? "may sign" : "may not sign"}, ${g.told ? "gets messages" : "no messages"}`);
}, { owner: true });
