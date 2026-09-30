# Fire-NCR

A non-conformance report (NCR) project built with plain HTML, CSS, and JavaScript. The planned pages support creating, viewing, editing, and browsing reports.

**Current status:** This repository contains the project structure and empty starter files. The pages, styles, and JavaScript still need to be implemented. The logo files are empty placeholders; replace them with real images before using them.

## Run locally
asd

There is no package installation or build step. Open the project folder in your editor and serve the root folder using a local HTTP server.

If Python 3 is installed, run this command from the project root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://localhost:8000` in your browser. Press `Ctrl+C` in the terminal to stop the server. Alternatively, use your editor's local server feature.

Use the server instead of double-clicking HTML files so JavaScript modules can load correctly. The pages will be blank until their content is added.

## Project structure

```text
Fire-NCR/
│
├── index.html                    # Dashboard
├── README.md                     # Setup instructions and team workflow
├── .gitignore
│
├── pages/
│   ├── ncr-create.html           # Quality Inspector creates an NCR
│   ├── ncr-details.html          # View one report and its progress
│   ├── ncr-edit.html             # Update an existing report
│   ├── ncr-history.html          # Browse Active and Closed reports
│   └── help.html                 # Instructions for users
│
├── assets/
│   ├── images/
│   │   ├── crossfire-logo.png
│   │   └── team-logo.png
│   └── icons/
│
├── css/
│   ├── main.css                  # Imports the shared styles
│   ├── variables.css             # Colours, spacing, fonts
│   ├── base.css                  # Reset and default element styles
│   ├── layout.css                # Header, sidebar, content, grid
│   ├── components.css            # Buttons, inputs, tables, messages
│   ├── print.css                 # Printed report styling
│   │
│   └── pages/
│       ├── dashboard.css
│       ├── ncr-form.css          # Shared by create and edit
│       └── ncr-details.css
│
├── js/
│   ├── app.js                    # Shared page initialization
│   │
│   ├── components/
│   │   ├── navigation.js         # Shared navigation
│   │   └── notifications.js      # Success and error messages
│   │
│   ├── pages/
│   │   ├── dashboard.js          # Counts and recent NCRs
│   │   ├── ncr-form.js           # Create/edit form behavior
│   │   ├── ncr-details.js        # Display a selected NCR
│   │   └── ncr-history.js        # Search, filter, and sort reports
│   │
│   ├── services/
│   │   ├── ncr-service.js        # NCR create/read/update operations
│   │   └── storage-service.js    # Browser storage access
│   │
│   ├── data/
│   │   └── mock-data.js          # Sample NCRs, suppliers, and users
│   │
│   └── utils/
│       ├── validation.js        # Reusable field checks
│       └── formatters.js        # Date and display formatting
│
└── docs/
    ├── requirements.md
    ├── data-model.md
    └── team-workflow.md
```

## Where to put your code

| Location | Responsibility |
| --- | --- |
| `index.html`, `pages/` | Page structure, semantic HTML, forms, and accessible labels. |
| `css/variables.css` | Shared colours, font sizes, spacing, and other CSS custom properties. |
| `css/base.css` | Reset rules and defaults for HTML elements. |
| `css/layout.css` | Shared header, navigation, content areas, and responsive layout. |
| `css/components.css` | Reusable buttons, form controls, tables, and messages. |
| `css/pages/` | Styles specific to a page or the shared NCR form. |
| `css/print.css` | Rules for printing reports. |
| `js/app.js` | Shared initialization, such as navigation and common UI behaviour. |
| `js/components/` | Reusable navigation and notification behaviour. |
| `js/pages/` | Page-specific event listeners, rendering, and coordination. |
| `js/services/ncr-service.js` | NCR operations and rules, independent of the page HTML. |
| `js/services/storage-service.js` | Reading and writing browser storage. |
| `js/data/mock-data.js` | Fictional sample reports, suppliers, and users. |
| `js/utils/` | Reusable validation and formatting functions. |
| `assets/` | Actual images and icons. |
| `docs/` | Requirements, the agreed data model, and team conventions. |

Keep page code focused on the interface. A typical flow should be:

```text
HTML form → page script → validation → NCR service → storage service
```

The page script uses the result to update the interface or show a notification. Services and utilities should not query or modify the page DOM.

## Build and connect a page

1. Add the HTML structure to the relevant page.
2. Link the shared stylesheet and any page-specific stylesheet.
3. Load the shared JavaScript and the page script as modules.
4. Add event listeners in the page script and call services for data operations.
5. Check the page through the local server and inspect the browser console.

For example, use this as a starting point for `pages/ncr-create.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Create NCR | Fire-NCR</title>
    <link rel="stylesheet" href="../css/main.css">
    <link rel="stylesheet" href="../css/pages/ncr-form.css">
    <link rel="stylesheet" href="../css/print.css" media="print">
    <script type="module" src="../js/app.js"></script>
    <script type="module" src="../js/pages/ncr-form.js"></script>
  </head>
  <body>
    <header><!-- Shared header and navigation --></header>
    <main>
      <h1>Create NCR</h1>
      <form id="ncr-form"><!-- Add labelled fields and a submit button --></form>
    </main>
  </body>
</html>
```

