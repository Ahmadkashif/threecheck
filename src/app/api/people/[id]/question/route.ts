import { sheetOf } from "@/product/homes";
import { questionPdf } from "@/product/papers";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
export const GET = api(async ({ ws, params, req }) => {
  const s = sheetOf(ws, params.id), q = new URL(req.url).searchParams, c = s.cards.find((x) => x.key === q.get("medicine")); if (!c || !c.findings.length) throw new Oops(404, "There is no question about that medicine.");
  const to = q.get("to") === "prescriber" ? "prescriber" : "pharmacy"; return download(await questionPdf(s, c, to, ws.name), `Question for the ${to}, ${c.name}.pdf`, "application/pdf");
});
