/** Finds which medicine a line is about when we don't know its name, by looking for the names already on this person's papers. */
import { flat, NAMES } from "./data/names.ts";
import type { Line } from "./line.ts";

export const idOf = (l: Line) => l.key ?? `? ${flat(l.name) || "name not read"}`;
const has = (text: string, name: string) => !!name && ` ${text} `.includes(` ${name} `);

/** Gives each line the key of its medicine. An order to stop, hold or change goes to the one medicine that it names. */
export function makePlacer(lines: Line[]): (l: Line) => string {
  const names = new Map<string, string>(); for (const l of lines) if (!l.key && !l.act && flat(l.name)) names.set(idOf(l), flat(l.name));
  return (l) => {
    const own = idOf(l); if (l.key || !l.act || names.has(own)) return own;
    const inside = (text: string) => { const hits = [...names].filter(([, n]) => has(text, n)); return hits.filter(([k, n]) => !hits.some(([j, longer]) => j !== k && has(longer, n))).map(([k]) => k); };
    const hits = inside(flat(l.name)), wide = l.name ? [] : inside(flat(l.text)), one = hits.length ? hits : wide;
    return one.length === 1 ? one[0]! : own;
  };
}
const words = new Map<string, string[]>(); for (const [n, k] of NAMES) words.set(k.key, [...(words.get(k.key) ?? []), n]);
/** Every way this row's medicine is written: on the papers, and the brands we know. */
export const rowNames = (key: string, have: Record<string, Line[]>) => [...new Set([...(words.get(key) ?? []), ...Object.values(have).flat().filter((l) => !l.act || l.key).map((l) => flat(l.name))])].filter(Boolean);

/** How many letters must change to turn one into the other. Stops counting after 2. */
function apart(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3; let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length]!;
}
/** Is this line's name close in spelling to that medicine's, or part of it? Only asked when we don't know at least one of them. */
export function alike(l: Line, other: Line, key: string): boolean {
  const mine = flat(l.key ? l.name : l.text), names = [flat(other.name), ...(words.get(key) ?? [])].filter(Boolean); if (!mine || (other.act && !other.key)) return false;
  if (!l.act && names.some((n) => has(mine, n) || has(n, mine))) return true;
  const a = mine.split(" ").filter((w) => w.length >= 5 && !NAMES.has(w)), b = names.flatMap((n) => n.split(" ")).filter((w) => w.length >= 5);
  return a.some((x) => b.some((y) => x !== y && apart(x, y) <= (Math.min(x.length, y.length) >= 8 ? 2 : 1)));
}
