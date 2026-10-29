// Builds the app shell (css/templates/app-shell.css) around the page's
// <main id="main"> and, if the page has one, its <aside id="rail">.
import { initSearch } from "./search.js";
import { trapFocus } from "./focus-trap.js";
import { readDraft } from "./draft-autosave.js";
import { iconHtml as icon } from "../utils/icons.js";
import { NCR_CREATE_PATH } from "../utils/paths.js";

const DESKTOP = window.matchMedia("(min-width: 1024px)");

// No sign-in yet (Prototype 1 is the Quality Rep only), so the header shows
// this person until the user and roles come from the server.
const CURRENT_USER = { name: "Quality Rep", roles: ["Quality"] };

const NEW_NCR = { href: NCR_CREATE_PATH, label: "New NCR", icon: "plus" };
// The dashboard is the NCR log, there is no separate list page
const NAV_ITEMS = [
    { href: "/pages/dashboard.html", label: "Dashboard (NCR log)", tabLabel: "Dashboard", icon: "dashboard" },
    { href: "/pages/suppliers.html", label: "Suppliers and products", tabLabel: "Catalog", icon: "list" }
];
const HELP = { href: "/pages/help.html", label: "Help", icon: "help" };

const initials = name => name.split(/\s+/).map(word => word[0]).join("").slice(0, 2);

// aria-current="page" marks the current page; the styles read it
function current(item, path) {
    return item.href === path ? ' aria-current="page"' : "";
}

// A half-written new NCR waits in localStorage; the New NCR links say so
const hasNewDraft = () => Boolean(readDraft(null));

function sideLink(item, path) {
    return `<a class="side-nav__link" href="${item.href}"${current(item, path)}>${icon(item.icon)}${item.label}</a>`;
}

function tabLink(item, path) {
    const draft = item === NEW_NCR && hasNewDraft();
    const label = draft ? ` aria-label="${item.label}, draft saved"` : "";
    return `<a class="tab-bar__tab" href="${item.href}"${label}${current(item, path)}>${icon(item.icon, "icon--lg")}<span class="tab-bar__label">${item.tabLabel ?? item.label}</span>${draft ? '<span class="tab-bar__badge tab-bar__badge--dot" aria-hidden="true"></span>' : ""}</a>`;
}

/* Bell with a count badge. The badge is aria-hidden, so the count is in the
   label; 10 or more shows 9+. No badge when the count is 0. */
export function setNotificationCount(button, count) {
    button.querySelector(".icon-btn__badge")?.remove();
    button.setAttribute("aria-label", count > 0 ? `Notifications, ${count} new` : "Notifications");

    if (count > 0) {
        const badge = document.createElement("span");
        badge.className = "icon-btn__badge";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = count > 9 ? "9+" : String(count);
        button.append(badge);
    }
}

function headerHtml() {
    const roles = CURRENT_USER.roles.map(role => `<li><span class="chip chip--on-dark">${role}</span></li>`).join("");

    return `
        <header class="app-header">
            <button type="button" class="icon-btn icon-btn--on-dark app-header__menu" aria-label="Menu" aria-expanded="false" aria-controls="side-nav">
                ${icon("menu")}
            </button>
            <a class="app-header__brand" href="/index.html">
                <span class="app-header__brand-mark">
                    <img src="/assets/images/crossfire-wordmark.png" alt="Crossfire" width="600" height="143">
                </span>
                <span class="app-header__brand-name">Fire-NCR</span>
                <span class="app-header__brand-tagline">Non-Conformance Reports</span>
            </a>
            <form class="search app-header__search" role="search" data-search>
                <label class="sr-only" for="header-search">Search NCRs</label>
                ${icon("search", "icon--md search__icon")}
                <input class="search__input" id="header-search" type="search" name="q" placeholder="Search NCRs" autocomplete="off">
                <button type="button" class="search__clear" aria-label="Clear search" hidden>${icon("close", "icon--sm")}</button>
            </form>
            <div class="app-header__actions">
                <ul class="app-header__roles" aria-label="Your roles">${roles}</ul>
                <button type="button" class="icon-btn icon-btn--on-dark" data-notifications aria-label="Notifications">
                    ${icon("bell")}
                </button>
                <div class="app-header__user">
                    <span class="avatar"><span aria-hidden="true">${initials(CURRENT_USER.name)}</span><span class="sr-only">${CURRENT_USER.name}</span></span>
                    <span class="app-header__user-name" aria-hidden="true">${CURRENT_USER.name}</span>
                </div>
            </div>
        </header>`;
}

