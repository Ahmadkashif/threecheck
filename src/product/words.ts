export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
export const niceDate = (at: string, zone = "UTC") => new Date(at.length === 10 ? `${at}T12:00:00Z` : at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: zone });
export const niceTime = (at: string, zone: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: zone });
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Keeps a spreadsheet from running a cell as a formula. */
export const csv = (rows: (string | number | null)[][]) => `\ufeff${rows.map((r) => r.map((c) => { const s = c === null ? "" : typeof c === "number" ? String(c) : c.replace(/^(?=[=+\-@\t\r])/, "'"); return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }).join(",")).join("\r\n")}\r\n`;
