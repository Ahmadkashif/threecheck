import { getHome, getPerson } from "@/product/homes";
import { sheetPdf } from "@/product/papers";
import type { SheetRow } from "@/product/types";
import { api, download } from "@/server/api";
import { dayIn } from "@/server/zone";
export const GET = api(async ({ ws, params }) => {
  const s = ws.data.get<SheetRow>("sheet", params.id, "That check"), { zone } = getHome(ws, getPerson(ws, s.person_id).home_id);
  return download(await sheetPdf(s, zone, ws.name), `Check, ${s.person_name}, ${dayIn(zone, s.created_at)}.pdf`, "application/pdf");
});
