import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { Source } from "../engine/match.ts";
import { record } from "../server/audit.ts";
import { saveFile } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import { addEntries, addHome, addPerson, decide, type Desk, sheetOf, sign } from "./homes.ts";
import { NewEntries, NewHome, NewPerson } from "./types.ts";

/** A made-up order form, so there is a paper to open. */
export async function sampleOrder(person: string, prescriber: string, lines: string[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica), b = await pdf.embedFont(StandardFonts.HelveticaBold), page = pdf.addPage([612, 420]), c = rgb(0.06, 0.24, 0.18); pdf.setTitle(`Order for ${person} (sample)`);
  page.drawRectangle({ x: 0, y: 0, width: 612, height: 420, color: rgb(0.99, 0.91, 0.94) });
  page.drawText("SAMPLE. This person does not exist.", { x: 48, y: 376, size: 10, font: b, color: c }); page.drawText("Physician order", { x: 48, y: 340, size: 22, font: b, color: c }); page.drawText(`For: ${person}`, { x: 48, y: 308, size: 12, font: f, color: c });
  lines.forEach((l, i) => page.drawText(l, { x: 48, y: 264 - i * 26, size: 15, font: f, color: c })); page.drawText(`Signed: ${prescriber}`, { x: 48, y: 60, size: 12, font: f, color: c }); return pdf.save();
}

