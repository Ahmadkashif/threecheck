/**
 * Reads one medicine line ("Lamotrigine 25 mg tab, take 4 tabs by mouth twice daily") into parts that can be compared.
 * It keeps every word it did not understand in `left`, so nothing is dropped in silence.
 */
import { flat, NAMES, ORDERED } from "./data/names.ts";
import { type Act, orderWords } from "./orders.ts";
import { type Status, told } from "./status.ts";

export type Qty = { n: number; hi?: number; unit: string };
export type Step = {
  /** What is taken each time, as counted: 2 tablets, 10 mL, 1 patch. */
  count: Qty | null;
  /** The same dose by weight, when the line says it: 100 mg. One number for each ingredient. */
  mass: { n: number[]; hi?: number[]; unit: string } | null;
  /** Times in a day. Null when the line doesn't say. */
  perDay: [number, number] | null;
  /** 1 = every day, 2 = every other day, 7 = once a week. */
  every: number;
  week: string[];
  when: string[];
  clock: string[];
  /** How long this step lasts, in days. */
  days: number | null;
};
export type Line = {
  text: string; name: string; key: string | null; one: boolean; release: string | null;
  strength: { n: number[]; unit: string; per?: Qty } | null;
  form: string | null; route: string | null; steps: Step[]; prn: boolean; reason: string | null; most: Qty | null;
  /** What the line orders beside giving it. "unclear" is a condition or a "do not stop", which a person must read. */
  act: Act | null;
  /** The status another system gave it, when it came with one that we know. */
  status?: Status;
  stop: boolean; hold: boolean; start: string | null; end: string | null; cautions: string[]; conflicts: string[]; left: string[];
};

