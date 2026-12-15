# Fire-NCR

A full-stack web app for reporting and resolving non-conforming products. It replaces
CrossFire's paper and Excel non-conformance report (NCR) with one shared, role-based workflow.

**[Live demo](https://firencr.vercel.app)** · [API contract](docs/api-contract.md) · [Data model](docs/data-model.md) · [Setup](docs/setup.md)

![The NCR log, with views, search, filters and each report's progress](docs/images/screenshots/ncr-log.png)

## Try it

1. Open the [sign-in page](https://firencr.vercel.app/pages/login.html).
2. Open the **Demo** panel at the bottom right and sign in as Quality, Engineering, Purchasing or Admin.
3. Create an NCR, use **Quick fill** to complete each section, and switch users to move it along.

The demo is shared, so please don't enter real information.

## How it works

Each NCR moves from one department to the next. The next group is notified when it is their turn.

```mermaid
flowchart LR
    Q[Quality<br/>reports the defect] --> E[Engineering<br/>decides the disposition]
    Q -. engineering not required .-> P
    E --> P[Purchasing<br/>acts on the decision]
    P --> C[Close-out<br/>Quality re-inspects]
    C -- passed --> D([Closed])
    C -- failed --> N([Closed, new NCR opened])
    N -.-> Q
```

## Features

- **Role-based access:** pages and API routes check the user's groups, and administrators manage accounts.
- **Guided forms:** server-saved drafts, conditional fields, and validation in both the browser and the API.
- **Notifications:** an in-app bell and branded emails when an NCR reaches a group.
- **NCR log:** search, filters, sorting, personal queue and drafts, and CSV export.
- **Full history:** who changed what and when, for every NCR.
- **Attachments:** photos and PDFs, checked by file content as well as type.
- **Printable report:** follows the layout of the original paper form and saves as PDF.

| NCR details | Printable report |
|---|---|
| ![NCR details with the four stages and recent activity](docs/images/screenshots/ncr-details.png) | ![Report in the layout of the paper form](docs/images/screenshots/report.png) |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS and JavaScript (ES modules), with no framework or build tool |
| Backend | Node.js 22, Fastify 5 |
| Database | PostgreSQL on Neon |
| File storage | Vercel Blob |
| Email | Nodemailer |
| Hosting | Vercel |

## Technical highlights

- **A component system without a framework.** The interface is built from reusable atoms, molecules
  and organisms that share design tokens. See the
  [live UI kit](https://firencr.vercel.app/pages/ui-kit.html) (sign in through the Demo panel first).
- **Authentication using Node's own crypto.** Passwords are hashed with scrypt. Sessions use `HttpOnly`
  cookies, and only a hash of each session token is stored. Repeated failed sign-ins
  are blocked for a short time.
- **Access rules in one place.** [`server/lib/access.js`](server/lib/access.js) decides who can call each API route.
- **Safe exports.** CSV cells that Excel could run as formulas are escaped.

## Architecture

```mermaid
flowchart LR
    B[Browser pages<br/>js/pages] --> S[API services<br/>js/services]
    S -->|JSON over HTTP| R[Fastify routes<br/>server/routes]
    R --> D[Repositories<br/>server/db]
    D --> P[(Neon Postgres)]
    R --> V[(Vercel Blob)]
```

The main tables (all 16 are in [`schema.sql`](server/db/schema.sql)):

```mermaid
erDiagram
    SUPPLIER |o--o{ NCR : supplies
    PRODUCT |o--o{ NCR : "is reported in"
    APP_USER ||--o{ NCR : creates
    APP_USER ||--o{ USER_GROUP_MEMBER : has
    USER_GROUP ||--o{ USER_GROUP_MEMBER : contains
    NCR ||--o| NCR_ENGINEERING : has
    NCR ||--o| NCR_PURCHASING : has
    NCR ||--o| NCR_CLOSEOUT : has
    NCR ||--o{ NCR_HISTORY : logs
    NCR ||--o{ NCR_ATTACHMENT : has
    NCR ||--o{ NOTIFICATION : triggers
```

```text
pages/    HTML pages
css/      Design tokens and atomic components
js/       Page scripts, components, API services and helpers
server/   Fastify routes, database access and shared rules
api/      Vercel entry point
docs/     Requirements, data model, API contract and guides
```

## Run locally

You need Node.js 22+ and a Neon Postgres database.

```sh
git clone https://github.com/tumeetmr/fire-ncr.git
cd fire-ncr
npm install
cp .env.example .env   # then set DATABASE_URL
npm run seed           # creates the tables and 17 sample NCRs
npm start              # http://localhost:3000
```

See [docs/setup.md](docs/setup.md) for attachments, email and resetting the sample data.

## Team

Built by five students at Niagara College for PROG1180 (Project Planning & Design), Fall 2026.
We worked from GitHub issues, with feature branches and pull requests.

| Member | Main contributions |
|---|---|
| [tumeetmr](https://github.com/tumeetmr) | Fastify API, sign-in and sessions, Postgres migration, UI component system, Purchasing data and API, Quality close-out, CSV export, deployment |
| [KForeman-Engineer](https://github.com/KForeman-Engineer) | Original database design, validation, attachments API, close and replace, email notifications |
| [KingJT17](https://github.com/KingJT17) | Base styles, NCR details page, Engineering and Purchasing forms, WBS automation |
| [Nomkwk](https://github.com/Nomkwk) | Quality form, printable report, user administration |
| [ncirone](https://github.com/ncirone) | Dashboard, filters and sorting, notification bell, drafts list, help page |

## License

The code is available under the [MIT License](LICENSE). CrossFire's name, logo and documents
belong to CrossFire and are not covered by this license.
