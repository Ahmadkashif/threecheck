import { expect, type Page, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { type Bench, COUNTS, FIRST, fresh, judge, MEDS, OFTEN } from "../../src/product/bench";
import { HOW, ZONES } from "../../src/product/types";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

const errorsOn = (page: Page) => { const all: string[] = []; page.on("pageerror", (e) => all.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) all.push(m.text()); }); return all; };
const csv = (name: string, rows: string[]) => ({ name, mimeType: "text/csv", buffer: Buffer.from(rows.join("\n")) });
const sample = async (page: Page) => { await page.goto("/"); await page.getByRole("button", { name: "Open the sample homes" }).first().click(); await page.waitForURL("**/app"); };
const fold = (page: Page, title: string) => page.getByText(title, { exact: true }).click();
const med = (page: Page, name: string) => page.locator("article.med", { has: page.getByRole("heading", { name: new RegExp(`^${name}$`, "i") }) });
const saved = async (page: Page, act: () => Promise<unknown>) => { await Promise.all([page.waitForEvent("load"), act()]); await page.waitForLoadState("networkidle"); };
const gets = async (page: Page, name: string | RegExp, ends: RegExp) => { const got = page.waitForEvent("download", { timeout: 30_000 }); await page.getByRole("link", { name }).first().click(); expect((await got).suggestedFilename()).toMatch(ends); };
async function paper(page: Page, source: string, lines: string[], mode = "This line takes its place") {
  if (!(await page.getByLabel("Medicine lines, one on each row").isVisible())) await fold(page, "Add a paper");
  await page.getByText(source, { exact: true }).and(page.locator("label")).click(); await page.getByLabel("Medicine lines, one on each row").fill(lines.join("\n")); await page.getByLabel(mode).check();
  await saved(page, () => page.getByRole("button", { name: /^Add to/ }).click());
}
async function addHome(page: Page, name = "Oak House") {
  await page.goto("/app/homes"); if (!(await page.getByLabel("Name of the home").isVisible())) await fold(page, "Add a home");
  await page.getByLabel("Name of the home").fill(name); await page.getByLabel("Pharmacy", { exact: true }).fill("Example Care Pharmacy"); await page.getByRole("button", { name: "Add home" }).click(); await page.waitForURL("**/app/homes/**");
}
async function addPerson(page: Page, name: string) { if (!(await page.getByLabel("Person", { exact: true }).isVisible())) await fold(page, "Add a person"); await page.getByLabel("Person", { exact: true }).fill(name); await page.getByLabel("Prescriber", { exact: true }).fill("Dr. Example"); await page.getByRole("button", { name: "Add person" }).click(); await page.waitForURL("**/app/people/**"); }

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});