These examples are instructions to implement; the starter files do not contain this code yet.

### Relative paths

HTML asset paths are relative to the HTML file. JavaScript imports are relative to the importing JavaScript file. CSS imports and image URLs are relative to the stylesheet.

| Reference | From `index.html` | From a file in `pages/` |
| --- | --- | --- |
| Shared CSS | `css/main.css` | `../css/main.css` |
| Shared JavaScript | `js/app.js` | `../js/app.js` |
| Dashboard link | `index.html` | `../index.html` |
| Create page link | `pages/ncr-create.html` | `ncr-create.html` |
| Logo image | `assets/images/crossfire-logo.png` | `../assets/images/crossfire-logo.png` |

When building shared navigation in JavaScript, account for both the root dashboard and the nested pages. Links inserted into HTML resolve against the current page, not the JavaScript file.

## CSS conventions

Use `css/main.css` to import the shared styles in this order. Keep these imports before any other CSS rules:

```css
@import url("./variables.css");
@import url("./base.css");
@import url("./layout.css");
@import url("./components.css");
```

Link page-specific styles after `main.css` in the HTML. Link `print.css` separately with `media="print"`, as shown above.

- Define reusable design values in `variables.css` and reference them with `var(--property-name)`.
- Use descriptive classes such as `.ncr-table`, `.form-field`, and `.button-primary`.
- Move styles used on several pages into a shared stylesheet.
- Use `ncr-form.css` for both create and edit pages.
- Keep styles in CSS files rather than inline `style` attributes.

## JavaScript conventions

Use ES modules with `export` and `import` to share functions. Include the `.js` extension and the correct relative path in imports.

For example, after implementing and exporting a `getNcrById` function in `js/services/ncr-service.js`, import it from `js/pages/ncr-details.js` with:

```js
import { getNcrById } from "../services/ncr-service.js";
```

- Use `const` by default and `let` when a value changes.
- Use `addEventListener()` instead of inline handlers such as `onclick`.
- Initialize shared UI in `app.js`; initialize each page in its page script. Avoid attaching the same event listener in both.
- Use `textContent` to display user-entered text.
- Keep validation in `utils/validation.js` and display formatting in `utils/formatters.js`.
- Reuse `ncr-form.js` for create and edit. Use an explicit page marker or report ID to select the mode.
- Only load scripts relevant to the current page. The help page can use `app.js` alone unless it needs additional behaviour.

## NCR data and browser storage

Before implementing the forms and services, agree on the report fields, ID format, allowed statuses, and required values in `docs/data-model.md`. Keep mock data and all pages consistent with that model.

For the browser-storage prototype:

- Put all `localStorage` access in `storage-service.js`, including JSON serialization, parsing, and handling missing or invalid data.
- Put create, read, and update operations in `ncr-service.js`. Page scripts should call that service instead of accessing storage directly.
- Seed fictional mock data only when the storage key is absent. Do not overwrite saved edits or repopulate an intentionally empty report list on every refresh.
- Pass a report ID in links such as `ncr-details.html?id=EXAMPLE-001` and read it with `URLSearchParams`. Show a helpful message if it is missing or unknown.
- Keep the server address and port consistent while developing: browser storage is tied to the origin and browser profile. It does not synchronize between team members or devices, and clearing browser data removes it.

## Suggested development order

1. Record the required features in `docs/requirements.md` and the report shape in `docs/data-model.md`.
2. Build the shared colours, typography, layout, navigation, and components.
3. Implement mock data, storage access, and NCR service operations.
4. Build the create form and validation, then reuse the form for editing.
5. Build report details and history, including missing-report and empty-list states.
6. Build dashboard counts and recent reports from the same service data.
7. Add help content, print styles, and responsive refinements.

## Team workflow

- Use a branch for each feature, for example `feature/ncr-create`.
- Agree on shared function names, data fields, and CSS classes before splitting related work.
- Coordinate changes to shared files such as `app.js`, `main.css`, and the services.
- Keep commits focused and describe what changed.
- Review and test changes before merging into the team's main branch.
- Record team-specific decisions in `docs/team-workflow.md` and update this README when the structure or setup changes.

## Before finishing a feature

There are no automated tests configured yet. Check the implemented behaviour manually:

- Open the affected pages directly and through navigation; check for missing files and console errors.
- Try valid input, invalid input, and missing required values.
- Create a report, find it in history, open its details, edit it, and refresh to verify persistence.
- Check dashboard counts against the stored reports.
- Check empty lists and missing or unknown report IDs.
- Test keyboard navigation, visible focus, form labels, and narrow screen layouts.
- Check print preview after implementing report printing.
