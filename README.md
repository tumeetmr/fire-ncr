# Fire-NCR


[Read how we work](docs/how-we-work.md) before starting a task.

Fire-NCR is a CrossFire non-conformance report (NCR) web application. It is
being built so quality inspectors can create, review, update, and close NCRs
through a browser instead of maintaining them in Excel.

## Current status

**Prototype 1 (done):** the Quality Representative section. Create, edit,
validate and view NCRs, the NCR log with search, filters and sorting, the NCR
details page with history, and the atomic-design UI kit (`pages/ui-kit.html`).

**Prototype 2 (in progress):** the Engineering section, in-app notifications,
closing and replacing an NCR, the first version of the printable report, and
login and register (our own addition).
What is marked and which issue covers it is in
[docs/requirements.md](docs/requirements.md) and the *P2 Sprint* milestones on
GitHub. The server already saves and submits the Engineering section; the
screens, notifications and report are the open work.

**Prototype 3 (later):** the Purchasing section, system roles (assigning
people to groups), and email notifications when a user's attention is needed. Nice-to-haves
(full and supplier PDF reports, Excel export of the log, archiving) come only
after those are done. See the table at the top of
[docs/requirements.md](docs/requirements.md).

## Requirements

Install these tools before working on the project:

- Git
- Node.js v22 or higher (LTS)
- npm, included with Node.js
- GitHub CLI (`gh`) for the team workflow

Check your versions with:

```sh
git --version
node --version
npm --version
gh --version
```

