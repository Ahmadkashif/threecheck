import { pdf, type Person, upload } from "./helpers";

const homeOf = async (p: Person) => ((await p.ok("GET", "/api/homes")).homes[0]?.id ?? (await p.ok("POST", "/api/homes", { name: "SECRET-A 1" })).home.id) as string;
const personOf = async (p: Person) => (await p.ok("POST", "/api/people", { homeId: await homeOf(p), name: `SECRET-A ${Math.random()}` })).person.id as string;
const three = async (p: Person, chart = "Lamictal 100 mg twice daily") => { const id = await personOf(p); for (const [source, line] of [["order", "Lamotrigine 100 mg PO BID"], ["label", "Lamotrigine 100 mg tablet, take 1 tablet twice daily"], ["chart", chart]]) await p.ok("POST", `/api/people/${id}/entries`, { source, lines: [line] }); return id; };
const print = async (p: Person, id: string) => (await p.ok("GET", `/api/people/${id}`)) as { print: string; cards: { key: string; print: string; lines: { chart: { id: string }[] } }[] };
/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/homes/[id]": { make: async (p) => `/api/homes/${await homeOf(p)}`, change: { name: "stolen" } },
  "/api/homes/[id]/lists": { make: async (p) => `/api/homes/${await homeOf(p)}/lists`, change: { source: "chart", name: "x.csv", rows: [{ person: "Stolen", text: "Aspirin 81 mg daily" }] } },
  "/api/people/[id]": { make: async (p) => `/api/people/${await personOf(p)}`, change: { name: "stolen" } },
  "/api/people/[id]/entries": { make: async (p) => `/api/people/${await personOf(p)}/entries`, change: { source: "order", lines: ["Aspirin 81 mg daily"] } },
  "/api/people/[id]/decisions": { make: async (p) => `/api/people/${await three(p, "Lamictal 25 mg twice daily")}/decisions`, change: { medicine: "lamotrigine", print: "x", how: "pharmacy" } },
  "/api/people/[id]/sheets": { make: async (p) => `/api/people/${await three(p)}/sheets`, change: { print: "x" } },
  "/api/people/[id]/question": { make: async (p) => `/api/people/${await three(p, "Lamictal 25 mg twice daily")}/question?medicine=lamotrigine&to=pharmacy` },
  "/api/entries/[id]": { make: async (p) => `/api/entries/${(await print(p, await three(p))).cards[0]!.lines.chart[0]!.id}`, change: { do: "fix", text: "Aspirin 81 mg daily" } },
  "/api/decisions/[id]": { make: async (p) => { const id = await three(p, "Lamictal 25 mg twice daily"), c = (await print(p, id)).cards[0]!; return `/api/decisions/${(await p.ok("POST", `/api/people/${id}/decisions`, { medicine: c.key, print: c.print, how: "pharmacy" })).decision.id}`; } },
  "/api/sheets/[id]": { make: async (p) => { const id = await three(p); return `/api/sheets/${(await p.ok("POST", `/api/people/${id}/sheets`, { print: (await print(p, id)).print })).sheet.id}`; } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/contact"];
