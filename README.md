# Threecheck

Threecheck is for agencies that run homes for adults with disabilities. Each medicine has three papers: the doctor's order, the pharmacy's label and the home's medicine chart. Threecheck compares them, shows what differs before the next medication round, and keeps a signed check when all three agree.

It never says which paper is right or whether a dose is safe. A nurse, pharmacist or prescriber decides. It isn't medical advice.

![The home page](docs/screenshots/home-laptop.png)

## Run it

You need Node 24 or newer.

```sh
npm ci
npm run dev        # http://127.0.0.1:5209
```

Choose "Open the sample homes" on the home page. It needs no account. The database and pictures go into `./data`.

Or with Docker:

```sh
docker compose up --build
```

| Command | What it does |
|---|---|
| `npm test` | Engine and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Builds, then walks the full journey in Chrome at laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run seed` | Makes a sample workspace with its own sign-in |
| `npm run outbox` | Shows emails that were not sent because no mail server is set |
| `npm run backup` | Copies the database and files to a new folder |
| `node tests/eval/labels.mjs` | Repeats the photo test below. Needs Chrome |

`GET /api/health` answers when the database can be used. Migrations run when the server starts.

## Settings

Copy `.env.example` to `.env`. Everything is optional on your own computer. In production you need `APP_URL` with https, `AUTH_SECRET`, `SMTP_URL`, `MAIL_FROM` and `CONTACT_EMAIL`. Payments switch on only when all five Stripe settings are there. Without them people get the free trial and nothing pretends to take money.

## Backup and restore

`npm run backup` is safe while the app runs. To restore, stop the app, move the current `DATA_DIR` aside, put the backup folder in its place, and start the app. Keep `AUTH_SECRET` the same, or everyone has to sign in again.

**Before you add real people.** Medicine lists are health information. Hosting this for others needs signed business associate agreements under HIPAA, encrypted disks and backups, and a legal review. Threecheck stores lines and photos without encrypting them itself.

## How it works

- `src/engine/` has no framework code. `line.ts` reads one medicine line, `orders.ts` finds the words that stop, hold or change a medicine, `place.ts` finds which medicine an unknown name belongs to, `status.ts` reads the status and the end day in an export, `match.ts` compares the three papers, `intake.ts` finds medicine lines in a page or a CSV file, `rounds.ts` counts down to the next round, and `data/names.ts` holds the medicine names.
- `src/product/` stores homes, people and lines, and makes the question page and the signed check.
- `src/server/` is the account and workspace code.
- Photos and PDFs are read in the browser with Tesseract and pdf.js. Both are served by this app, so no picture goes to another company to be read.
- A decision belongs to the exact lines it was made on. If a line changes, the question opens again.

## Measured against the simple way

**Reading a line.** We took medicine lines from an open collection of sample medical reports, put some aside, and wrote the right answers before running the reader. The simple way takes the first number with a unit and looks for a common word for how often.

| Lines not seen before | Threecheck right | Simple way right |
|---|---|---|
| First set, 123 lines | 116 | 101 |
| Second set, 100 lines, after fixes | 95 | 84 |

In the second set, 3 of Threecheck's 5 mistakes came with no warning. All 16 of the simple way's did. The reader changed a little after that, and we didn't measure it again on new lines.

**Finding a change.** We rewrote lines it had read right as an order, a label and a chart, and changed one thing in half of them.

| | Changed, 87 | Not changed, 87 |
|---|---|---|
| Threecheck | 85 called a difference, 2 a question, 0 missed | 71 pass, 10 a question, 6 called a difference |
| Comparing the words | 80 caught, 7 missed | 18 pass |

In 5 of those 6 our own rewriting had changed how the medicine is given, so the program was right.

**Photos.** 108 pictures in each round, drawn by a computer: pharmacy labels and typed orders, straight, tilted and blurred, or turned and in shadow. The medicine, dose, count and times all had to be right.

| Round | Lines right | |
|---|---|---|
| 1 | 109 of 148 | Labels that print the directions above the medicine lost the directions. We fixed that. |
| 2, new papers | 141 of 145 | All 4 were orders that listed one medicine twice, and our count looked at the wrong one of the two. We changed the test so a medicine appears once. |
| 3, new papers | 140 of 140 | |

These are clean, flat, made-up papers with large print. Real photos of bottles will do worse, so the page asks a person to compare every line with the paper.

Read these with care:
- We wrote the answers ourselves, and nobody else has checked them.
- The three-paper test and the photo test use papers made by a computer. Real ones are messier.
- The sample reports come from general clinics, not from these homes.

## Limits

- Printed text only. Handwritten orders have to be typed. HEIC photos can't be opened.
- It knows common medicines. An unknown name is compared by its letters.
- A status word it doesn't know, in an export, is asked about. Single letters such as "A" or "D" are too.
- It doesn't check allergies, interactions, duplicate treatment or safe amounts.
- It doesn't follow any state's own rules for medication staff or for reporting errors.
- Lists go in and out as CSV. There is no direct link to a pharmacy or chart system.

See `docs/PRODUCT.md`, `docs/MARKET.md`, `STATUS.md`, `DATA_LICENSES.md` and `brand/BRAND.md`.

## Licence

AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