You do not install a database. The data lives in Neon (hosted Postgres) and
uploaded files will live in Vercel Blob. See [Database setup](#database-setup).

## Database setup

Do this once. You need a `.env` file in the project root (it is ignored by Git,
never commit it):

1. Copy `.env.example` to `.env`.
2. Ask the team lead for access to the Neon project, then open it, choose the
   **dev** branch and click **Connect**. Copy the **pooled** connection string
   (the host contains `-pooler`) into `DATABASE_URL` in `.env`.
3. In the Vercel dashboard open the project, then **Storage**, open the Blob
   store, and copy `BLOB_READ_WRITE_TOKEN` into `.env`. (With the Vercel CLI,
   `vercel env pull .env` fills in both.)
4. Create the tables and load the sample data:

   ```sh
   npm run seed
   ```

   It creates any missing tables, then loads the 17 sample NCRs (one in every
   status; the list is in `docs/data-model.md` under *Sample data*). It is safe
   to run twice: it skips when NCRs already exist.

   **To load the sample NCRs again** (for example after the seed changed), the
   NCR tables must be empty first. On your **dev** branch only, run this in the
   Neon SQL Editor, then `npm run seed`. Users, groups, suppliers and products
   are kept:

   ```sql
   TRUNCATE ncr, ncr_engineering, ncr_purchasing, ncr_closeout, ncr_history, ncr_attachment, notification RESTART IDENTITY;
   ```

Use the **dev** branch locally. **main** is the database of the deployed site.

**If the database is broken:** in Neon open the project, Branches, **dev**, and
choose **Reset from parent** (or delete the dev branch and create it again from
main), then run `npm run seed`. A reset copies main's NCRs, so the seed skips
them; empty the NCR tables first (above) if you want the sample NCRs.

## Email

When an NCR moves to the next group, everyone active in that group gets an
email (and the bell still works as before). A new account gets one too. The
email uses the Crossfire logo and colours; the template is in
`server/lib/email.js`. Every email is listed on **Users → Email log**
(Administrators).

| `.env` value | What it does |
|---|---|
| `GMAIL_USER` | The team Gmail address the emails come from. |
| `GMAIL_APP_PASSWORD` | That account's 16-letter App password (not its normal password). **Never commit it.** |
| `EMAIL_REDIRECT_TO` | Sends **every** email to this one inbox instead. Set it for the demo: the seeded `@firencr.com` addresses are not real, so with Gmail set and this empty, emails to them are not sent (`failed` in the Email log). |
| `APP_URL` | The start of every link in an email, e.g. `https://fire-ncr.vercel.app`. Empty = the Vercel address, or `http://localhost:3000` locally. |

With no Gmail values the server uses a free throwaway
[Ethereal](https://ethereal.email) inbox: nothing is delivered, and each
email's preview link is printed in the server terminal and shown on the Email
log tab.

**Making the App password** (one person, then share it in the team chat):

1. Sign in to the team Gmail account. Google Account → **Security** → turn on
   **2-Step Verification**.
2. Google Account → **Security** → **App passwords** → create one called
   `Fire-NCR`. Copy the 16 letters (spaces do not matter).
3. Put `GMAIL_USER` and `GMAIL_APP_PASSWORD` in your `.env`, and in Vercel
   (Project → Settings → Environment Variables) with `EMAIL_REDIRECT_TO` and
   `APP_URL`. Redeploy after changing them.

## Run locally

From the project root:

```sh
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Leave the
server terminal running while you work. Stop it with `Ctrl+C`.

The development watcher is also available:

```sh
npm run dev
```

To (re)load the sample records into the database in `DATABASE_URL`:

```sh
npm run seed
```

The server uses port `3000`. Do not open the HTML files by double-clicking
them; the browser must load the application from the server so requests to
`/api/...` work.

## Project structure

```text
Fire-NCR/
├── index.html                         # Landing page
├── package.json                       # npm scripts and dependencies
├── package-lock.json                  # Locked dependency versions
├── README.md                          # Project setup and development guide
├── requests.http                      # Quick API checks for REST Client
├── .gitignore                         # Ignored local/generated files
│
├── .github/
│   └── workflows/
│       └── update-wbs.yml             # WBS update automation
│
├── assets/
│   └── images/
│       ├── crossfire-logo.png
│       ├── crossfire-logo-transparent.png
│       ├── favicon.png
│       └── team-logo.png
│
├── pages/
│   ├── login.html / register.html     # Sign in and create an account
│   ├── dashboard.html                 # Dashboard = the NCR log
│   ├── ncr-edit.html                  # The NCR form (?id=), and New NCR (?new makes a draft)
│   ├── ncr-details.html               # View one NCR: Form, Files, Activity, Report tabs
│   ├── ncr-report.html                # Printable report
│   ├── suppliers.html                 # Suppliers and products
│   ├── help.html                      # Help centre
│   └── ui-kit.html                    # Every UI component, with its markup
│
├── css/
│   ├── main.css                       # Entry point: imports everything below in order
│   ├── variables.css                  # Design tokens (colours, spacing, type)
│   ├── base.css / layout.css          # Reset, base elements, layout helpers
│   ├── atoms/  molecules/  organisms/  templates/   # Atomic components
│   ├── pages/                         # Styles for one page only
│   └── print.css                      # Print styles
│
├── js/
│   ├── app.js                         # Every app page: sign-in guard and the app shell
│   ├── components/                    # One file per UI component (menu, stepper, rail cards, ...)
│   ├── pages/                         # One file per page
│   ├── vendor/                        # Third-party code kept as is (qrcode-generator, MIT)
│   ├── services/                      # API calls (api-client, ncr, auth, attachments) and page access
│   └── utils/
│       ├── dom.js                     # el(), button(), errorText(), focusAndScroll()
│       ├── icons.js                   # icon() and iconHtml() from the sprite
│       ├── paths.js                   # Every page address
│       ├── workflow.js                # Stages, statuses, process types
│       ├── ncr-fields.js              # The NCR form's fields, in form order
│       ├── formatters.js              # Dates, names, Yes/No, labels
│       └── validation.js              # The same checks as the server, run first in the browser
│
├── server/
│   ├── app.js                         # Fastify server and static files
│   ├── routes/                        # Web addresses/API endpoints
│   │   ├── lookups.js
│   │   ├── ncrs.js
│   │   └── stats.js
│   ├── db/                            # Neon Postgres access (repositories)
│   │   ├── index.js                   # Connects to Neon: query() and transaction()
│   │   ├── history-repo.js
│   │   ├── lookup-repo.js
│   │   ├── ncr-repo.js
│   │   ├── schema.sql
│   │   ├── seed.js
│   │   └── stats-repo.js
│   └── lib/
│       ├── audit.js
│       ├── respond.js                 # Shared API response helpers
│       └── validation.js
│
├── scripts/
│   └── generate-wbs.py                # Generates docs/wbs.xlsx
│
└── docs/
    ├── requirements.md                # Product requirements
    ├── data-model.md                  # Database and NCR fields
    ├── api-contract.md                # Frontend/backend API contract
    ├── how-we-work.md                 # Full team workflow
    ├── team-workflow.md               # Branch and pull request rules
    ├── lean-ux-canvas.md
    ├── wbs.xlsx                       # Work breakdown structure
    ├── deliverables/
    ├── images/                        # ERD diagrams
    └── crossfire/                     # Source reference documents
```

The tables are created by `npm run seed` from `server/db/schema.sql`. The
server itself never changes the schema. `.env` is ignored by Git and must not
be committed.

## Application flow

The intended request flow is:

```text
Browser page
    -> fetch('/api/...')
    -> Fastify route in server/routes/
    -> repository in server/db/
    -> Neon Postgres database
```

Use the field names and rules in
[docs/data-model.md](docs/data-model.md), and use the request and response
shapes in [docs/api-contract.md](docs/api-contract.md).

Successful responses use:

```json
{ "ok": true, "data": {} }
```

Errors use:

```json
{ "ok": false, "errors": { "_form": "A helpful message" } }
```

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Check that the server is running. |
| `GET` | `/api/ncrs` | List NCRs with optional filters. |
| `GET` | `/api/ncrs/:id` | Get one NCR and its details. |
| `POST` | `/api/ncrs` | Create an NCR. |
| `PATCH` | `/api/ncrs/:id/sections/:section` | Save a section. |
| `POST` | `/api/ncrs/:id/sections/:section/submit` | Submit a section. |
| `GET` | `/api/notifications?group=` | List a group's notices (`unread=true` for unread only). |
| `PATCH` | `/api/notifications/:id/read` | Mark one notice read. |
| `GET` | `/api/lookups` | Get suppliers, products, users, and fixed lists. |
| `GET` | `/api/stats` | Get dashboard statistics. |

The API routes are prototype work. In particular, inspect the TODO comments in
`server/routes/ncrs.js` before relying on create, update, or submit behavior.

## Where code belongs

- Put page structure and accessible form markup in `index.html` or `pages/`.
- Put shared CSS in `css/` and page-specific CSS in `css/pages/`.
- Put frontend page behavior in `js/pages/`.
- Put reusable frontend UI behavior in `js/components/`.
- Put API calls and frontend data coordination in `js/services/`.
- Put validation and formatting helpers in `js/utils/`.
- Put Fastify route handlers in `server/routes/`.
- Put database access and repository logic in `server/db/`.
- Put reusable backend response helpers in `server/lib/`.
- Put requirements and technical decisions in `docs/`.

Keep frontend code separate from backend code. Page scripts should call frontend
services, frontend services should call the API, and route/database code should
not query or modify the browser DOM.

## Frontend conventions

- Use ES modules with explicit `.js` extensions in imports.
- Use `addEventListener()` instead of inline event handlers.
- Use `textContent` when displaying user-entered text.
- Keep shared initialization in `js/app.js`.
- Reuse `ncr-form.js` for both create and edit flows.
- Put shared design values in `css/variables.css`.
- Import shared styles through `css/main.css`.
- Keep page-specific styles in `css/pages/`.
- Use `js/services/api-client.js` for requests instead of calling `fetch`
  directly throughout page scripts.

## Backend and data conventions

- Use the field names and rules in [docs/data-model.md](docs/data-model.md).
- Use the request and response shapes in
  [docs/api-contract.md](docs/api-contract.md).
- Keep database access in `server/db/` rather than inside page code.
- Do not commit `node_modules` or `.env` (it holds the database password).
- Repository functions are `async`: always `await` them.
- Keep the server on port `3000` during development so all team members use
  the same browser origin.
- Use `requests.http` for quick manual API checks after starting the server.

## Team workflow

Read [docs/how-we-work.md](docs/how-we-work.md) for the complete workflow. The
essential rules are:

1. Pick one GitHub issue and leave a comment saying you are starting it.
2. Update `main`, then create one branch for that issue:

   ```sh
   git checkout main
   git pull
   git checkout -b feature/N2-quality-fields
   ```

   Replace `N2-quality-fields` with your issue code and a short description.
3. Make and test the change on that branch.
4. Commit with the issue code at the beginning of the message, then push:

   ```sh
   git add .
   git commit -m "N2: add the quality section fields"
   git push -u origin feature/N2-quality-fields
   ```

5. Open one pull request for the issue and include `Closes #<issue-number>` in
   the description:

   ```sh
   gh pr create --fill
   ```

Another team member must review and approve the pull request before it is
merged. Never push directly to `main`.

## Before finishing a feature

There is no automated test script configured yet. At minimum:

- Run the server and check the affected page in the browser.
- Check the browser console for errors.
- Test valid input, invalid input, and missing required values.
- Check the relevant API request and response in the browser Network tab.
- Use `requests.http` for relevant endpoint checks.
- Test keyboard navigation, visible focus, labels, and narrow layouts.
- Confirm the pull request has been reviewed and approved.
