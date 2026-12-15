# Live demo script (P3-8, #522)

One NCR from sign-in to closed, in about **6 minutes**. One person clicks, tumeetmr narrates.
Practise it twice before the presentation.

## Before you start

- `.env` has `DEMO_MODE=true` (on Vercel: the project's environment variables).
  Only then is the floating **Demo** button (bottom-right) shown. Check: `GET /api/config` answers `"demoMode": true`.
- The database has the sample data, including the supplier **Elexar Inc.**
  ([setup.md](setup.md#database-setup) → *To load the sample NCRs again*). If quick fill says a name is
  "not in the database", reload the sample data.
- Sign out, open the sign-in page, and open the Demo panel once (it stays open from page to page).

## The script

| # | Time | Who clicks what | What to say |
|---|---|---|---|
| 1 | 0:00 | Sign-in page → Demo → **Sign in as: Quality** | One click per role, so nobody watches us type passwords. |
| 2 | 0:20 | NCR log → **New NCR** | Quality starts the NCR. The number is given when it is saved. |
| 3 | 0:40 | Demo → **Quick fill: Quality → Bad data**, then **Send to Engineering** | 50 defective out of 40 received, no sales order: the form says exactly what is wrong. |
| 4 | 1:30 | Demo → **Good data**, then **Send to Engineering** → **Confirm** | The Elexar bracket case. The confirm dialog lists what is sent. |
| 5 | 2:10 | Demo → **Switch user: Engineering**, then **Edit** on the NCR | Engineering got a notice. Same NCR, next section. |
| 6 | 2:40 | Demo → **Quick fill: Engineering → Bad data**, then **Send** | Repair with no steps is refused. |
| 7 | 3:10 | Demo → **Good data** (Rework with steps), **Send to Purchasing** → **Confirm** | |
| 8 | 3:40 | Demo → **Switch user: Purchasing**, then **Edit** | Purchasing does its part and signs off. |
| 9 | 4:00 | Demo → **Quick fill: Purchasing → Bad data**, then **Send to Close-out** | CAR raised with no CAR No., a return with no RMA No. |
| 10 | 4:20 | Demo → **Good data** (Return to Supplier, RMA-5521), **Send to Close-out** → **Confirm** | Quality is told the NCR is ready for close-out. |
| 11 | 4:40 | Demo → **Switch user: Quality**, then **Edit** → **Quick fill: Close-out → Good data**, **Complete and close NCR** → **Confirm** | On the paper form the re-inspector is a Quality inspector, so Quality re-inspects and closes the NCR (#535). |
| 12 | 5:10 | NCR details → **Report** | The finished report, all four sections, ready to print. |
| 13 | 5:40 | Demo → **Switch user: Admin** (optional) | Administrators manage users and see everything. |

Fields shown or hidden by an answer (disposition steps, CAR No., RMA No.) update
as if typed, so the quick fill also shows the conditional fields working.
