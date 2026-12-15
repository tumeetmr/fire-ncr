# How we work — read this first

This is the guide for everyone on the team. If you have never worked on a group
coding project before, read the whole thing once. It takes about ten minutes and
it will save you a lot of confusion later.

Every GitHub issue links back to this file.

---

## 1. The project in one paragraph

We are building a web app for CrossFire so their quality inspectors can raise
Non-Conformance Reports (NCRs) on a computer instead of in Excel. The app has
two halves. The **backend** is a small server that stores the data in a database
and answers questions over the internet. The **frontend** is the pages you see in
the browser. Two of us work on the backend and three on the frontend.

---

## 2. Set up your computer (do this once)

You need three things installed. Open Terminal (Mac) or Git Bash (Windows) and
check each one:

```sh
git --version      # any version is fine
node --version     # must say v22 or higher (LTS)
gh --version       # the GitHub command-line tool
```

If any command says "command not found", install it:

- **git** — https://git-scm.com/downloads
- **node** — https://nodejs.org (download the LTS version)
- **gh** — https://cli.github.com

Then sign in to GitHub from the terminal, once:

```sh
gh auth login
```

Pick: GitHub.com → HTTPS → Login with a web browser. It shows you a code, opens
your browser, and you paste the code in.

---

## 2b. The database (Neon)

