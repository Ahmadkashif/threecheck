import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { dayOf, today, zoneOf } from "@/server/zone";
import { currentWorkspace } from "@/server/workspace";
import { type Person, signUp } from "./helpers";

let ws: unknown;
vi.mock("@/server/page", () => ({ pageWorkspace: async () => ws }));

/** A signed check in a home in this zone. */
async function signed(p: Person, name: string, zone: string, at: string) {
  const home = (await p.ok("POST", "/api/homes", { name, zone })).home.id, id = (await p.ok("POST", "/api/people", { homeId: home, name: `Jordan ${name}` })).person.id;
  for (const source of ["order", "label", "chart"]) await p.ok("POST", `/api/people/${id}/entries`, { source, lines: ["Aspirin 81 mg daily"] });
  const { print } = await p.ok("GET", `/api/people/${id}`), { sheet } = await p.ok("POST", `/api/people/${id}/sheets`, { print });
  db().prepare("update sheet set created_at = ? where id = ?").run(at, sheet.id); return sheet.id as string;
}
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("a signed check has the day of its own home, in the list and in the file name", async () => {
  const p = await signUp(), at = "2027-01-15T07:00:00.000Z"; // still January 14 in Los Angeles and Honolulu, already the 15th in New York
  const ids = [await signed(p, "Maple", "America/New_York", at), await signed(p, "Cedar", "America/Los_Angeles", at), await signed(p, "Palm", "Pacific/Honolulu", at)];
  ws = await currentWorkspace(new Headers({ cookie: [...p.cookies].map(([k, v]) => `${k}=${v}`).join("; ") }));
  const { default: Page } = await import("@/app/app/checks/page"), list = text(renderToStaticMarkup(await Page()));
  for (const [home, day] of [["Maple", 15], ["Cedar", 14], ["Palm", 14]]) expect(list).toContain(`Jordan ${home} ${home} January ${day}, 2027`);
  expect(list.match(/Nothing changed/g)).toHaveLength(3);
  for (const [i, day] of ["2027-01-15", "2027-01-14", "2027-01-14"].entries()) expect(decodeURIComponent((await p.get(`/api/sheets/${ids[i]}`)).headers.get("content-disposition")!)).toContain(`${day}.pdf`);
});
test("the days of the whole workspace go by its first home", async () => {
  const p = await signUp(), id = { id: p.ws }; expect(zoneOf(id)).toEqual({ zone: "America/New_York", known: false });
  for (const [name, zone] of [["Cedar", "America/Los_Angeles"], ["Maple", "America/New_York"]]) await p.ok("POST", "/api/homes", { name, zone });
  expect(zoneOf(id)).toEqual({ zone: "America/Los_Angeles", known: true });
  expect([dayOf(id, "2027-01-15T07:00:00Z"), dayOf(id, "2027-01-15T08:00:00Z")]).toEqual(["2027-01-14", "2027-01-15"]);
  expect((await p.get("/api/workspace/export")).headers.get("content-disposition")).toContain(`export-${today(id)}.zip`);
});
