# Fire-NCR

[Read how we work](docs/how-we-work.md) before starting a task.

Fire-NCR is a CrossFire non-conformance report (NCR) web application. It is
being built so quality inspectors can create, review, update, and close NCRs
through a browser instead of maintaining them in Excel.

## Current status

This checkout contains a working Node.js/Fastify backend prototype and a
partially started frontend.

The backend currently includes:

- A Fastify server that serves the repository and exposes the API.
- A SQLite schema and database connection.
- Database repositories for NCRs, lookups, history, and dashboard statistics.
- A seed script with sample NCR data.
- API routes for health checks, NCRs, lookups, and statistics.

The frontend currently includes a designed dashboard/landing page in
`index.html`, API client/service helpers, and page files for the planned NCR
workflows. Several page, CSS, and JavaScript files are still scaffolding.

The NCR list and dashboard statistic routes read from the database. Some NCR
create, update, and section-submission behavior is still marked TODO in
`server/routes/ncrs.js`. Check
[docs/api-contract.md](docs/api-contract.md) before implementing those routes or
their frontend pages.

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

> **Note:** Keep your working copy outside OneDrive/iCloud folders (for example,
> clone it into `~/code/Fire-NCR`). Cloud syncing can lock the SQLite database
> file while the server is using it.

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

To populate the local SQLite database with the sample records:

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
│   ├── dashboard.html                 # Dashboard
│   ├── ncr-create.html                # Create an NCR
│   ├── ncr-details.html               # View one NCR
│   ├── ncr-edit.html                  # Edit an NCR
│   ├── ncr-history.html               # Browse NCR history
│   └── help.html                      # User help page
│
├── css/
│   ├── main.css                       # Shared CSS entry point
│   ├── variables.css                  # Shared design values
│   ├── base.css                       # Base element styles
│   ├── layout.css                     # Shared page layout
│   ├── components.css                 # Reusable UI components
│   ├── print.css                      # Print styles
│   └── pages/
│       ├── dashboard.css
│       ├── landing.css
│       ├── ncr-form.css
│       └── ncr-details.css
│
├── js/
│   ├── app.js                         # Shared frontend initialization
│   ├── components/
│   │   ├── navigation.js
│   │   └── notifications.js
│   ├── pages/
│   │   ├── dashboard.js
│   │   ├── landing.js
│   │   ├── ncr-details.js
│   │   ├── ncr-form.js
│   │   └── ncr-history.js
│   ├── services/
│   │   ├── api-client.js              # Fetch wrapper for API requests
│   │   ├── ncr-service.js             # NCR API operations
│   │   └── storage-service.js
│   ├── data/
│   │   └── mock-data.js
│   └── utils/
│       ├── formatters.js
│       └── validation.js
│
├── server/
│   ├── app.js                         # Fastify server and static files
│   ├── routes/                        # Web addresses/API endpoints
│   │   ├── lookups.js
│   │   ├── ncrs.js
│   │   └── stats.js
│   ├── db/                            # SQLite database and repositories
│   │   ├── index.js                   # Opens DB and applies schema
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

The SQLite file is created automatically at
`server/db/firencr.sqlite` when the database module runs. It is ignored by
Git through `*.sqlite` and must not be committed.

## Application flow

The intended request flow is:

```text
Browser page
    -> fetch('/api/...')
    -> Fastify route in server/routes/
    -> repository in server/db/
    -> SQLite database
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
- Do not commit `node_modules` or `*.sqlite` files.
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