The app stores its data in Neon, a free hosted Postgres database, so you do not
install a database. Each person uses the **dev** branch through a `.env` file;
the deployed site uses **main**. The steps to fill `.env` and run `npm run seed`
are in [setup.md](setup.md#database-setup).

### Signing in during development

After `npm run seed`, every seeded user can sign in at `/pages/login.html`
with the development password `admin123` (development database only):

| Email | Group |
|---|---|
| `quality@firencr.com` | Quality |
| `engineering@firencr.com` | Engineering |
| `operations@firencr.com` | Operations |
| `procurement@firencr.com` | Procurement |
| `tumee@firencr.com`, `kayden@firencr.com`, `nathan@firencr.com`, `nomuun@firencr.com`, `jack@firencr.com` | Administrator |

Anyone can also register a new account; it has no group, so it is read-only.
Without signing in, the API answers `401`. For local testing with `requests.http`,
set `ALLOW_DEMO_USER=true` in `.env`: the server then treats unsigned requests as
Sam Lee, the Quality user (or the user in the `X-Demo-User-Id` header). Never set it on Vercel.

### How to add a user (P3-6, #520)

1. Sign in as an Administrator (for example `tumee@firencr.com`), open the menu and choose **Users**.
2. Press **Add user**. Fill in first name, last name and email, and tick every group the
   person works in (none = read-only).
3. Type a temporary password or press **Generate**. Copy it now: it is not shown again.
4. **Save**. The new row says *Must set password*. Give the person their email and the
   temporary password.
5. They sign in with it and land on **Set your password**. Nothing else works until they
   save their own, then the row says *Active*.

**Edit** on a row changes groups (takes effect on their next click), **Reset password**
(a new temporary one, shown once, and they are signed out everywhere), or
**Turn off account** (signed out everywhere, cannot sign in until it is turned back on).
You cannot remove your own Administrator group, reset your own password or turn yourself
off: ask another Administrator. To test the API instead, use the P3-6 block at the end of
`requests.http`.

**Access rules (who can see or call what)**
- Pages: `js/services/access.js`. New pages need a login by default; add a page to
  `PUBLIC_PAGES` to open it, or to `PAGE_ROLES` to limit it to a role.
- Buttons, links, sections: add `data-roles="any"` or `data-roles="Quality,Engineering"`.
  In script code use `hasRole(user, roles)`.
- API: `server/lib/access.js`. Everything under `/api/` needs a login except
  `PUBLIC_PREFIXES`; add a line to `ROLE_RULES`, or use `requireRoles("Quality")` as a
  route `preHandler`.

---

## 3. Get the project onto your computer (do this once)

```sh
git clone https://github.com/OWNER/Fire-NCR.git
cd Fire-NCR
npm install
npm start
```

Replace `OWNER` with whatever our repo's real address is — ask in the group chat.

`npm install` downloads the libraries the project needs. It creates a folder
called `node_modules` which is huge; we never commit it to git.

`npm start` runs the server. Leave that terminal window open. Now open
**http://localhost:3000** in your browser. That is our app.

To stop the server, click that terminal window and press `Ctrl` + `C`.

> **Always use port 3000.** Do not open the HTML files by double-clicking them.
> The pages need the server running to load their data, and double-clicking
> opens them from `file://` which breaks everything.

---

## 4. How to work on an issue

This is the loop you repeat for every task. It is the same five steps every
time.

### Step 1 — Pick your issue

Go to the repo on GitHub, click **Issues**, and filter by your name:

```sh
gh issue list --assignee @me
```

Each issue title starts with a short code in brackets, like `[N2]`. That code is
the task's name. Start with the one whose milestone is the current sprint.

Leave a comment on the issue saying you are starting it, so nobody does it
twice.

### Step 2 — Make a branch

A **branch** is your own copy of the code where you can work without breaking
anyone else's work. Never write code directly on `main`.

```sh
git checkout main
git pull
git checkout -b feature/N2-quality-fields
```

The branch name is `feature/` + the issue code + a couple of words. Use your own
issue code, not `N2`.

What those commands mean:
- `git checkout main` — go back to the shared version
- `git pull` — download everyone else's latest work
- `git checkout -b <name>` — make a new branch and switch to it

### Step 3 — Do the work

Follow the steps in the issue. They are written in order.

Save often. Check your work in the browser as you go — do not write everything
and then look at it at the end.

### Step 4 — Commit and push

A **commit** is a save point with a message. A **push** uploads it to GitHub.

```sh
git add .
git commit -m "N2: add the quality section fields"
git push -u origin feature/N2-quality-fields
```

Start your commit message with the issue code. After the first push on a branch,
later pushes are just `git push`.

### Step 5 — Open a pull request

A **pull request** (PR) asks the team to review your work and merge it into
`main`.

```sh
gh pr create --fill
```

Then edit the description and add one line:

```
Closes #42
```

Use your issue's number (you can see it on GitHub). That line makes GitHub close
the issue automatically when your work is merged.

Post the PR link in the group chat and ask someone to review it. **Someone else
has to approve it before it can be merged** — that is on purpose, not a
punishment.

---

## 5. Reviewing someone else's pull request

When somebody asks you to review:

1. Open the PR on GitHub and read the **Files changed** tab.
2. Pull their branch and actually run it:
   ```sh
   git fetch
   git checkout feature/THEIR-BRANCH-NAME
   npm install
   npm start
   ```
3. Click through the thing they built. Try to break it — leave a field empty,
   type letters into a number box, press Tab through the page.
4. On GitHub click **Review changes**. Approve it, or leave a comment saying
   what is wrong. Be specific and be kind.
5. Go back to your own branch when you are done:
   ```sh
   git checkout feature/YOUR-BRANCH-NAME
   ```

---

## 6. When something goes wrong

Most problems are one of these.

**"command not found: npm"**
Node is not installed, or you need to close and reopen the terminal.

**"fatal: not a git repository"**
You are in the wrong folder. Run `cd` into the Fire-NCR folder first. Type `pwd`
to see where you are.

**The page is blank and the browser console shows red errors**
Open the console with `F12` → Console tab. Read the first red line. It usually
names the file and line number. A blank page is almost always one typo.

**"DATABASE_URL is not set"**
You have no `.env` file yet. Follow "Database setup" in [setup.md](setup.md) (copy
`.env.example` to `.env` and paste the Neon **dev** connection string).

**The data looks wrong or the database is broken**
Reset the **dev** branch in Neon (Branches → dev → Reset from parent), then
run `npm run seed`. Your local database is only a copy, so nothing is lost.

**"Cannot GET /api/..."**
The server is not running, or the route does not exist yet. Check the terminal
where you ran `npm start`.

**git says "merge conflict"**
Two people changed the same lines. Do not panic and do not delete anything.
Post in the group chat and fix it together — this is normal and takes five
minutes with someone watching.

**You are stuck for more than 30 minutes**
Stop and ask. Post in the group chat with: what you are trying to do, what you
tried, and the exact error message. Being stuck quietly for two days is the
single biggest way a group project fails.

---

## 7. Rules we agreed on

- One issue, one branch, one pull request.
- Never push straight to `main`.
- Never edit a file that belongs to someone else — ask them instead. The file
  ownership list is in the task breakdown document.
- Never commit `node_modules` or your `.env` file (it holds the database
  password and the Blob token). They are in `.gitignore` already.
- If you change something everyone uses (a shared stylesheet, the API), say so
  in the group chat.
- Update your issue if you get blocked, so the rest of us can see it.

### How to add a UI component

The UI is built from the components in `docs/NCR-UI-components.xlsx`, smallest
first (atoms, then molecules, organisms, templates).

- One CSS file per component, named after it, in its level's folder:
  `css/atoms/button.css`, `css/molecules/form-field.css`. Import it in
  `css/main.css` under that level.
- BEM-style class names: the block (`.btn`), a modifier for each variant
  (`.btn--primary`), and an `is-` class for each state (`.btn.is-loading`).
- Only use the tokens in `css/variables.css`. Need a new colour or size? Add a
  token there first.
- Show every variant and state in your component's section of
  `pages/ui-kit.html` (http://localhost:3000/pages/ui-kit.html).
- Set your rows' Status in the spreadsheet: *In progress* when you open the pull
  request, *Done* when it is merged.

---

## 8. What "done" means

Before you close an issue, all of these must be true:

- [ ] The thing in the issue works when you click it in the browser.
- [ ] You tried the broken case too — empty field, wrong input, no internet.
- [ ] The browser console has no red errors (`F12` → Console).
- [ ] Someone else reviewed and approved your pull request.
- [ ] Your pull request says `Closes #<your issue number>`.

For pages, two extra checks, because our grade depends on them:

- [ ] The page passes https://validator.w3.org with zero errors.
      (Copy the page source, choose "Validate by Direct Input", paste, check.)
- [ ] You can use the whole page with only the `Tab`, `Enter` and arrow keys,
      and you can always see which thing is selected.