function sideNavHtml(path) {
    return `
        <nav class="side-nav" id="side-nav" aria-label="Main">
            <div class="side-nav__head">
                <span class="side-nav__title">Menu</span>
                <button type="button" class="icon-btn" data-drawer-close aria-label="Close menu">${icon("close")}</button>
            </div>
            <a class="side-nav__cta" href="${NEW_NCR.href}"${current(NEW_NCR, path)}>${icon(NEW_NCR.icon)}${NEW_NCR.label}${hasNewDraft() ? '<span class="chip chip--amber side-nav__draft">Draft</span>' : ""}</a>
            ${NAV_ITEMS.map(item => sideLink(item, path)).join("")}
            <p class="side-nav__label">Support</p>
            ${sideLink(HELP, path)}
        </nav>
        <div class="scrim" data-drawer-scrim hidden></div>`;
}

function tabBarHtml(path) {
    return `
        <nav class="tab-bar" aria-label="Quick links">
            ${[NAV_ITEMS[0], NEW_NCR, NAV_ITEMS[1], HELP].map(item => tabLink(item, path)).join("")}
        </nav>`;
}

// Mobile drawer: opens from the hamburger, traps focus while open, closes on
// Esc, the close button, a scrim click or growing to desktop width, and
// returns focus to the hamburger (a no-op once it is hidden on desktop).
function initDrawer(shell) {
    const menuButton = shell.querySelector(".app-header__menu");
    const drawer = shell.querySelector("#side-nav");
    const scrim = shell.querySelector("[data-drawer-scrim]");
    let release = null;

    function close() {
        if (!release) return;
        release();
        release = null;
        drawer.classList.remove("is-open");
        scrim.hidden = true;
        document.body.classList.remove("has-drawer");
        menuButton.setAttribute("aria-expanded", "false");
    }

    function open() {
        if (release || DESKTOP.matches) return;
        drawer.classList.add("is-open");
        scrim.hidden = false;
        document.body.classList.add("has-drawer");
        menuButton.setAttribute("aria-expanded", "true");
        release = trapFocus(drawer, { onEscape: close, returnFocusTo: menuButton });
    }

    menuButton.addEventListener("click", () => (release ? close() : open()));
    scrim.addEventListener("click", () => close());
    drawer.querySelector("[data-drawer-close]").addEventListener("click", () => close());
    DESKTOP.addEventListener("change", event => {
        if (event.matches) close();
    });
}

// Header search lands on the dashboard (the NCR log), which reads ?search= on load
function initHeaderSearch(shell) {
    initSearch(shell);
    shell.querySelector(".app-header__search").addEventListener("search", event => {
        const query = event.detail.query;
        if (query) {
            window.location.href = `/pages/dashboard.html?search=${encodeURIComponent(query)}`;
        }
    });
}

export function renderNavigation() {
    const path = window.location.pathname;

    const rail = document.querySelector("#rail");
    const shell = document.createElement("div");
    shell.className = rail ? "app-shell app-shell--rail" : "app-shell";

    shell.innerHTML = `
        ${headerHtml()}
        ${sideNavHtml(path)}
        <div class="app-shell__main"></div>
        ${rail ? '<div class="app-shell__rail"></div>' : ""}
        ${tabBarHtml(path)}
    `;

    const main = document.querySelector("#main");
    if (main) shell.querySelector(".app-shell__main").appendChild(main);
    if (rail) shell.querySelector(".app-shell__rail").appendChild(rail);

    document.body.prepend(shell);

    // The skip link must be the very first thing in <body>, before the frame
    const skipLink = document.createElement("a");
    skipLink.href = "#main";
    skipLink.className = "skip-link";
    skipLink.textContent = "Skip to main content";
    document.body.prepend(skipLink);

    initDrawer(shell);
    initHeaderSearch(shell);
}