const NUM: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", twelve: "12", fourteen: "14", half: "0.5" };
const N = String.raw`\d+(?:\.\d+)?`, UNIT = "mg|mcg|g|meq|units|gr|%", COUNT = "tablet|capsule|ml|tsp|tbsp|puff|spray|drop|patch|suppository|application|packet|capful|unit|lozenge|gummy";
const toMg = (n: number, unit: string): [number, string] => (unit === "g" ? [n * 1000, "mg"] : unit === "mcg" ? [n / 1000, "mg"] : [n, unit]);
export const round = (n: number) => Math.round(n * 1e5) / 1e5;
const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** Spellings and abbreviations made the same. */
export function plain(text: string): string {
  let s = ` ${text.toLowerCase()} `.replace(/[\u2010-\u2015]/g, "-").replace(/[®™*]/g, " ").replace(/µ|μ/g, "mc").replace(/½/g, " 1/2 ").replace(/¼/g, " 1/4 ").replace(/(\d),(\d{3})\b/g, "$1$2");
  s = s.replace(/(^|\s)\.(\d)/g, "$10.$2");
  const dotted: [RegExp, string][] = [[/\bp\.? ?o\.?(?=[\s,;.x]|$)/g, "po"], [/\bb\.? ?i\.? ?d\b\.?/g, "bid"], [/\bt\.? ?i\.? ?d\b\.?/g, "tid"], [/\bq\.? ?i\.? ?d\b\.?/g, "qid"], [/\bq\.? ?o\.? ?d\b\.?/g, "qod"], [/\bq\.? ?d\b\.?/g, "qd"], [/\bp\.? ?r\.? ?n\b\.?/g, "prn"], [/\bq\.? ?h\.? ?s\b\.?/g, "qhs"], [/\bq\.? ?a\.? ?m\b\.?/g, "qam"], [/\bq\.? ?p\.? ?m\b\.?/g, "qpm"], [/\bh\.s\.?/g, "hs"], [/\ba\.c\.?/g, "ac"], [/\ba\.m\b\.?/g, "am"], [/\bp\.m\b\.?/g, "pm"], [/\bi\.?m\.(?=\s)/g, "im "], [/\bs\.?l\.(?=\s)/g, "sl "]];
  for (const [r, to] of dotted) s = s.replace(r, to);
  s = s.replace(/\bone and (?:a|one)[- ]half\b/g, "1.5").replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fourteen)[- ]and[- ](?:a|one)[- ]half\b/g, (_, w: string) => String(Number(NUM[w]) + 0.5)).replace(/\bone[- ]half\b|\bhalf (?:a|of a)\b/g, "0.5").replace(/\bone[- ]quarter\b/g, "0.25");
  s = s.replace(/(\d+)[ -]1\/2\b/g, (_, n: string) => String(Number(n) + 0.5)).replace(/(^|[\s(])1\/2(?=\s*-?(?:tab|cap|of|a\b|pill|po|by))/g, "$10.5").replace(/(^|[\s(])1\/4(?=\s*-?(?:tab|cap|of|a\b|pill))/g, "$10.25");
  s = s.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fourteen|half)\b/g, (w) => NUM[w]!);
  // "2 (two)" and "4 tablets (100 mg)" keep the number once and lose the brackets.
  s = s.replace(/\b(\d+(?:\.\d+)?) \((\d+(?:\.\d+)?)\)/g, (m, a: string, b: string) => (Number(a) === Number(b) ? a : m)).replace(/[()[\]"]/g, " ");
  s = s.replace(new RegExp(`(${N})[ -]*(mg|mcgs?|ug|gm?s?|grams?|meqs?|units?|iu|mls?|cc|tabs?|caps?|hrs?|h|days?|wks?|weeks?)\\b\\.?`, "g"), "$1 $2 ");
  const words: [RegExp, string][] = [
    [/\bmilligrams?\b|\bmgs\b/g, "mg"], [/\bmicrograms?\b|\bmcgs\b|\bug\b/g, "mcg"], [/\bgrams?\b|\bgms?\b/g, "g"], [/\bmeqs\b|\bmilliequivalents?\b/g, "meq"], [/\binternational units?\b|\bi\.?u\b\.?|\bunit\b/g, "units"], [/\b12 ?(noon)\b/g, "$1"], [/\bgrains?\b/g, "gr"],
    [/\bmls\b|\bcc\b|\bcc's\b|\bmilliliters?\b/g, "ml"], [/\bteaspoon(?:ful)?s?\b/g, "tsp"], [/\btablespoon(?:ful)?s?\b/g, "tbsp"],
    [/\btabs?\b\.?|\btablets\b|\bpills?\b|\bcaplets?\b/g, "tablet"], [/\bcaps?\b\.?|\bcapsules\b/g, "capsule"], [/\bpuffs\b|\binhalations?\b/g, "puff"], [/\bsprays\b/g, "spray"], [/\bdrops\b|\bgtts?\b/g, "drop"], [/\bpatches\b/g, "patch"], [/\bsuppositories\b|\bsupp\b/g, "suppository"], [/\bapplications\b/g, "application"], [/\bpackets\b/g, "packet"], [/\bcapfuls\b/g, "capful"],
    [/\bhours?\b|\bhrs?\b/g, "h"], [/\bwks?\b|\bweeks\b/g, "week"], [/\bdays\b/g, "day"], [/\bevery\b|\beach\b(?= day| morning| night| evening| h| \d)/g, "q"], [/\bdly\b|\beveryday\b/g, "daily"], [/&/g, " and "], [/\+/g, " and "],
    [/\bmondays?\b/g, "mon"], [/\btuesdays?\b|\btues\b/g, "tue"], [/\bwednesdays?\b|\bweds\b/g, "wed"], [/\bthursdays?\b|\bthurs?\b/g, "thu"], [/\bfridays?\b/g, "fri"], [/\bsaturdays?\b/g, "sat"], [/\bsundays?\b/g, "sun"],
  ];
  for (const [r, to] of words) s = s.replace(r, to);
  return s.replace(/\bq ?\. ?(?=\d|day|night|am|pm|morning|evening|other|week|h\b)/g, "q ").replace(/\bq(\d)/g, "q $1").replace(/\s+/g, " ").replace(/ ([,.;:])/g, "$1");
}

/** Takes a pattern out of the text and gives the match. */
class Rest {
  s: string;
  constructor(s: string) { this.s = s; }
  take(r: RegExp, keep = " "): RegExpExecArray | null { const m = r.exec(this.s); if (m) this.s = `${this.s.slice(0, m.index)}${keep}${this.s.slice(m.index + m[0].length)}`.replace(/\s+/g, " "); return m; }
}

const ROUTES: [string, RegExp][] = [
  ["feeding tube", /\b(?:by|via|per|through)? ?(?:the )?(?:g-?tube|gt|peg(?: tube)?|j-?tube|feeding tube|gastrostomy)\b/], ["under the tongue", /\b(?:sl|sublingual(?:ly)?|under (?:the )?tongue)\b/], ["rectum", /\b(?:pr|rectal(?:ly)?|per rectum|into (?:the )?rectum|in rectum)\b/],
  ["injection under the skin", /\b(?:subcutaneous(?:ly)?|subcu\b\.?|subq|sub-q|sc|sq|under (?:the )?skin)\b/], ["injection into muscle", /\b(?:im|intramuscular(?:ly)?)\b/], ["into a vein", /\b(?:iv|intravenous(?:ly)?)(?: push| bolus)?\b/],
  ["breathed in", /\b(?:by inhalation|inhal(?:e|ed|er)|via nebuli[sz]er|nebuli[sz]ed|by nebuli[sz]er|mdi)\b/], ["nose", /\b(?:intranasal(?:ly)?|nasal(?:ly)?|(?:in|into) (?:q |each |both |alternate )?nostrils?|(?:in|into) (?:the )?nose)\b/],
  ["both eyes", /\b(?:ou|(?:in|into|to) (?:both eyes|q eye|each eye))\b/], ["left eye", /\b(?:os|(?:(?:in|into|to) (?:the )?)?left eye)\b/], ["right eye", /\b(?:od|(?:(?:in|into|to) (?:the )?)?right eye)\b/], ["eye", /\b(?:ophthalmic|(?:in|into|to) (?:the )?(?:affected )?eyes?)\b/], ["ear", /\b(?:otic|(?:in |into |to )?(?:the |both |left |right |affected )*ears?)\b/],
  ["skin", /\b(?:topical(?:ly)?|transdermal(?:ly)?|(?:to|on) (?:the )?(?:affected )?(?:skin|areas?|rash|scalp|face)|to affected areas?)\b/], ["mouth", /\b(?:po|by mouth|oral(?:ly)?|per os|swallow)\b/],
];
const RELEASE: [string, RegExp][] = [["SR", /\b(?:sr|(?<!q )12 h release|sustained[- ]release)\b/], ["XL", /\b(?:xl|xr|la|cd|(?<!q )24 h release|xt)\b/], ["ER", /\b(?:er|cr|extended[- ]release|controlled[- ]release|long[- ]acting|ext\.? rel\.?|tr)\b/], ["DR", /\b(?:dr|ec|delayed[- ]release|enteric[- ]coated|del\.? rel\.?)\b/], ["ODT", /\b(?:odt|orally disintegrating|rapidly dissolving|dispersible)\b/]];
const WHEN: [string, RegExp][] = [
  ["bedtime", /\b(?:q ?hs|hs|at bed ?time|q bedtime|before bed|bedtime)\b/], ["morning", /\b(?:qam|q ?am|q morning|in (?:the )?(?:am|morning)|at breakfast|with breakfast|before breakfast|(?<!\bi )am|morning)\b/],
  ["noon", /\b(?:at noon|at lunch|with lunch|noon|midday)\b/], ["evening", /\b(?:qpm|q ?pm|q evening|in (?:the )?(?:evening|pm)|(?:at|with|before) (?:supper|dinner)|q supper|pm|evening)\b/], ["afternoon", /\b(?:in the afternoon|q afternoon|afternoon)\b/], ["bedtime", /\b(?:nightly|q ?night(?:ly)?|at night)\b/],
];
const span = (a?: string, b?: string): [number, number] => { const lo = Number(a), hi = Number(b ?? a); return [Math.min(lo, hi), Math.max(lo, hi)]; };

function step(r: Rest): Step {
  const out: Step = { count: null, mass: null, perDay: null, every: 1, week: [], when: [], clock: [], days: null }; let m: RegExpExecArray | null;
  // How long
  if ((m = r.take(/\b(?:x|for|times)\s*(?:(?:a|an) (?:total|additional) (?:of )?)?(\d+) ?(?:more |additional )?(day|week)s?\b/)) ?? (m = r.take(/\bx ?(\d+) ?(d)\b/))) out.days = Number(m[1]) * (m[2] === "week" ? 7 : 1);
  if (r.take(/\b(?:today only|today|on day 1|x ?1 dose|once only|1 time only|single dose)\b/)) { out.days = 1; out.perDay = [1, 1]; }
  // How often
  if (r.take(/\bq ?(?:other|second|2nd) day\b|\bqod\b|\balternate days\b|\bq 2 day\b/)) out.every = 2, out.perDay = [1, 1];
  else if ((m = r.take(/\bq (\d+)\.? ?(?:day|d)\b/))) { out.every = Number(m[1]); out.perDay = [1, 1]; }
  else if ((m = r.take(/\bq (\d+)(?: ?(?:-|to) ?(\d+))?[ .-]*(?:h\b|hourly)|\bq (\d+)(?: ?(?:-|to) ?(\d+))?(?= |$)|\b(\d+) ?(?:-|to) ?(\d+) h\b/))) { const [lo, hi] = span(m[1] ?? m[3] ?? m[5], m[2] ?? m[4] ?? m[6]); if (hi >= 24) { out.every = Math.round(hi / 24); out.perDay = [1, 1]; } else out.perDay = [Math.floor(24 / hi), Math.floor(24 / lo)]; }
  else if ((m = r.take(/\b(\d+)(?: ?(?:-|to) ?(\d+))? ?(?:x|times)? ?(?:a|per|\/|q)? ?week(?:ly)?\b|\b(once|twice) (?:a |per )?week(?:ly)?\b|\b(?:q )?week(?:ly)?\b/))) { const n = m[1] ? Number(m[1]) : m[3] === "twice" ? 2 : 1; out.perDay = [1, 1]; out.every = n === 1 ? 7 : round(7 / n); }
  else if (r.take(/\b(?:once (?:a |per )?|q |1 time (?:a|per) )?month(?:ly)?\b/)) { out.every = 30; out.perDay = [1, 1]; }
  else if ((m = r.take(/\b(?:(\d+)(?: ?(?:-|to) ?(\d+))? ?(?:x|times)) ?(?:a |per |\/|q )?(?:day|daily)?\b/))) out.perDay = span(m[1], m[2]);
  else if (r.take(/\bbid to tid\b/)) out.perDay = [2, 3];
  else if (r.take(/\btid to qid\b/)) out.perDay = [3, 4];
  else if (r.take(/\bbid\b|\btwice(?: (?:a |per )?(?:day|daily))?\b/)) out.perDay = [2, 2];
  else if (r.take(/\btid\b|\bthrice daily\b|\b3 time day\b/)) out.perDay = [3, 3];
  else if (r.take(/\bqid\b/)) out.perDay = [4, 4];
  // Clock times
  while ((m = r.take(/\b(?:at |and )?(1[0-2]|0?[1-9])(?::?([0-5]\d))? ?(am|pm)\b/))) { const h = (Number(m[1]) % 12) + (m[3] === "pm" ? 12 : 0); out.clock.push(`${String(h).padStart(2, "0")}:${m[2] ?? "00"}`); }
  while ((m = r.take(/\b(?:at )?([01]\d|2[0-3]):?([0-5]\d)\b(?! ?(?:mg|mcg|units|ml))/))) out.clock.push(`${m[1]}:${m[2]}`);
  // Times of day
  if (r.take(/\b(?:with|before|after|at|ac|q) ?(?:q |each )?meals?\b|\bac\b/)) { out.when.push("meals"); const bed = /\bq?hs\b|bedtime/.test(r.s); out.perDay ??= bed ? [4, 4] : [3, 3]; }
  for (const [w, re] of WHEN) if (r.take(re)) { while (r.take(re)); if (!out.when.includes(w)) out.when.push(w); }
  // Days of the week
  if ((m = r.take(/\b(?:on |q )?mon ?(?:through|thru|to|-) ?(fri|sat|sun)\b/))) out.week = WEEK.slice(0, WEEK.indexOf(m[1]!) + 1);
  else if (r.take(/\bweekdays\b/)) out.week = WEEK.slice(0, 5);
  else while ((m = r.take(/\b(?:on |q |and )*(mon|tue|wed|thu|fri|sat|sun)\b,?(?: and)?/))) if (!out.week.includes(m[1]!)) out.week.push(m[1]!);
  out.week.sort((a, b) => WEEK.indexOf(a) - WEEK.indexOf(b));
  if (r.take(/\b(?:once daily|once (?:a|per) day|once in 24 h|qd|q ?day|daily|(?:a|per) day|\/ ?day|1 time daily)\b/)) out.perDay ??= [1, 1];
  while (r.take(/\b(?:qd|daily|a day|q ?day)\b/));
  if (r.take(/\bonce\b/)) out.perDay ??= [1, 1];
  if (!out.perDay) { const n = Math.max(out.when.length, out.clock.length); if (n) out.perDay = [n, n]; else if (out.week.length) out.perDay = [1, 1]; }
  return out;
}

const pair = (a: string, b?: string) => { const n = Number(a), hi = b ? Number(b) : undefined; return hi !== undefined && hi !== n ? { n: Math.min(n, hi), hi: Math.max(n, hi) } : { n }; };
/** The amount taken: "2 tablets", "take 100 mg", "1 po". */
function amount(r: Rest, st: Step, form: string | null) {
  let m: RegExpExecArray | null;
  if ((m = r.take(new RegExp(`\\b(?:take|give|use|inhale|apply|instill|insert|inject|place|chew|dissolve|drink|swallow)? ?(${N})(?: ?(?:-|to|or) ?(${N}))? ?(${COUNT})\\b(?! ?(?:strength|bottle))`)))) st.count = { ...pair(m[1]!, m[2]), unit: m[3]! };
  if ((m = r.take(new RegExp(`\\b(?:take|give|inject|dose:?|to|total of|for a total of|equals|=|total dose:?) ?(${N})(?: ?(?:-|to) ?(${N}))? ?(mg|mcg|g|meq|units)\\b(?: total)?(?: dose)?`)))) { const [n, unit] = toMg(Number(m[1]), m[3]!); st.mass = { n: [round(n)], unit, ...(m[2] ? { hi: [round(toMg(Number(m[2]), m[3]!)[0])] } : {}) }; }
  if (!st.count && (m = r.take(new RegExp(`(?:^|[\\s,#])(?:take |give |use |apply |inhale )?(${N})(?: ?(?:-|to|or) ?(${N}))?(?![\\d.]*\\.\\d)(?= ?(?:$|[,.;]|by mouth|po\\b|or |q\\b|at\\b|in\\b|a\\b|as\\b|prn))`)))) st.count = { ...pair(m[1]!, m[2]), unit: form ?? "dose" };
  // "Keppra 1500 twice a day": too large to be a number of tablets, so it is a weight with its unit missing.
  if (st.count?.unit === "dose" && !st.mass && (st.count.n > 4 || st.count.n % 0.5)) { st.mass = { n: [st.count.n], unit: "?" }; st.count = null; }
  if (!st.count && (m = r.take(/\b(?:take|give|apply) (?:a|an|the)? ?(tablet|capsule|patch|application)\b/))) st.count = { n: 1, unit: m[1]! };
}

const FILL = /\b(?:take|give|use|apply|inhale|inject|instill|insert|place|chew|dissolve|drink|swallow|by|as|and|then|the|a|an|of|for|to|in|on|at|with|is|per|tablet|capsule|dose|doses|oral|route|directed|water|start|starting|tab|po|solution|suspension|syrup|liquid|sig|rx|total|times?|day|continues?|include|patient|he|she|takes?|taking|currently|also|usp|hcl|sod|pot|hbr|hydrochloride|sodium|only|until|finished|gone|all|mouth|x)\b|[^\w\s%]/g;

export function readLine(text: string): Line {
  const out: Line = { text: text.trim(), name: "", key: null, one: false, release: null, strength: null, form: null, route: null, steps: [], prn: false, reason: null, most: null, act: null, stop: false, hold: false, start: null, end: null, cautions: [], conflicts: [], left: [] };
  const list = told(text), raw = ` ${list.text} `, r = new Rest(plain(list.text)); let m: RegExpExecArray | null;
  // Writing that is often misread. These are asked about, never quietly fixed.
  if (/\d\.0(?!\d)\s*(?:mg|mcg|g|ml|units?)?\b/i.test(raw)) out.cautions.push("A zero after the point, as in 1.0, can be misread as 10.");
  if (/(^|[^\d])\.\d/.test(raw)) out.cautions.push("No zero before the point, as in .5, can be misread as 5.");
  if (/\bq\.?\s?o\.?\s?d\b/i.test(raw)) out.cautions.push("QOD can be misread as daily. Every other day is safer.");
  else if (/\bq\.?\s?d\b/i.test(raw)) out.cautions.push("QD can be misread. Daily is safer.");
  if (/\d\s*u\b/i.test(raw)) out.cautions.push("U for units can be misread as 0.");
  // Dates
  const iso = (d: RegExpExecArray, i: number) => { const y = Number(d[i + 2] ?? 0); return y ? `${y < 100 ? 2000 + y : y}-${d[i]!.padStart(2, "0")}-${d[i + 1]!.padStart(2, "0")}` : null; };
  let stopDate = false; if ((m = r.take(/\b(?:until|through|thru|(?:stop|discontinued?|d\/c)(?: on| date:?| effective| as of)?|end(?:s|ing)?(?: on| date:?)?) (\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/))) { out.end = iso(m, 1); stopDate = /^(?:stop|d)/.test(m[0]); }
  if ((m = r.take(/\b(?:start(?:ing|ed)?(?: on| date:?)?|from|on|effective) (\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/))) out.start = iso(m, 1);
  // The order word, apart from the name
  const said = orderWords(r.s); r.s = said.text; out.act = said.act; out.stop = said.act === "stop"; out.hold = said.act === "hold"; out.conflicts.push(...said.say); r.take(/^\s*(?:new )?orders?\s*[:-]/);
  // The medicine
  const words = flat(r.s.replace(/(\d)\.(\d)/g, "$1p$2")), found = ORDERED.filter((n) => ` ${words} `.includes(` ${n} `)).map((n) => ({ n, at: ` ${words} `.indexOf(` ${n} `), k: NAMES.get(n)! })).sort((a, b) => a.at - b.at || b.n.length - a.n.length);
  // "Stop Xyz while on warfarin" stops Xyz, which we don't know, and not warfarin.
  const aimed = said.after ? found.filter((f) => ` ${flat(said.name)} `.includes(` ${f.n} `)) : found, first = aimed[0];
  if (first) {
    const same = found.filter((f) => f.k.key === first.k.key); out.key = first.k.key; out.one = same.some((f) => f.k.one); out.release = same.map((f) => f.k.release).find(Boolean) ?? null; out.name = first.n;
    for (const f of same) r.take(new RegExp(`\\b${f.n.split(" ").join("[^a-z0-9]+")}\\b`));
    const others = new Set(found.filter((f) => f.k.key !== first.k.key && !first.k.key.includes(f.k.key) && f.at >= first.at + first.n.length).map((f) => f.k.key)); if (others.size) out.conflicts.push(`This line also names ${[...others].join(" and ")}. Put one medicine on each line.`);
  } else if (said.act) { out.name = said.name; if (said.name) r.s = r.s.replace(said.name, " "); } else if ((m = /^[\s\W]*([a-z][a-z' /-]*?[a-z])(?=[\s,.:-]*(?:\d|\b(?:take|give|apply|po|by|q|qd|bid|tid|qid|qod|qhs|qam|qpm|daily|prn|tablet|capsule|inhale|inject|instill|insert|place)\b|$))/.exec(r.s))) { out.name = m[1]!.replace(/^(?:(?:the|patient|he|she|is|are|on|and|also|currently|taking|takes?|include[sd]?|medications?|remains|a|total|of|start(?:ing)?|begin|new|orders?|add|resume|restart|continues?|give)[\s:,-]+)+/, "").trim(); r.s = r.s.replace(m[1]!, " "); }
  const releases = RELEASE.filter(([, re]) => r.take(re)).map(([k]) => k); if (releases[0]) out.release = releases.find((x) => x !== "ER") ?? releases[0];
  r.take(/\b(?:dispense|disp|qty|quantity)[: ]*#? ?\d+(?: ?(?:tablet|capsule|ml))?\b|# ?\d+(?: ?\w+)? ?month ?supply|# ?\d+\b/); r.take(/\b(?:with )?\d+ refills?\b|\brefills?(?: x)?[: ]*\d*(?: ?(?:year|months?))?\b/);
  if (/\bthen (?:only )?(?:as needed|prn|if needed)\b/.test(r.s)) out.conflicts.push("It changes to only when needed part of the way. Compare it by eye.");
  // At most
  if ((m = r.take(new RegExp(`\\b(?:max(?:imum)?(?: of| dose)?|not to exceed|do not exceed|no more than|up to) ?(${N}) ?(${UNIT}|${COUNT}|doses?|times)? ?(?:in|per|\\/|a|q|within)? ?(?:24 h|day|daily)\\b`)))) out.most = { n: Number(m[1]), unit: (m[2] ?? "dose").replace("doses", "dose") };
  // Only when needed, and why
  if ((m = r.take(/\b(?:prn|(?:as|when|if|only as) needed|as nec(?:essary)?)\b(?: ?(?:for |: ?|due to )?(?!basis|at |with |by |in |on |to |every |daily|bid|tid|qid|qhs|hs\b)([a-z][a-z /,-]*?)(?=$|[.;]|\d|\b(?:and|q|po|take|max|may|not|do)\b))?/))) { out.prn = true; out.reason = m[1]?.trim().replace(/[ ,]+$/, "") || null; }
  if (!out.reason && (m = r.take(/\b(?:for|to treat|dx:?|indication:?) (?!\d|a total|an additional|the )([a-z][a-z /-]{2,40}?)(?=$|[.;,]|\d|\b(?:and|q|po|take|max|may|not|do)\b)/))) out.reason = m[1]!.trim();
  // Strength: the first weight on the line
  if ((m = r.take(new RegExp(`(?<!take |give |inject |total of |dose of |to )(?<![\\d.])(${N})(?: ?(?:${UNIT}))?((?: ?[/-] ?${N}(?: ?(?:${UNIT}))?)*) ?(${UNIT})(?: ?(?:/|per|in) ?(${N})? ?(ml|h|puff|spray|dose|day|actuation|patch))?(?![a-z])`)))) {
    const all = [...m[0].matchAll(new RegExp(`(${N}) ?(${UNIT})?`, "g"))].map((x) => [Number(x[1]), x[2] ?? m![3]!] as [number, string]), k = m[5] ? all.length - (m[4] ? 1 : 0) : all.length, mg = all.slice(0, k).map(([n, u]) => toMg(n, u));
    out.strength = { n: mg.map(([n]) => round(n)), unit: mg[0]![1], ...(m[5] === "ml" ? { per: { n: Number(m[4] ?? 1), unit: "ml" } } : {}) }; if (m[5] === "day" && !/\bpatch\b/.test(r.s)) r.s += " daily ";
  } else if ((m = r.take(new RegExp(`(?:^|\\s)(${N}) ?/ ?(${N})(?= |,|$)`)))) out.strength = { n: [Number(m[1]), Number(m[2])], unit: "mg" };
  // The form, the route
  if ((m = /\b(tablet|capsule|patch|suppository|cream|ointment|lotion|gel|solution|suspension|syrup|liquid|elixir|powder|inhaler|spray|drops?|shampoo|foam|lozenge)\b/.exec(r.s))) out.form = m[1]!; r.take(/\b(?:cream|ointment|lotion|gel|elixir|powder|inhaler|shampoo|foam|chewable)\b/);
  for (const [k, re] of ROUTES) if ((m = r.take(re))) { out.route = k; while (r.take(re)); break; }
  if (!out.route && out.form === "patch") out.route = "skin";
  if (out.key?.startsWith("insulin")) { out.route ??= "injection under the skin"; r.take(/\binsulin\b/); }
  // The steps: "2 tabs today, then 1 tab daily for 4 days", "2 mg in the morning and 3 mg at bedtime"
  const q = `(?:take |give )?${N}(?: ?(?:-|to) ?${N})? ?(?:${COUNT}|${UNIT})?`, cut = new RegExp(`(?:,? ?\\bthen\\b,? ?|(?:,| and|;) ?(?=${q}[^,;]*\\b(?:am|pm|morning|evening|bedtime|noon|qhs|qam|qpm|night|supper|dinner|lunch|afternoon|mon|tue|wed|thu|fri|sat|sun|all other day|other day)\\b))`, "g");
  const pieces = r.s.split(cut).filter((p) => /\d|\bq|daily|bid|tid|qid|night|bedtime|morning|evening|noon|week|mon|tue|wed|thu|fri|sat|sun|other day/.test(p)), rest: string[] = [];
  const lead = pieces.length > 1 && !/\b(?:today|once|q|daily|bid|tid|qid|am|pm|morning|evening|bedtime|night|noon|day|mon|tue|wed|thu|fri|sat|sun|qhs|qam|qpm)\b/.test(pieces[0]!) ? pieces.shift()! : ""; if (lead) rest.push(lead);
  for (const p of pieces.length ? pieces : [r.s]) {
    const t = new Rest(` ${p} `); if (t.take(/\b(?:all|the)? ?other day(?: of the week)?\b/)) { const st = step(t); st.week = WEEK.filter((d) => !out.steps.some((x) => x.week.includes(d))); st.perDay ??= [1, 1]; amount(t, st, out.form); out.steps.push(st); rest.push(t.s); continue; }
    const st = step(t); amount(t, st, out.form); out.steps.push(st); rest.push(t.s);
  }
  // A weight in a later step belongs to that step. With one weight on the whole line it is the dose.
  const s = out.strength, both = new RegExp(`${N} (?:mg|mcg|g|meq) ?[,=-]? ?${N} (?:ml|tsp|tbsp)\\b`).test(plain(list.text)); // "750 mg (7.5 mL)" is one dose said twice
  for (const [i, st] of out.steps.entries()) {
    if (!st.mass && i > 0 && (m = new RegExp(`(${N}) ?(mg|mcg|g|meq|units)\\b`).exec(rest[rest.length - out.steps.length + i] ?? ""))) { const [n, u] = toMg(Number(m[1]), m[2]!); st.mass = { n: [round(n)], unit: u }; rest[rest.length - out.steps.length + i] = rest[rest.length - out.steps.length + i]!.replace(m[0], " "); }
    if (s && st.count?.n && st.count.unit !== "dose" && s.unit !== "%") {
      const by = s.per ? (st.count.unit === "ml" ? 1 : st.count.unit === "tsp" ? 5 : st.count.unit === "tbsp" ? 15 : NaN) / s.per.n : ["ml", "tsp", "tbsp"].includes(st.count.unit) ? (both ? 1 / st.count.n : NaN) : 1, times = (k: number) => s.n.map((x) => round(x * k * by));
      if (Number.isFinite(by)) { const worked = times(st.count.n); if (st.mass && !st.mass.hi && s.n.length === 1 && s.unit === st.mass.unit && Math.abs(worked[0]! - st.mass.n[0]!) > 1e-6 && Math.abs(st.mass.n[0]! - s.n[0]!) > 1e-6) out.conflicts.push(`The line disagrees with itself: ${st.count.n} ${st.count.unit} of ${s.n[0]} ${s.unit} is ${worked[0]} ${s.unit}, not ${st.mass.n[0]} ${s.unit}.`); st.mass = { n: worked, unit: s.unit, ...(st.count.hi ? { hi: times(st.count.hi) } : {}) }; }
    } else if (s && !st.mass && !s.per && s.unit !== "%") st.mass = { n: [...s.n], unit: s.unit };
  }
  // "Stop 1/5/2027: Xyz", with no dose, is a stop order and not the end of a dose.
  if (stopDate && !out.strength && out.steps.every((s) => !s.count && !s.mass && !s.perDay)) { out.stop = true; out.act = "stop"; }
  // What the other system says about it: in use, stopped or on hold, and until when.
  out.conflicts.push(...list.say); if (list.is) out.status = list.is;
  if (list.is === "stop") { out.stop = true; out.hold = false; out.act = "stop"; } else if (list.is === "hold" && !out.stop) { out.hold = true; out.act = "hold"; } else if (list.is === "active" && out.stop) out.conflicts.push("Its status says it is in use, and its words say stop.");
  if (list.end) { if (out.end && out.end !== list.end) out.conflicts.push(`It gives two days to end: ${out.end} and ${list.end}.`); out.end = out.end && out.end < list.end ? out.end : list.end; }
  out.left = [...new Set(rest.join(" ").replace(FILL, " ").split(/\s+/).filter((w) => w && (w !== "q" || out.steps.some((s) => !s.perDay))))];
  return out;
}

/** Cuts a pasted list or a sentence into one line for each medicine. */
export function splitLines(text: string): string[] {
  const out: string[] = [];
  for (const row of text.split(/\n|;/)) {
    // A new medicine starts at a comma or "and" when a name follows and the part before it already has a dose or a time.
    let rest = row.trim(), from = 0; const cut = /,? and (?:also )?|, (?:and )?/g; let m: RegExpExecArray | null;
    while ((m = cut.exec(rest))) {
      const before = rest.slice(from, m.index), after = rest.slice(m.index + m[0].length), next = ` ${flat(after)} `, known = ORDERED.some((n) => next.startsWith(` ${n} `));
      if (/\d|daily|\bprn\b|needed|bedtime/i.test(before) && /[a-z]{3}/i.test(before) && (known || /^[A-Z][a-z-]{3,}(?: [A-Z][\w-]*)* \d/.test(after)) && !/^(?:take|give|then)\b/i.test(after)) { out.push(before); from = m.index + m[0].length; }
    }
    out.push(rest.slice(from));
  }
  return out.map((l) => l.replace(/^\s*(?:\d{1,2}[.)]|[-\u2022*])\s+/, "").trim()).filter((l) => /[a-z]{2}/i.test(l));
}
