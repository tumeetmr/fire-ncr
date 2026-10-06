# Fire-NCR

[Read how we work](docs/how-we-work.md) before starting a task.

Fire-NCR is a CrossFire non-conformance report (NCR) web application. It is
being built so quality inspectors can create, review, update, and close NCRs
through a browser instead of maintaining them in Excel.

## Current status


The repository currently contains:

- A Node.js backend using Fastify.
- A SQLite database schema, database connection, repository, and seed script.
- Prototype API routes for NCRs, lookups, and dashboard statistics.
- Frontend page, CSS, and JavaScript files that are still starter scaffolding.
- Project requirements, data model, API contract, and team workflow documents.

The API route files still contain prototype or sample responses in places. The
frontend pages and shared styles/scripts need to be implemented against the API
contract in [docs/api-contract.md](docs/api-contract.md).

## Requirements

Install these tools before working on the project:

- Git
- Node.js 20 or newer
- npm, included with Node.js
- GitHub CLI (`gh`) for the team workflow

Check your versions with:

```sh
git --version
node --version
npm --version
gh --version
```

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

To populate the local database with the seed data:

```sh
npm run seed
```

Do not open the HTML files by double-clicking them. The application needs to be
served from `http://localhost:3000` so browser requests to `/api/...` work.

## Project structure

```text
Fire-NCR/
├── server.js                          # Entrypoint: creates Fastify, registers server/app.js
├── package.json                       # npm scripts and dependencies
├── package-lock.json                  # Locked dependency versions
├── README.md                          # Project setup and development guide
├── .gitignore                         # Ignored local/generated files
│
├── public/                            # Website files (served by Vercel's CDN)
│   ├── index.html                         # Dashboard entry page
│   ├── assets/
│   │   └── images/
│   │       ├── crossfire-logo.png
│   │       ├── crossfire-logo-transparent.png
│   │       └── team-logo.png
│   │
│   ├── pages/
│   │   ├── ncr-create.html                # Create an NCR
│   │   ├── ncr-details.html               # View one NCR
│   │   ├── ncr-edit.html                  # Edit an NCR
│   │   ├── ncr-history.html               # Browse NCR history
│   │   └── help.html                      # User help page
│   │
│   ├── css/
│   │   ├── main.css                       # Shared CSS entry point
│   │   ├── variables.css                  # Shared design values
│   │   ├── base.css                       # Base element styles
│   │   ├── layout.css                     # Shared page layout
│   │   ├── components.css                 # Reusable UI components
│   │   ├── print.css                      # Print styles
│   │   └── pages/
│   │       ├── dashboard.css
│   │       ├── ncr-form.css
│   │       └── ncr-details.css
│   │
│   ├── js/
│   │   ├── app.js                         # Shared frontend initialization
│   │   ├── components/
│   │   │   ├── navigation.js
│   │   │   └── notifications.js
│   │   ├── pages/
│   │   │   ├── dashboard.js
│   │   │   ├── ncr-details.js
│   │   │   ├── ncr-form.js
│   │   │   └── ncr-history.js
│   │   ├── services/
│   │   │   ├── ncr-service.js
│   │   │   └── storage-service.js
│   │   ├── data/
│   │   │   └── mock-data.js
│   │   └── utils/
│   │       ├── formatters.js
│   │       └── validation.js
│
├── server/
│   ├── app.js                         # Fastify server and static files
│   ├── routes/                        # Web addresses/API endpoints
│   │   ├── lookups.js
│   │   ├── ncrs.js
│   │   └── stats.js
│   ├── db/                            # SQLite database code
│   │   ├── index.js
│   │   ├── ncr-repo.js
│   │   ├── schema.sql
│   │   └── seed.js
│   └── lib/                           # Shared backend helpers
│       └── respond.js
│
└── docs/
    ├── requirements.md                # Product requirements
    ├── data-model.md                  # Database and NCR fields
    ├── api-contract.md                # Frontend/backend API contract
    ├── how-we-work.md                 # Full team workflow
    ├── team-workflow.md               # Branch and pull request rules
    ├── images/                        # ERD diagrams
    └── crossfire/                     # Source reference documents
```

The database file is created automatically at `server/db/firencr.sqlite` when
the database module runs. It is ignored by Git and must not be committed.

## Application flow

The intended flow is:

```text
Browser page
    -> fetch('/api/...')
    -> Fastify route in server/routes/
    -> database/repository code in server/db/
    -> SQLite database
```

Use the API response format documented in
[docs/api-contract.md](docs/api-contract.md):

```json
{ "ok": true, "data": {} }
```

Errors use the same top-level shape with an `errors` object:

```json
{ "ok": false, "errors": { "_form": "A helpful message" } }
```

The main API endpoints are:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/ncrs` | List NCRs with optional filters. |
| `GET` | `/api/ncrs/:id` | Get one NCR and its details. |
| `POST` | `/api/ncrs` | Create an NCR. |
| `PATCH` | `/api/ncrs/:id/sections/:section` | Save a section. |
| `POST` | `/api/ncrs/:id/sections/:section/submit` | Submit a section. |
| `GET` | `/api/lookups` | Get dropdown and fixed-list values. |
| `GET` | `/api/stats` | Get dashboard statistics. |

## Where code belongs

- Put page structure and accessible form markup in `index.html` or `pages/`.
- Put shared CSS in `css/` and page-specific CSS in `css/pages/`.
- Put frontend page behavior in `js/pages/`.
- Put reusable frontend UI behavior in `js/components/`.
- Put API calls and frontend data coordination in `js/services/`.
- Put validation and formatting helpers in `js/utils/`.
- Put Fastify route handlers in `server/routes/`.
- Put database access and repository logic in `server/db/`.
- Put reusable backend response/helpers in `server/lib/`.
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

## Backend and data conventions

- Use the field names and rules in [docs/data-model.md](docs/data-model.md).
- Use the request and response shapes in
  [docs/api-contract.md](docs/api-contract.md).
- Keep database access in `server/db/` rather than inside page code.
- Do not commit `node_modules` or `*.sqlite` files.
- Keep the server on port `3000` during development so all team members use
  the same browser origin.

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
- Test keyboard navigation, visible focus, labels, and narrow layouts.
- Confirm the pull request has been reviewed and approved.
