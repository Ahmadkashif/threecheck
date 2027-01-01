# Status of Threecheck, 2026-12-31

116 unit and API tests and 16 browser tests pass. The browser tests walk the full journey at laptop and phone size (360 pixels) on a production build. A clean copy passed them too. There a backup was made and restored, and the Docker image was built, started and opened a sample. After that we changed one thing: a stored photo that belongs to a line can't be deleted on its own any more. For that we ran the unit and API tests again, 3 of them new, but not the browser tests.

| # | Criterion | State | Proof |
|---|---|---|---|
| 1 | Filled, marked sample in one click | passed | `papers.test.ts`, "the sample fills every pile". `journey.spec.ts`, "every page is accessible" opens every home and person in it |
| 2 | Every choice on the home page gets the right answer | passed | `bench.test.ts`. `journey.spec.ts`, "every choice on the home page" |
| 3 | Reader beats a simple reader on unseen lines | passed | 95 of 100 against 84, see the README. The reader changed a little after that |
| 4 | No change passes as "all say the same" | passed on made-up papers | 0 of 87 missed, see the README |
| 5 | What can't be read or compared becomes a question | passed, with known misses | `line.test.ts`. On the last 100 unseen lines, 3 were read wrong with no warning |
| 6 | Photos and PDFs read in the browser, and confirmed by a person | passed | `journey.spec.ts`, "a photo or a PDF of each kind" |
| 7 | Every way to add, settle and save works and can be corrected | passed | `papers.test.ts`. `journey.spec.ts`, "each way to add a line" and "each kind of list" |
| 8 | No signature while anything is open, and a change makes it out of date | passed | `papers.test.ts`, "nothing can be signed" and "a new order brings up the difference" |
| 9 | Only owners and allowed people settle or sign | passed | `papers.test.ts`, "only signers settle and sign". `journey.spec.ts`, "a colleague joins" |
| 10 | Workspaces are kept apart, and emails name nobody | passed | `isolation.test.ts`, every address with an id and every method. `papers.test.ts` |
| 11 | Plan limits, no pretend payments | passed | `plans.test.ts` |
| 12 | WCAG 2.1 AA checks, 360 pixels | passed | axe on every page in `journey.spec.ts` |

## What the owner needs to do, most important first
1. **Don't put real people in a hosted copy yet.** That needs a signed business associate agreement with each agency and with the host, encrypted disks and backups, and a health privacy lawyer. Threecheck stores medicine lines and photos without its own encryption.
2. **Have a nurse or pharmacist who works with these homes try it** on real kinds of papers, and check the medicine names and the wording of the questions. Nobody from the field has seen it.
3. **Try photos from a real phone of real bottles.** We only measured clean papers drawn by a computer.
4. Have a lawyer review the privacy and terms pages. Both are drafts.
5. Set `CONTACT_EMAIL` and the mail server. Until then, contact messages wait in the outbox (`npm run outbox`).
6. Add the Stripe keys, choose hosting and run a trademark search on the name.

## Website
Lighthouse on the production build, on this computer. Phone setting: home 100, how it works 99, pricing 98, sign-up 99 for performance. Laptop setting: 100 on all four. Accessibility is 100 on all of them. The home page is about 208 KB on a phone before pictures. `npm audit` found no known problems.

## Changes to the shared base
- `tests/api/isolation.test.ts` used example notes. It now uses homes. Nothing else changed in it.

## Known limits
- Printed text only. Handwritten orders must be typed, and HEIC photos can't be opened.
- It doesn't check allergies, interactions, duplicate treatment or safe amounts, and it doesn't follow a state's own rules.
- We wrote the answer keys for the measurements ourselves.
- We don't know which share of agencies already have a chart linked to the pharmacy. Those need this less.
- Several health sites refused automated requests, so state training rules and prices come from search summaries. `docs/MARKET.md` says which.
- The name had a web search, not a trademark search.
- Stripe and email were tested with stand-ins, not real accounts.
