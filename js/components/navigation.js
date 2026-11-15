// Builds the app shell (css/templates/app-shell.css) around the page's
// <main id="main"> and, if the page has one, its <aside id="rail">.
import { initSearch } from "./search.js";
import { trapFocus } from "./focus-trap.js";
import { readDraft, DRAFTS_CHANGED } from "./draft-autosave.js";
import { iconHtml as icon } from "../utils/icons.js";
import { NCR_CREATE_PATH } from "../utils/paths.js";
import { getCurrentUser, logout, LOGIN_PATH } from "../services/auth-service.js";
import { initNotificationBell } from "./notification-bell.js";

const DESKTOP = window.matchMedia("(min-width: 1024px)");

const NEW_NCR = { href: NCR_CREATE_PATH, label: "New NCR", icon: "plus" };
// The dashboard is the NCR log, there is no separate list page
const NAV_ITEMS = [
    { href: "/pages/dashboard.html", label: "Dashboard (NCR log)", tabLabel: "Dashboard", icon: "dashboard" },
    { href: "/pages/suppliers.html", label: "Suppliers and products", tabLabel: "Catalog", icon: "list" }
];
const HELP = { href: "/pages/help.html", label: "Help", icon: "help" };

const initials = name => name.split(/\s+/).map(word => word[0]).join("").slice(0, 2);

// Names come from the database, so they are escaped before going into markup
const escapeHtml = text => String(text).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

// aria-current="page" marks the current page; the styles read it
function current(item, path) {
    return item.href === path ? ' aria-current="page"' : "";
}

// An old half-written NCR can still wait in localStorage until it is moved to
// the server; the New NCR links say so. Server drafts arrive later through
// DRAFTS_CHANGED (see setDraftIndicator).
const hasNewDraft = () => Boolean(readDraft(null));

const DRAFT_DOT = '<span class="tab-bar__badge tab-bar__badge--dot" aria-hidden="true"></span>';
const DRAFT_CHIP = '<span class="chip chip--amber side-nav__draft">Draft</span>';

// Show or hide the "draft saved" cue on both New NCR links (drawer and tab bar)
function setDraftIndicator(shell, hasDraft) {
    const cta = shell.querySelector(".side-nav__cta");
    const tab = shell.querySelector(`.tab-bar__tab[href="${NEW_NCR.href}"]`);

    cta?.querySelector(".side-nav__draft")?.remove();
    if (hasDraft) cta?.insertAdjacentHTML("beforeend", DRAFT_CHIP);

    if (!tab) return;
    tab.querySelector(".tab-bar__badge")?.remove();
    if (hasDraft) {
        tab.setAttribute("aria-label", `${NEW_NCR.label}, draft saved`);
        tab.insertAdjacentHTML("beforeend", DRAFT_DOT);
    } else {
        tab.removeAttribute("aria-label");
    }
}

function sideLink(item, path) {
    return `<a class="side-nav__link" href="${item.href}"${current(item, path)}>${icon(item.icon)}${item.label}</a>`;
}

function tabLink(item, path) {
    const draft = item === NEW_NCR && hasNewDraft();
    const label = draft ? ` aria-label="${item.label}, draft saved"` : "";
    return `<a class="tab-bar__tab"${item === NEW_NCR ? ' data-roles="any"' : ""} href="${item.href}"${label}${current(item, path)}>${icon(item.icon, "icon--lg")}<span class="tab-bar__label">${item.tabLabel ?? item.label}</span>${draft ? DRAFT_DOT : ""}</a>`;
}

function headerHtml() {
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
                <ul class="app-header__roles" aria-label="Your roles" data-roles hidden></ul>
                <div class="notification-root" data-notification-root data-roles="any">
                    <button type="button" class="icon-btn icon-btn--on-dark" data-notifications aria-label="Notifications" aria-expanded="false" aria-controls="notification-panel">
                        ${icon("bell")}
                    </button>
                    <section class="notification-panel" id="notification-panel" data-notification-panel aria-label="Notifications" role="dialog" aria-modal="false" tabindex="-1" hidden>
                        <header class="notification-panel__header">
                            <h2 class="notification-panel__title">Notifications</h2>
                            <button type="button" class="icon-btn" data-notification-close aria-label="Close notifications">${icon("close")}</button>
                        </header>
                        <div data-notification-content>
                            <p class="notification-panel__message" role="status">Loading notifications…</p>
                        </div>
                    </section>
                </div>
                <div class="app-header__user" data-account></div>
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
            <a class="side-nav__cta" data-roles="any" href="${NEW_NCR.href}"${current(NEW_NCR, path)}>${icon(NEW_NCR.icon)}${NEW_NCR.label}${hasNewDraft() ? DRAFT_CHIP : ""}</a>
            ${NAV_ITEMS.map(item => sideLink(item, path)).join("")}
            <p class="side-nav__label">Support</p>
            ${sideLink(HELP, path)}
            <p class="side-nav__label">Account</p>
            <div data-account-nav></div>
        </nav>
        <div class="scrim" data-drawer-scrim hidden></div>`;
}

function tabBarHtml(path) {
    return `
        <nav class="tab-bar" aria-label="Quick links">
            ${[NAV_ITEMS[0], NEW_NCR, NAV_ITEMS[1], HELP].map(item => tabLink(item, path)).join("")}
        </nav>`;
}

/* Fills the top bar once GET /api/auth/me answers. Signed in: roles, name and a
   Sign out button. Not signed in: a Sign in link. The same two actions are in the
   drawer, because the top-bar name is hidden on phones. */
function renderAccount(shell, user) {
    const roles = shell.querySelector(".app-header__roles");
    const account = shell.querySelector("[data-account]");
    const accountNav = shell.querySelector("[data-account-nav]");

    if (!user) {
        roles.hidden = true;
        account.innerHTML = `<a class="btn btn--secondary" href="${LOGIN_PATH}">Sign in</a>`;
        accountNav.innerHTML = `<a class="side-nav__link" href="${LOGIN_PATH}">${icon("user")}Sign in</a>`;
        return;
    }

    const name = escapeHtml(`${user.usrFirstName} ${user.usrLastName}`);
    // A user in no group can only look; say so instead of showing nothing
    const groups = user.groups.length ? user.groups : ["Read-only"];
    roles.innerHTML = groups.map(role => `<li><span class="chip chip--on-dark">${escapeHtml(role)}</span></li>`).join("");
    roles.hidden = false;

    account.innerHTML = `
        <span class="avatar"><span aria-hidden="true">${escapeHtml(initials(`${user.usrFirstName} ${user.usrLastName}`))}</span><span class="sr-only">Signed in as ${name}</span></span>
        <span class="app-header__user-name" aria-hidden="true">${name}</span>
        <button type="button" class="btn btn--secondary" data-sign-out>Sign out</button>`;
    accountNav.innerHTML = `
        <p class="side-nav__user">Signed in as ${name}</p>
        <button type="button" class="side-nav__link" data-sign-out>${icon("user")}Sign out</button>`;

    shell.querySelectorAll("[data-sign-out]").forEach(button => button.addEventListener("click", async () => {
        button.disabled = true;
        await logout();
        // Reload: the page guard (js/app.js) sends a signed-out visitor to the login page
        window.location.reload();
    }));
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
    // The server draft count wins; a local draft that could not be moved still counts
    document.addEventListener(DRAFTS_CHANGED, event => {
        setDraftIndicator(shell, event.detail.count > 0 || hasNewDraft());
    });
    getCurrentUser().then(user => {
        renderAccount(shell, user);
        initNotificationBell(shell, user);
    });
}