test("a changed dose is found, asked about, corrected and signed", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = errorsOn(page); await signUp(page);
  await expect(page.getByRole("heading", { name: "Start with one home" })).toBeVisible(); await checkPage(page);
  await addHome(page); await checkPage(page);
  // The chart for the whole home, with a row that can't be used.
  await fold(page, "Add a list for the whole home");
  await page.getByLabel("The list, as a CSV file").setInputFiles(csv("chart.csv", ["Resident,Drug,Strength,Directions,Times", "Jordan S.,Lamictal,25 mg,by mouth twice daily,8am 8pm", "Jordan S.,Zoloft,50 mg,by mouth every morning,8am", "Casey P.,Colace,100 mg,by mouth twice daily,8am 8pm", ",Colace,100 mg,daily,8am"]));
  await expect(page.getByText("1 row can't be added")).toBeVisible(); await expect(page.getByText("Not in this home yet: Jordan S., Casey P.")).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: "Save 3 lines" }).click(); await expect(page.getByRole("heading", { name: "3 lines added for 2 people" })).toBeVisible();
  await saved(page, () => page.getByRole("button", { name: "Show the home" }).click()); await page.getByRole("link", { name: "Jordan S." }).first().click(); await page.waitForURL("**/people/**");
  await paper(page, "Pharmacy label", ["Lamotrigine 25 mg tablet, take 1 tablet by mouth twice daily", "Sertraline 50 mg tablet, take 1 tablet by mouth every morning"]);
  await paper(page, "Order", ["Lamotrigine 100 mg PO BID", "Sertraline 50 mg PO every morning"]);
  const lam = med(page, "Lamotrigine"); await expect(lam).toHaveAttribute("data-box", "settle"); await expect(lam).toContainText("100 mg is not 25 mg"); await expect(med(page, "Sertraline")).toHaveAttribute("data-box", "agree"); await expect(page.getByRole("button", { name: "Sign this check" })).toHaveCount(0); await checkPage(page);
  for (const who of ["for the pharmacy", "for the prescriber"]) await gets(page, who, /\.pdf$/);
  // Ask, take it back, ask again.
  await saved(page, () => lam.getByRole("button", { name: "Mark as asked" }).click()); await expect(lam).toHaveAttribute("data-box", "waiting");
  await saved(page, () => lam.getByRole("button", { name: "Take this back" }).click()); await expect(lam).toHaveAttribute("data-box", "settle");
  await lam.getByLabel("Note (if you want)").fill("Spoke to the pharmacy. New card tomorrow."); await saved(page, () => lam.getByRole("button", { name: "Mark as asked" }).click()); await expect(lam).toContainText("New card tomorrow"); await checkPage(page);
  // The new card comes, and the chart is corrected.
  await paper(page, "Pharmacy label", ["Lamotrigine 100 mg tablet, take 1 tablet by mouth twice daily"]);
  await lam.locator("[data-source=chart]").getByRole("button", { name: /^Correct/ }).click(); await lam.getByLabel("What the paper says").fill("Lamictal 100 mg by mouth twice daily 8am 8pm"); await saved(page, () => lam.getByRole("button", { name: "Save line" }).click());
  await expect(lam).toHaveAttribute("data-box", "agree");
  await page.getByLabel(/I looked at all 2 medicines/).check(); await saved(page, () => page.getByRole("button", { name: "Sign this check" }).click());
  await expect(page.getByRole("heading", { name: "Signed, and nothing has changed since" })).toBeVisible(); await gets(page, "Download the signed check", /\.pdf$/); await checkPage(page);
  // An old line comes back into use, so the check is out of date.
  await page.getByText(/^Lines no longer in use/).click(); await saved(page, () => page.getByRole("button", { name: "Put it back" }).first().click()); await expect(page.getByRole("heading", { name: "Sign this check" })).toBeVisible();
  await page.goto("/app/checks"); await expect(page.getByText("Papers changed")).toBeVisible(); await gets(page, "PDF", /\.pdf$/);
  await page.goto("/app"); await gets(page, "Download the list", /\.csv$/);
  await page.goto("/app/history"); await expect(page.getByText(/signed the check/)).toBeVisible();
  // Delete the person, then the home.
  await page.goto("/app/homes"); await page.getByRole("link", { name: "Casey P." }).click(); await page.waitForURL("**/people/**"); await fold(page, "Change this person"); await page.getByRole("button", { name: "Delete this person" }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await page.waitForURL("**/homes/**");
  await expect(page.getByRole("link", { name: "Casey P." })).toHaveCount(0); await fold(page, "Change this home"); await page.getByRole("button", { name: "Delete this home" }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await page.waitForURL("**/app/homes");
  expect(errors).toEqual([]);
});

