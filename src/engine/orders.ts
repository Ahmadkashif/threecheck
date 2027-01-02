/**
 * Finds the order word on a line (stop, hold, change of dose) apart from the medicine's name, so that it counts whether or not we know the name.
 * A condition ("hold if", "then stop", "do not stop") is never read as a plain stop, and never dropped either: it becomes a question.
 */
export type Act = "stop" | "hold" | "change" | "unclear";
const STOP = String.raw`discontinu\w*|d ?\/ ?c(?:'?e?d)?|d\.c\.?|dc(?:'?e?d)?|stop(?:s|ped|ping)?|ceas(?:e[ds]?|ing)|cancel\w*|terminat(?:e[ds]?|ing)|quit|completed|finished|ended|no longer(?: (?:needed|needs?|takes?|taking|on|to take|given|gets?|required|uses?|used))?|(?:taken|is|now|stays?|comes?|came) off(?: of)?|(?:do not|don't|never|not to) (?:be )?(?:given?|taken?|use|administer)`;
const HOLD = String.raw`(?:on |put on )?hold(?:s|ing)?|held|withh(?:old|eld)(?:ing)?|paus(?:e[ds]?|ing)|suspend(?:s|ed|ing)?|skip(?:ped|ping)?`;
const CHANGE = String.raw`(?:increas|decreas|reduc|rais|adjust|titrat|switch|replac|convert|taper|wean|doubl|halv)(?:es?|ed|ing|s)?|chang(?:e|ed|ing)|lower(?:ed|ing)?|instead of|in place of`;
const ANY = new RegExp(String.raw`(?<![\w/])(?:(do not|don't|never|not to|not|without) (?:be )?(?=(?:${STOP}|${HOLD}|${CHANGE})(?![\w])))?(?:(${STOP})|(${HOLD})|(${CHANGE}))(?![\w])`, "g");

