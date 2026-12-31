# Threecheck: what it is and how we know it works

Port 5209, tests 5309.

**Buyer.** The nurse or director of health services at an agency that runs homes for adults with disabilities. The first customers have about 5 to 20 homes.

**Their job today.** Every medicine has three papers: the prescriber's order, the pharmacy's label and the home's medicine chart. Staff are taught to stop when they don't match. After a clinic visit the papers change on different days, and one nurse covers many homes. The comparison is done by eye, on paper, by whoever is on shift.

**Promise.** You see every difference between the three papers that our reader can find, before the next medication round, and you can show who dealt with it. We never promise that a dose is right.

**The one group we serve better.** Agencies whose pharmacy and chart system aren't linked: several pharmacies, or paper orders from a clinic. Linked systems copy the order across. They don't help when it arrives on paper.

## The full journey
1. Change the three papers on the home page, or open a filled sample with no account. Or sign up.
2. Add a home, its time zone and its medication rounds.
3. Add a CSV list for the whole home, and check the columns.
4. Add one paper by photo, PDF or typing. Compare each line with the paper.
5. See each medicine with its three lines and what differs, sorted by the next round.
6. Correct a line, download a question to fax, or say why the papers mean the same.
7. Sign when all three agree. Download the signed check.
8. When a new paper comes in, the check goes out of date and any difference comes back.

## Acceptance criteria
1. A stranger opens a filled, marked sample from the home page in one click, and every screen has something in it.
2. Every combination a visitor can choose on the home page gets the right answer from the same code that compares real papers.
3. The reader is right more often than a simple reader on lines it had not seen, and the results are published with what went wrong.
4. In a test with one change in half of the medicines, no change passes as "all say the same".
5. A line that can't be read or compared becomes a question, never a pass.
6. Photos in JPEG, PNG and WebP, and PDFs with and without a text layer, are read in the browser. No outside service is used, and a person must confirm the lines.
7. Every way to add a line, settle a difference and save a list does what it says, and each can be undone or corrected.
8. A check can't be signed while anything is open or a paper is missing. A changed paper makes it out of date.
9. Only owners, and people an owner allows, can settle or sign.
10. No workspace can read or change another's data or files. Emails leave out people, medicines and doses.
11. Plan limits hold, and without Stripe keys nothing pretends to take money.
12. Every page passes automated WCAG 2.1 AA checks and fits a screen 360 pixels wide.

## Not in version one
- Saying which paper is right, or whether a dose is safe.
- A risk score for a person. It would be guesswork.
- Each state's rules for medication staff and for reporting errors. They differ, and we don't count what must be reported.
- Handwriting and HEIC photos.
- Allergies, interactions and duplicate treatment.
- Recording that a dose was given.
- A direct link to a pharmacy or chart system. It works by CSV.
