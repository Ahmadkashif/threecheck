import { z } from "zod";
import type { Finding, Source } from "../engine/match.ts";
import { readRounds } from "../engine/rounds.ts";

export type HomeRow = { id: string; name: string; zone: string; rounds: string; pharmacy: string; pharmacy_fax: string; created_at: string };
export type PersonRow = { id: string; home_id: string; name: string; prescriber: string; prescriber_fax: string; created_at: string };
export type EntryRow = { id: string; person_id: string; source: Source; text: string; file_id: string | null; by_name: string; ended_at: string | null; created_at: string };
export type How = "pharmacy" | "prescriber" | "fine";
export type DecisionRow = { id: string; person_id: string; medicine: string; print: string; how: How; note: string; shown: string; by_name: string; undone_at: string | null; created_at: string };
export type SheetRow = { id: string; person_id: string; home_name: string; person_name: string; print: string; rows: string; by_name: string; created_at: string };
/** One medicine for one person, as the pages show it. */
export type Card = {
  key: string; name: string; state: "mismatch" | "ask" | "agree"; findings: Finding[]; print: string;
  lines: Record<Source, { id: string; text: string; file: string | null; at: string; by: string; dose: string; often: string; when: string; more: string; cautions: string[] }[]>;
  decision: DecisionRow | null;
  /** settle: nobody has dealt with it. waiting: somebody was asked. done: a person said it is fine. agree: nothing to do. stopped: only the stop order is left. */
  box: "settle" | "waiting" | "done" | "agree" | "stopped";
  next: { clock: string; wait: number } | null;
};
export const HOW: Record<How, string> = { pharmacy: "Asked the pharmacy", prescriber: "Asked the prescriber", fine: "Looked at it, and the papers mean the same" };
export const ZONES: Record<string, string> = { "America/New_York": "Eastern", "America/Chicago": "Central", "America/Denver": "Mountain", "America/Phoenix": "Arizona", "America/Los_Angeles": "Pacific", "America/Anchorage": "Alaska", "Pacific/Honolulu": "Hawaii" };

const text = (max: number) => z.string().trim().max(max);
export const NewHome = z.object({
  name: text(80).min(1, "Give the home a name."),
  zone: z.string().refine((z) => z in ZONES, "Choose a time zone from the list.").default("America/New_York"),
  rounds: z.string().max(200).default("8 am, 12 pm, 4 pm, 8 pm").transform((s, c) => { const r = readRounds(s); if (!r || r.length > 12) { c.addIssue({ code: "custom", message: "Write the hours like this: 8 am, 12 pm, 4 pm, 8 pm" }); return z.NEVER; } return r; }),
  pharmacy: text(120).default(""), pharmacyFax: text(40).default(""),
});
export type NewHome = z.output<typeof NewHome>;
export const NewPerson = z.object({ homeId: z.string().min(1), name: text(80).min(1, "Give a name or initials."), prescriber: text(120).default(""), prescriberFax: text(40).default("") });
export type NewPerson = z.output<typeof NewPerson>;
export const ChangePerson = NewPerson.partial({ homeId: true });
const source = z.enum(["order", "label", "chart"]);
const line = text(300).min(2);
export const NewEntries = z.object({
  source, lines: z.array(line).min(1, "Add at least one line.").max(60),
  /** change: takes the place of what is here for the same medicine. all: this paper is the full list. beside: keep the old one too. */
  mode: z.enum(["change", "all", "beside"]).default("change"), fileId: z.string().max(64).nullish(),
});
export type NewEntries = z.output<typeof NewEntries>;
export const ChangeEntry = z.union([z.object({ do: z.literal("fix"), text: line }), z.object({ do: z.literal("end") }), z.object({ do: z.literal("back") })]);
export type ChangeEntry = z.output<typeof ChangeEntry>;
export const Lists = z.object({ source, name: text(200), rows: z.array(z.object({ person: text(80).min(1), text: line })).min(1).max(5000), mode: z.enum(["change", "all"]).default("all") });
export type Lists = z.output<typeof Lists>;
export const NewDecision = z.object({ medicine: z.string().min(1).max(200), print: z.string().min(1).max(100), how: z.enum(["pharmacy", "prescriber", "fine"]), note: text(500).default("") });
export type NewDecision = z.output<typeof NewDecision>;
export const SetSigner = z.object({ userId: z.string().min(1).max(100), sign: z.boolean(), told: z.boolean() });