test("an order to stop a medicine whose name we don't know is not missed", async ({ page }) => {
  const errors = errorsOn(page); await signUp(page); await addHome(page); await addPerson(page, "Jordan S."); const d = "10 mg by mouth daily";
  for (const s of ["Order", "Pharmacy label", "Chart"]) await paper(page, s, [`Samplatine ${d}`, `Lisinopril ${d}`]);
  await expect(med(page, "samplatine")).toContainText("All say the same");
  if (!(await page.getByLabel("Medicine lines, one on each row").isVisible())) await fold(page, "Add a paper");
  await page.getByText("Order", { exact: true }).and(page.locator("label")).click(); await page.getByLabel("Medicine lines, one on each row").fill("Discontinue Samplatine"); await expect(page.getByText("samplatine, a name we don't know")).toBeVisible(); await expect(page.locator(".reads")).toContainText("stop");
  await saved(page, () => page.getByRole("button", { name: /^Add to/ }).click());
  await expect(med(page, "samplatine")).toContainText("The order says stop, and it is still on the chart."); await expect(med(page, "samplatine")).toContainText("To settle"); await expect(med(page, "lisinopril")).toContainText("All say the same"); await checkPage(page);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/stop-${page.viewportSize()!.width}.png`, fullPage: true });
  await paper(page, "Order", ["Hold Otherbrand"]); await expect(page.getByText("All say the same")).toHaveCount(0); await expect(med(page, "lisinopril")).toContainText("may be about this one");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/unplaced-${page.viewportSize()!.width}.png`, fullPage: true });
  expect(errors).toEqual([]);
});

test("every choice on the home page and the price page answers", async ({ page }) => {
  test.setTimeout(300_000); const errors = errorsOn(page); await page.goto("/");
  const pick = (label: string, v: number) => page.getByLabel(label, { exact: true }).selectOption(String(v));
  const agrees = async (b: Bench) => { const j = judge(b); await expect(page.locator(".verdict")).toContainText(j.state === "agree" ? "All three say the same." : j.says[0]!); await expect(page.locator(".knot[data-ok]")).toHaveCount(+(j.label === "agree") + +(j.chart === "agree")); };
  await agrees(FIRST); await pick("Dose on the chart", 100); await agrees({ ...FIRST, chartDose: 100 }); await expect(page.locator(".verdict")).toContainText("All three say the same."); await checkPage(page);
  for (const [i, m] of MEDS.entries()) {
    await pick("Medicine", i); const b = fresh(i); await agrees(b);
    const each: [string, keyof Bench, number[]][] = [["Dose ordered", "dose", m.order], ["How often, on the order", "often", [...OFTEN.keys()]], ["Each tablet", "tablet", m.tablets], ["Tablets each time", "count", COUNTS], ["How often, on the label", "labelOften", [...OFTEN.keys()]], ["Dose on the chart", "chartDose", m.order], ["How often, on the chart", "chartOften", [...OFTEN.keys()]]];
    for (const [label, key, all] of each) { for (const v of all) { await pick(label, v); await agrees({ ...b, [key]: v }); } await pick(label, b[key] as number); }
    await pick("Medicine sent", 1); await agrees({ ...b, other: true });
  }
  await page.goto("/pricing"); const n = page.getByRole("slider"); for (const [v, name] of [[1, "Street"], [5, "Street"], [6, "Town"], [20, "Town"], [21, "County"], [60, "County"]] as const) { await n.fill(String(v)); await expect(page.locator(".plans [data-on] h2")).toHaveText(name); }
  expect(errors).toEqual([]);
});