type Three = Partial<Record<Source, string[]>>;
/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every home, person and order is made up. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const who = { workspaceId: id, userId: null, userName: "Sample Nurse" }, ws: Desk = { id, userId: null, userName: "Sample Nurse", role: "owner", data, record: (...a) => record(who, ...a) }, staff: Desk = { ...ws, userName: "Sample Staff", record: (...a) => record({ ...who, userName: "Sample Staff" }, ...a) };
  const home = (name: string, rounds: string) => addHome(ws, NewHome.parse({ name, rounds, pharmacy: "Example Care Pharmacy", pharmacyFax: "(555) 555-0142" })).id;
  const person = (homeId: string, name: string) => addPerson(ws, NewPerson.parse({ homeId, name, prescriber: "Dr. Example", prescriberFax: "(555) 555-0118" })).id;
  const back = (table: "entry" | "sheet" | "decision", person_id: string, days: number) => { for (const r of data.list<{ id: string }>(table, { where: { person_id } })) data.update(table, r.id, { created_at: new Date(Date.now() - days * 86_400_000).toISOString() }); };
  const papers = async (p: string, t: Three, mode: NewEntries["mode"] = "change", fileId: string | null = null) => { for (const [source, lines] of Object.entries(t)) await addEntries(staff, p, NewEntries.parse({ source, lines, mode, fileId: source === "order" ? fileId : null })); };
  const settle = (p: string, medicine: string, how: "pharmacy" | "prescriber" | "fine", note: string) => { const c = sheetOf(ws, p).cards.find((x) => x.key === medicine)!; decide(ws, p, { medicine, print: c.print, how, note }); };

  const one = home("Sample House", "8 am, 12 pm, 5 pm, 9 pm"), two = home("Example House", "7 am, 4 pm, 8 pm"), three = home("Placeholder House", "8 am, 8 pm");
  const jordan = person(one, "Jordan S."), riley = person(one, "Riley E."), casey = person(one, "Casey P."), morgan = person(two, "Morgan T."), avery = person(two, "Avery S."), quinn = person(three, "Quinn E."), rowan = person(three, "Rowan P.");

  // The new order says 100 mg. The pharmacy still sends 25 mg, and the chart still has the old dose.
  await papers(jordan, { order: ["Lamotrigine 25 mg by mouth twice daily", "Sertraline 50 mg by mouth every morning", "Docusate 100 mg by mouth twice daily"], label: ["LAMOTRIGINE 25 MG TABLET. TAKE 1 TABLET BY MOUTH TWICE DAILY", "SERTRALINE 50 MG TABLET. TAKE 1 TABLET BY MOUTH EVERY MORNING", "DOCUSATE SODIUM 100 MG CAPSULE. TAKE 1 CAPSULE BY MOUTH TWICE DAILY"], chart: ["Lamictal 25 mg by mouth twice daily 8am 5pm", "Zoloft 50 mg by mouth every morning 8am", "Colace 100 mg by mouth twice daily 8am 5pm"] });
  back("entry", jordan, 40); sign(ws, jordan, sheetOf(ws, jordan).print); back("sheet", jordan, 39);
  const file = await saveFile(id, null, { name: "Sample order for Jordan S.pdf", bytes: await sampleOrder("Jordan S.", "Dr. Example", ["Lamotrigine 100 mg PO BID"]) });
  await papers(jordan, { order: ["Lamotrigine 100 mg PO BID"] }, "change", file.id);

  await papers(riley, { order: ["Depakote ER 500 mg by mouth at bedtime", "Lorazepam 0.5 mg by mouth twice daily as needed for agitation, max 2 doses per day", "Discontinue Seroquel"], label: ["DIVALPROEX SODIUM DR 500 MG TABLET. TAKE 1 TABLET BY MOUTH AT BEDTIME", "LORAZEPAM 0.5 MG TABLET. TAKE 1 TABLET BY MOUTH TWICE DAILY AS NEEDED FOR AGITATION. MAX 2 DOSES PER DAY"], chart: ["Depakote ER 500 mg by mouth at bedtime 9pm", "Ativan 0.5 mg by mouth twice daily as needed for agitation, max 2 doses per day", "Seroquel 50 mg by mouth at bedtime 9pm"] });
  settle(riley, "divalproex", "pharmacy", "Faxed the question. They will call back.");

  await papers(casey, { order: ["Metformin 500 mg by mouth twice daily with meals", "Lisinopril 10 mg by mouth daily"], label: ["METFORMIN 500 MG TABLET. TAKE 1 TABLET BY MOUTH TWICE DAILY WITH MEALS", "LISINOPRIL 10 MG TABLET. TAKE 1 TABLET BY MOUTH EVERY DAY"], chart: ["Glucophage 500 mg by mouth twice daily with meals 8am 5pm", "Lisinopril 10 mg by mouth daily 8am"] });
  back("entry", casey, 12); sign(ws, casey, sheetOf(ws, casey).print); back("sheet", casey, 11);

  await papers(morgan, { order: ["Levetiracetam 750 mg by mouth twice daily", "Omeprazole 20 mg by mouth every morning"], label: ["LEVETIRACETAM 500 MG TABLET. TAKE 1 TABLET BY MOUTH TWICE DAILY", "LEVETIRACETAM 250 MG TABLET. TAKE 1 TABLET BY MOUTH TWICE DAILY", "OMEPRAZOLE DR 20 MG CAPSULE. TAKE 1 CAPSULE BY MOUTH EVERY MORNING"], chart: ["Keppra 750 mg by mouth twice daily 7am 8pm", "Prilosec 20 mg by mouth every morning 7am"] });
  settle(morgan, "levetiracetam", "fine", "Two cards, 500 mg and 250 mg, make the 750 mg.");
  await papers(avery, { order: ["Hydroxyzine 25 mg by mouth three times daily", "Atorvastatin 20 mg by mouth at bedtime"], label: ["HYDRALAZINE 25 MG TABLET. TAKE 1 TABLET BY MOUTH THREE TIMES DAILY", "ATORVASTATIN 20 MG TABLET. TAKE 1 TABLET BY MOUTH AT BEDTIME"], chart: ["Hydroxyzine 25 mg by mouth three times daily 7am 4pm 8pm", "Lipitor 20 mg by mouth at bedtime 8pm"] });

  await papers(quinn, { order: ["Risperidone 1 mg by mouth twice daily", "Vitamin D3 1000 units by mouth daily"], label: ["RISPERIDONE 1 MG TABLET. TAKE 1 TABLET BY MOUTH TWICE DAILY", "VITAMIN D3 1000 UNITS TABLET. TAKE 1 TABLET BY MOUTH DAILY"], chart: ["Risperdal 1 mg by mouth daily 8am", "Vitamin D3 1000 units by mouth daily 8am"] });
  await papers(rowan, { order: ["Carbamazepine 200 mg by mouth twice daily", "Polyethylene glycol 17 g by mouth daily as needed for constipation"], label: ["CARBAMAZEPINE 200 MG TABLET. TAKE 1 TABLET BY MOUTH TWICE DAILY", "POLYETHYLENE GLYCOL 17 G BY MOUTH DAILY AS NEEDED FOR CONSTIPATION"], chart: ["Tegretol 200 mg by mouth twice daily 8am 8pm", "Miralax 17 g by mouth daily as needed for constipation"] });
  back("entry", rowan, 6); sign(ws, rowan, sheetOf(ws, rowan).print); back("sheet", rowan, 5);
}