/** Words that may stand between the order word and the name. */
const LEAD = new Set("the a an of for use giving give taking take order orders new all any both his her their this that these those patient resident client please medication medications medicine medicines med meds drug drugs pill pills tablet capsule current previous prior old existing start starting begin add resume restart continue everything from dose doses it them and also rx he she is are was has been be to should will must can may now".split(" "));
/** Words where a name ends. */
const BREAK = new Set("due because per effective today tonight tomorrow yesterday now as since after before on at until immediately by with to from and or but then while when if in is are was were has have had been be should will must may for take give apply po daily bid tid qid qod qhs qam qpm q qd prn once twice mouth am pm morning evening bedtime night nightly noon tablet capsule patch drop puff ml dose doses order orders patient resident asap reason note signed date".split(" "));
export const MARK = "\u00a7";
/** The name on a piece of the line: the first words that are neither small words nor directions. */
function nameIn(piece: string): string {
  const out: string[] = [];
  for (const t of piece.match(/[a-z][a-z'/-]*|[\d.]+|[^\s]/g) ?? []) {
    const word = /^[a-z]{2}/.test(t) || (out.length > 0 && /^[a-z]$/.test(t)); if (!out.length && (!/[a-z\d]/.test(t) || LEAD.has(t) || LEAD.has(t.replace(/'s?$/, "")))) continue;
    if (!word || BREAK.has(t) || out.length === 4) break; out.push(t);
  }
  return out.join(" ").replace(/['/-]+$/, "");
}
const VITAL = /\bfor (?:an? |any |low |high )?(?:sbp|dbp|bp|blood|hr|heart|pulse|rr|resp\w*|systolic|diastolic|sedation|somnolence|drowsiness|lethargy|loose|diarrhea|glucose|bg|bs|fsbs|inr|temp\w*)\b/;
export type Said = { text: string; act: Act | null; name: string; after: boolean; say: string[] };
/** `text` is the line in plain spelling. The order words are taken out of it and leave a mark. */
export function orderWords(line: string): Said {
  const say = new Set<string>(), acts: Act[] = []; let s = line.replace(/’/g, "'");
  s = s.replace(new RegExp(String.raw`\b(?:until|til|till|unless)\s+(?:(?:it|is|they|are|he|she|has|been|all|told|to|otherwise|further|dr|doctor|prescriber|md|says)\s+)*(?:${STOP}|notice)(?!\w)`, "g"), " ");
  s = s.replace(new RegExp(String.raw`(?:,|\b(?:then|and))?\s*\b(?:${STOP}) after (\d+) (day|week)s?\b`, "g"), " for $1 $2 ");
  let out = "", from = 0; ANY.lastIndex = 0;
  for (let m = ANY.exec(s); m; m = ANY.exec(s)) {
    const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length), near = after.split(/[.;]/, 1)[0]!, word = m[2] ?? m[3] ?? m[4]!; let act: Act = m[2] ? "stop" : m[3] ? "hold" : "change";
    // The same words used for something else.
    if (/^(?:stop|quit)/.test(word) && /^ (?:smoking|drinking|bleeding|seizures?|itching|diarrhea|vomiting|nausea|cough(?:ing)?|pain)\b(?! (?:med|pill|tab))/.test(after)) continue;
    if (/hold/.test(word) && /^ (?:your |the |his |her )?(?:breath|under|in (?:the )?(?:mouth|cheek)|upright)/.test(after)) continue;
    if (/(?:give|take|use|administer)n?$/.test(word) && /^ (?:it )?(?:with|within|if|at|after|before|more|together|while|in|on an?|by)\b/.test(after)) continue;
    if (m[4] && (/\b(?:for|with) $/.test(before) || (/\bto $/.test(before) && /\d/.test(before)) || (/^chang/.test(word) && /^ (?:the |your )?(?:patch|dressing|site|pad|needle|position)/.test(after)) || (/^lower/.test(word) && /^ (?:back|leg|abd|ext|lip|eyelid|lid)/.test(after)))) continue;
    if (/^(?:completed|finished|ended)$/.test(word) && /\b(?:until|when|once|if) (?:\w+ ){0,2}$/.test(before)) continue;
    if (m[1]) { act = "unclear"; say.add("It says not to stop, hold or change something. Read it yourself."); }
    else if (act !== "change" && (/\b(?:if|unless|when)\b/.test(near) || VITAL.test(near) || /\b(?:if|when)\b[^.;]*$/.test(before))) { act = "unclear"; say.add("It says to stop or hold only in some cases. Read it yourself."); }
    else if (act === "stop" && /\d/.test(before) && /(?:\bthen|\band|,) *$/.test(before) && !/[a-z\d]/.test(near)) { out += s.slice(from, m.index); from = m.index + m[0].length; if (!/\b(?:for|x|times) ?\d+ ?(?:day|week|d\b)/.test(before)) { acts.push("unclear"); say.add("It says to stop later, but not when."); } continue; }
    else if (/^(?:taper|wean|doubl|halv)/.test(word)) say.add("It says to change the dose in steps or by a share. Read it yourself.");
    acts.push(act); out += `${s.slice(from, m.index)} ${MARK} `; from = m.index + m[0].length;
  }
  s = out + s.slice(from);
  if (acts.includes("change")) {
    // "From 10 mg to 20 mg", "10 mg to 20 mg": only the new dose counts.
    const freq = "once|twice|daily|bid|tid|qid|q|at|half";
    s = s.replace(new RegExp(String.raw`\bfrom (?=\d|(?:${freq})\b)[^;]*?\bto (?=\d|(?:${freq})\b)`), " to ").replace(/\b\d+(?:\.\d+)? ?(?:mg|mcg|g|meq|units|ml|tablet|capsule)\b[^;§]*?(?:\bto|->|=>) (?=\d+(?:\.\d+)? ?(?:mg|mcg|g|meq|units|ml|tablet|capsule)\b)/, " to ");
    s = s.replace(new RegExp(String.raw`(\b\d[^§;]*)${MARK}(?=[^;]*\bto \d)`), (_, old: string) => `${old.replace(/\b\d[^;]*$/, " ")}${MARK}`);
    if (/\bby \d/.test(s)) { say.add("It says by how much to change, not the new dose."); s = s.replace(/\bby \d+(?:\.\d+)? ?(?:mg|mcg|g|meq|units|ml|tablet|capsule|%)?/, " "); }
  }
  const act = (["stop", "hold", "unclear", "change"] as const).find((a) => acts.includes(a)) ?? null;
  const [lead = "", ...rest] = s.split(MARK), first = nameIn(lead), next = rest.map((p) => (first && /^\s*(?:for|if|when|unless)\b/.test(p) ? "" : nameIn(p))).find(Boolean) ?? "";
  return { text: s.replace(/\s+/g, " "), act, name: act ? next || first || (acts.includes("change") ? rest.map((p) => nameIn(p.replace(/^\s*(?:to|from)\b/, ""))).find(Boolean) ?? "" : "") : "", after: !!next, say: [...say] };
}