test("a photo or a PDF of each kind is read in the browser", async ({ page, browser }) => {
  test.setTimeout(300_000); const errors = errorsOn(page), told: string[] = []; page.on("request", (r) => { if (!r.url().startsWith("http://127.0.0.1") && !/^(?:blob|data):/.test(r.url())) told.push(r.url()); });
  const desk = await browser.newPage({ viewport: { width: 760, height: 320 }, deviceScaleFactor: 2 }); await desk.setContent(`<body style="margin:30px;font:26px Arial"><b>EXAMPLE CARE PHARMACY</b><p><b>LAMOTRIGINE 25 MG TABLET</b></p><p><b>TAKE 4 TABLETS BY MOUTH TWICE DAILY</b></p>`);
  const png = await desk.screenshot(), jpg = await desk.screenshot({ type: "jpeg", quality: 85 }), words = await desk.pdf(), scan = await PDFDocument.create(), im = await scan.embedPng(png); scan.addPage([760, 320]).drawImage(im, { width: 760, height: 320 });
  const webp = Buffer.from(await desk.evaluate(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d")!.drawImage(i, 0, 0); return c.toDataURL("image/webp").split(",")[1]!; }, png.toString("base64")), "base64"); await desk.close();
  await signUp(page); await addHome(page); await addPerson(page, "Jordan S.");
  await page.getByText("Pharmacy label", { exact: true }).and(page.locator("label")).click(); const box = page.getByLabel("Medicine lines, one on each row"), file = page.getByLabel(/^Photo or PDF/);
  for (const [name, mimeType, buffer] of [["a.pdf", "application/pdf", words], ["b.pdf", "application/pdf", Buffer.from(await scan.save())], ["c.jpg", "image/jpeg", jpg], ["d.webp", "image/webp", webp], ["e.png", "image/png", png]] as const) {
    await box.fill(""); await file.setInputFiles({ name, mimeType, buffer }); await expect(page.getByText("Read. Compare each line with the paper.")).toBeVisible({ timeout: 60_000 }); await expect(box, name).toHaveValue(/lamotrigine 25 mg tablet.*take 4 tablets by mouth twice daily/i); await expect(page.locator(".reads"), name).toContainText("100 mg (4 tablets)");
  }
  await checkPage(page); await page.getByLabel("I compared each line with the paper.").check(); await saved(page, () => page.getByRole("button", { name: "Add to pharmacy label" }).click());
  await expect(med(page, "Lamotrigine").getByRole("link", { name: "See the paper" })).toBeVisible(); await expect(med(page, "Lamotrigine")).toContainText("Only the label so far"); await expect(page.getByText("Nothing can be signed until all three papers are here.")).toBeVisible();
  await fold(page, "Add a paper"); await file.setInputFiles({ name: "photo.heic", mimeType: "image/heic", buffer: Buffer.from("not a picture") }); await expect(page.getByText(/An iPhone may save HEIC/)).toBeVisible();
  expect(told).toEqual([]); expect(errors).toEqual([]);
});

test("each way to add a line and each way to settle one", async ({ page }) => {
  test.setTimeout(300_000); await signUp(page); await addHome(page); await addPerson(page, "Riley E.");
  await paper(page, "Order", ["Divalproex DR 750 mg by mouth at bedtime", "Docusate 100 mg by mouth twice daily"]); const dv = med(page, "Divalproex");
  await paper(page, "Pharmacy label", ["Divalproex DR 500 mg tablet, take 1 tablet by mouth at bedtime", "Docusate 100 mg capsule, take 1 capsule by mouth twice daily"]); await paper(page, "Chart", ["Depakote DR 750 mg by mouth at bedtime 9pm", "Colace 100 mg by mouth twice daily 8am 8pm"]);
  await expect(dv).toContainText("750 mg is not 500 mg");
  await paper(page, "Pharmacy label", ["Divalproex DR 250 mg tablet, take 1 tablet by mouth at bedtime"], "Keep both, as with two cards"); await expect(dv.locator("[data-source=label] .as")).toHaveCount(2); await expect(dv).not.toContainText("is not");
  // Two cards add up to the dose, and a person says neither is old.
  await dv.getByLabel(HOW.fine).check(); await dv.getByLabel("Why is it fine?").fill("Two cards, both filled this week."); await saved(page, () => dv.getByRole("button", { name: "Settle it" }).click()); await expect(dv).toHaveAttribute("data-box", "done");
  await paper(page, "Order", ["Docusate 100 mg by mouth twice daily"], "This is the full list, replace everything on this paper"); await expect(dv).toHaveAttribute("data-box", "settle"); await expect(dv).toContainText("There is no order for it.");
  await dv.getByLabel(HOW.prescriber).check(); await saved(page, () => dv.getByRole("button", { name: "Mark as asked" }).click()); await expect(dv).toContainText("Asked the prescriber.");
  await dv.locator("[data-source=chart]").getByRole("button", { name: /^Correct/ }).click(); await saved(page, () => dv.getByRole("button", { name: "Not in use any more" }).click()); await expect(dv.locator("[data-source=chart]")).toContainText("Nothing for this medicine."); await expect(dv).toHaveAttribute("data-box", "settle");
});

test("each kind of list, each way to save it, and every time zone", async ({ page }) => {
  test.setTimeout(300_000); await signUp(page); await addHome(page);
  for (const [kind, line] of [["Medicine chart", "Zoloft 50 mg by mouth every morning 8am"], ["What the pharmacy sent", "Sertraline 50 mg tablet take 1 tablet by mouth every morning"], ["Doctors' orders", "Sertraline 50 mg PO every morning"]] as const) for (const mode of ["Replace it, the file is the full list", "Keep it, and replace only the medicines in the file"]) {
    await fold(page, "Add a list for the whole home"); await page.getByLabel("What is in the list?").selectOption({ label: kind }); await page.getByLabel("The list, as a CSV file").setInputFiles(csv("list.csv", ["Resident,Medication", `Avery S.,${line}`])); await page.getByLabel(mode).check(); await page.getByRole("button", { name: "Save 1 line" }).click(); await saved(page, () => page.getByRole("button", { name: "Show the home" }).click());
  }
  await expect(page.locator(".folk li")).toContainText("1 medicine"); await expect(page.locator(".folk li")).toContainText("Ready to sign");
  for (const zone of Object.keys(ZONES)) { await fold(page, "Change this home"); await page.getByLabel("Time zone").selectOption(zone); await page.getByLabel("Medication rounds").fill("7 am, 7 pm"); await saved(page, () => page.getByRole("button", { name: "Save home" }).click()); await expect(page.getByText("Rounds at 7 am, 7 pm.")).toBeVisible(); await fold(page, "Change this home"); await expect(page.getByLabel("Time zone")).toHaveValue(zone); await fold(page, "Change this home"); }
});

test("a chart export with a status for each medicine", async ({ page }) => {
  await signUp(page); await addHome(page); const head = "Resident,Medication,Order Status,End Date,Prescriber", line = "by mouth every morning";
  for (const [kind, rows] of [["Doctors' orders", ["Zoloft 50 mg", "Keppra 500 mg", "Aspirin 81 mg", "Lisinopril 10 mg"].map((m) => `Avery S.,${m} ${line},Active,,Dr. Example`)], ["Medicine chart", [`Avery S.,Zoloft 50 mg ${line},Active,,Dr. Example`, `Avery S.,Keppra 500 mg ${line},Discontinued,,Dr. Example`, `Avery S.,Aspirin 81 mg ${line},On Hold,,Dr. Example`, `Avery S.,Lisinopril 10 mg ${line},Pending,,Dr. Example`]]] as const) {
    await fold(page, "Add a list for the whole home"); await page.getByLabel("What is in the list?").selectOption({ label: kind }); await page.getByLabel("The list, as a CSV file").setInputFiles(csv("chart.csv", [head, ...rows]));
    await expect(page.getByText("Columns we don't read: Prescriber.")).toBeVisible();
    if (kind === "Medicine chart") { await expect(page.getByText("1 stopped and 1 on hold, by the status in the file.")).toBeVisible(); await expect(page.getByText(/1 row: Its status is .Pending./)).toBeVisible(); await checkPage(page); await page.screenshot({ path: `test-results/status-${page.viewportSize()!.width}.png`, fullPage: true }); await page.getByLabel("Status, such as active").selectOption(""); await expect(page.getByText("No status column is chosen")).toBeVisible(); await page.getByLabel("Status, such as active").selectOption({ label: "Order Status" }); }
    await page.getByRole("button", { name: "Save 4 lines" }).click(); await saved(page, () => page.getByRole("button", { name: "Show the home" }).click());
  }
  await page.getByRole("link", { name: "Avery S.", exact: true }).click(); await expect(page.getByText("One says stop and the other still has it as given.")).toBeVisible(); await expect(page.getByText("One says hold and the other doesn't.")).toBeVisible(); await expect(page.getByText(/Its status is .Pending./)).toBeVisible();
});

test("a colleague joins, may sign only when allowed, then reset, export and delete", async ({ page, browser }) => {
  test.setTimeout(300_000); const errors = errorsOn(page), email = await signUp(page), guest = newEmail("guest");
  await addHome(page); await addPerson(page, "Casey P."); const at = page.url(); for (const [s, l] of [["Order", "Sertraline 50 mg PO every morning"], ["Pharmacy label", "Sertraline 50 mg tablet take 1 tablet by mouth every morning"], ["Chart", "Zoloft 50 mg by mouth every morning 8am"]] as const) await paper(page, s, [l]);
  await openMenu(page); await page.getByRole("link", { name: "Settings" }).click(); await page.getByLabel("Email of the person to invite").fill(guest); await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage(); await theirs.goto(linkIn(lastMail(guest))); await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible(); await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password); await theirs.getByRole("button", { name: "Create account and join" }).click(); await theirs.waitForURL("**/app");
  await theirs.goto(at); await expect(theirs.getByText("Everything is settled. An owner, or someone an owner allows, can sign it now.")).toBeVisible(); await expect(theirs.getByRole("button", { name: "Sign this check" })).toHaveCount(0);
  await theirs.goto("/app/settings"); await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await page.reload(); await page.getByRole("group", { name: "Guest" }).getByLabel("May sign checks").check(); await expect(page.getByText("Saved.")).toBeVisible(); await checkPage(page);
  await theirs.goto(at); await theirs.getByLabel(/I looked at the one medicine/).check(); await saved(theirs, () => theirs.getByRole("button", { name: "Sign this check" }).click()); await expect(theirs.getByRole("heading", { name: "Signed, and nothing has changed since" })).toBeVisible(); await other.close();
  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click(); await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click(); await page.waitForURL("**/sign-in?reset=1"); await signIn(page, email, "a brand new password");
  await page.goto("/app/settings"); await gets(page, "Download everything", /\.zip$/); await page.getByRole("button", { name: "Delete workspace" }).click(); await page.getByRole("button", { name: "Yes, delete workspace" }).click(); await page.waitForURL("**/welcome"); await checkPage(page);
  expect(errors).toEqual([]);
});

test("menu, contact form and a wrong password", async ({ page }, info) => {
  await page.goto("/"); const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.locator("header").getByRole("link", { name: "Pricing" });
  if (info.project.name === "phone") {
    await expect(link).toBeHidden(); expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80); const go = (await page.getByRole("button", { name: "Open the sample homes" }).first().boundingBox())!; expect(go.y + go.height).toBeLessThan(740);
    await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click();
  } else await expect(button).toBeHidden();
  await link.click(); await page.waitForURL("**/pricing");
  await page.goto("/contact"); await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message").fill("Hello there"); await page.getByRole("button", { name: "Send message" }).click(); await expect(page.getByText("Your message is saved")).toBeVisible();
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(300_000);
  for (const p of ["/", "/how", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(p); await checkPage(page); }
  await sample(page); await checkPage(page); await page.goto("/app/homes"); await checkPage(page);
  const hrefs = async (s: string) => [...new Set(await page.locator(`main a[href^="${s}"]`).evaluateAll((x) => x.map((a) => a.getAttribute("href")!.split("#")[0]!)))], homes = await hrefs("/app/homes/"), people = await hrefs("/app/people/"); expect([homes.length, people.length]).toEqual([3, 7]);
  for (const p of [...homes, ...people, "/app/checks", "/app/history", "/app/settings"]) { await page.goto(p); await page.locator("main details").evaluateAll((all) => { for (const d of all as HTMLDetailsElement[]) d.open = true; }); await checkPage(page); }
  await page.context().clearCookies(); await signUp(page); for (const p of ["/app", "/app/homes", "/app/checks", "/app/settings", "/app/account", "/app/history"]) { await page.goto(p); await checkPage(page); }
});
