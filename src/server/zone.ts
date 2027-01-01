import { db } from "./db.ts";

/** Used while there is no home yet. */
export const DEFAULT_ZONE = "America/New_York";
type In = { id: string };

/** Each home has its own zone. What belongs to the whole workspace goes by the home that was added first. */
export function zoneOf(ws: In): { zone: string; known: boolean } {
  const r = db().prepare("select zone from home where workspace_id = ? order by created_at, rowid limit 1").get(ws.id) as { zone: string } | undefined;
  return { zone: r?.zone ?? DEFAULT_ZONE, known: !!r };
}

/** The day of a moment in a zone, such as "2027-01-04". */
export function dayIn(zone: string, moment: string | number | Date): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(moment)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
export const dayOf = (ws: In, moment: string | number | Date) => dayIn(zoneOf(ws).zone, moment);
/** Today in this workspace. */
export const today = (ws: In) => dayOf(ws, Date.now());
