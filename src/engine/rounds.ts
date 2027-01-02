/** Minutes since midnight at the home, whatever clock the server uses. */
export function minuteAt(zone: string, now = new Date()): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]));
  return Number(p.hour) * 60 + Number(p.minute);
}
/** The date at the home, as 2027-01-31. */
export const dayAt = (zone: string, now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
const minutes = (c: string) => Number(c.slice(0, 2)) * 60 + Number(c.slice(3));
/** The next round after this minute of the day, and how long until then. Tomorrow's first round when today's are over. */
export function nextRound(rounds: string[], at: number): { clock: string; wait: number } | null {
  const all = [...rounds].sort((a, b) => minutes(a) - minutes(b)); if (!all.length) return null;
  const today = all.find((c) => minutes(c) > at);
  return today ? { clock: today, wait: minutes(today) - at } : { clock: all[0]!, wait: 1440 - at + minutes(all[0]!) };
}
export const clockWords = (c: string) => { const h = Number(c.slice(0, 2)), m = c.slice(3); return `${h % 12 || 12}${m === "00" ? "" : `:${m}`} ${h < 12 ? "am" : "pm"}`; };
export const waitWords = (n: number) => (n < 60 ? `${n} min` : n % 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n / 60} h`);
/** "8am, 12 pm, 20:00" as 24-hour times. Null when a part is not a time. */
export function readRounds(text: string): string[] | null {
  const out: string[] = [];
  for (const p of text.split(/[,;]|\band\b/).map((s) => s.trim().toLowerCase()).filter(Boolean)) {
    const m = /^(\d{1,2})(?::?(\d{2}))? ?(am|pm|a|p)?$/.exec(p); if (!m) return null;
    let h = Number(m[1]); const min = Number(m[2] ?? 0); if (m[3]) { if (h < 1 || h > 12) return null; h = (h % 12) + (m[3].startsWith("p") ? 12 : 0); }
    if (h > 23 || min > 59) return null; out.push(`${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`);
  }
  return out.length ? [...new Set(out)].sort() : null;
}
