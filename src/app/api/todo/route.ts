import { sheets } from "@/product/homes";
import { howWords } from "@/product/papers";
import { csv } from "@/product/words";
import { api, download } from "@/server/api";
/** Every difference that is still open, as a list for a spreadsheet. */
export const GET = api(({ ws }) => download(csv([["Home", "Person", "Medicine", "State", "Order", "Label", "Chart", "What differs", "So far"], ...sheets(ws).flatMap((s) => s.cards.filter((c) => c.box === "settle" || c.box === "waiting").map((c) => [s.home.name, s.person.name, c.name, c.box === "waiting" ? "Waiting for an answer" : "Not settled", ...(["order", "label", "chart"] as const).map((x) => c.lines[x].map((l) => l.text).join("; ")), c.findings.map((f) => f.say).join(" "), howWords(c)]))]), "Open differences.csv", "text/csv"));
