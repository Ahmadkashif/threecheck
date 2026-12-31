import { getHome, getPerson } from "@/product/homes";
import { sheetPdf } from "@/product/papers";
import type { SheetRow } from "@/product/types";
import { api, download } from "@/server/api";
export const GET = api(async ({ ws, params }) => { const s = ws.data.get<SheetRow>("sheet", params.id, "That check"); return download(await sheetPdf(s, getHome(ws, getPerson(ws, s.person_id).home_id).zone, ws.name), `Check, ${s.person_name}, ${s.created_at.slice(0, 10)}.pdf`, "application/pdf"); });
