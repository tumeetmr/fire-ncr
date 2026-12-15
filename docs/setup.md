# Development setup

How to run Fire-NCR on your computer. For what the app does, see the [README](../README.md).

## Requirements

- Git
- Node.js 22 or higher
- A [Neon](https://neon.tech) Postgres database
- A Vercel Blob store (only needed for file attachments)

## Database setup

Do this once. You need a `.env` file in the project root (it is ignored by Git,
never commit it):

1. Copy `.env.example` to `.env`.
2. In your Neon project, click **Connect** and copy the **pooled** connection
   string (the host contains `-pooler`) into `DATABASE_URL`. If the project also
   serves a deployed site, use a separate **dev** branch locally.
3. For attachments, open your Blob store in the Vercel dashboard (**Storage**)
   and copy `BLOB_READ_WRITE_TOKEN` into `.env`.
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
| `APP_URL` | The start of every link in an email, e.g. `https://firencr.vercel.app`. Empty = the Vercel address, or `http://localhost:3000` locally. |

With no Gmail values the server uses a free throwaway
[Ethereal](https://ethereal.email) inbox: nothing is delivered, and each
email's preview link is printed in the server terminal and shown on the Email
log tab.

**Making the App password**:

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
- Reuse `js/pages/ncr-form.js` for both create and edit flows.
- Put shared design values in `css/variables.css`.
- Import shared styles through `css/main.css`.
- Keep page-specific styles in `css/pages/`.
- Use `js/services/api-client.js` for requests instead of calling `fetch`
  directly throughout page scripts.

## Backend and data conventions

- Use the field names and rules in [docs/data-model.md](data-model.md).
- Use the request and response shapes in
  [docs/api-contract.md](api-contract.md).
- Keep database access in `server/db/` rather than inside page code.
- Do not commit `node_modules` or `.env` (it holds the database password).
- Repository functions are `async`: always `await` them.
- Keep the server on port `3000` during development so all team members use
  the same browser origin.
- Use `requests.http` for quick manual API checks after starting the server.
