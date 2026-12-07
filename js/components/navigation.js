// Builds the app shell (css/templates/app-shell.css) around the page's
// <main id="main"> and, if the page has one, its <aside id="rail">:
// the top bar, the side nav (a drawer on phones) and the phone tab bar.
import { trapFocus } from "./focus-trap.js";
import { initMenu } from "./menu.js";
import { readDraft, DRAFTS_CHANGED } from "./draft-autosave.js";
import { iconHtml as icon } from "../utils/icons.js";
import { PAGES, NEW_NCR_URL } from "../utils/paths.js";
import { getCurrentUser, logout } from "../services/auth-service.js";
import { ADMINISTRATOR } from "../services/access.js";
import { initNotificationBell } from "./notification-bell.js";

const DESKTOP = window.matchMedia("(min-width: 1024px)");

// roles: the data-roles value (js/services/access.js); a link with roles is hidden from everyone else.
// Only these groups may create an NCR (the server's SECTION_ROLES.quality).
const NEW_NCR = { href: NEW_NCR_URL, label: "New NCR", icon: "plus", roles: "Quality,Administrator" };
const DASHBOARD = { href: PAGES.dashboard, label: "NCR log", tabLabel: "Log", icon: "dashboard" };
const CATALOG = { href: PAGES.suppliers, label: "Suppliers and products", tabLabel: "Catalog", icon: "list" };
const USERS = { href: PAGES.users, label: "Users", icon: "user", roles: ADMINISTRATOR };
const HELP = { href: PAGES.help, label: "Help", icon: "help" };

const initials = (user) => `${user.usrFirstName[0] ?? ""}${user.usrLastName[0] ?? ""}`.toUpperCase();

// Names come from the database, so they are escaped before going into markup
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const current = (item, path) => (item.href === path ? ' aria-current="page"' : "");
const roles = (item) => (item.roles ? ` data-roles="${item.roles}"` : "");

// An old half-written NCR can still wait in localStorage until it is moved to the
// server. Server drafts arrive later through DRAFTS_CHANGED (see setDraftIndicator).
const hasLocalDraft = () => Boolean(readDraft(null));

const DRAFT_DOT = '<span class="tab-bar__badge tab-bar__badge--dot" aria-hidden="true"></span>';
const DRAFT_CHIP = '<span class="chip chip--amber side-nav__draft">Draft</span>';

// Show or hide the "draft saved" cue on both New NCR links (side nav and tab bar)
function setDraftIndicator(shell, hasDraft) {
    const cta = shell.querySelector(".side-nav__cta");
    cta.querySelector(".side-nav__draft")?.remove();
    if (hasDraft) cta.insertAdjacentHTML("beforeend", DRAFT_CHIP);

    const tab = shell.querySelector(`.tab-bar__tab[href="${NEW_NCR.href}"]`);
    tab.querySelector(".tab-bar__badge")?.remove();
    if (hasDraft) {
        tab.setAttribute("aria-label", `${NEW_NCR.label}, draft saved`);
        tab.insertAdjacentHTML("beforeend", DRAFT_DOT);
    } else {
        tab.removeAttribute("aria-label");
    }
}

const sideLink = (item, path) =>
    `<a class="side-nav__link"${roles(item)} href="${item.href}"${current(item, path)}>${icon(item.icon)}${item.label}</a>`;

const tabLink = (item, path) =>
    `<a class="tab-bar__tab"${roles(item)} href="${item.href}"${current(item, path)}>${icon(item.icon, "icon--lg")}<span class="tab-bar__label">${item.tabLabel ?? item.label}</span></a>`;

const headerHtml = () => `
    <header class="app-header">
        <button type="button" class="icon-btn icon-btn--on-dark app-header__menu" aria-label="Menu" aria-expanded="false" aria-controls="side-nav">
            ${icon("menu")}
        </button>
        <a class="app-header__brand" href="${PAGES.dashboard}">
            <span class="app-header__brand-mark">
                <img src="/assets/images/crossfire-wordmark.png" alt="Crossfire" width="600" height="143">
            </span>
            <span class="app-header__brand-name">Fire-NCR</span>
        </a>
        <div class="app-header__actions">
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
            <div class="app-header__account" data-account></div>
        </div>
    </header>`;

const sideNavHtml = (path) => `
    <nav class="side-nav" id="side-nav" aria-label="Main">
        <div class="side-nav__head">
            <span class="side-nav__title">Menu</span>
            <button type="button" class="icon-btn" data-drawer-close aria-label="Close menu">${icon("close")}</button>
        </div>
        <a class="side-nav__cta"${roles(NEW_NCR)} href="${NEW_NCR.href}"${current(NEW_NCR, path)}>${icon(NEW_NCR.icon)}${NEW_NCR.label}${hasLocalDraft() ? DRAFT_CHIP : ""}</a>
        ${sideLink(DASHBOARD, path)}
        ${sideLink(CATALOG, path)}
        ${sideLink(USERS, path)}
        <p class="side-nav__label">Support</p>
        ${sideLink(HELP, path)}
    </nav>
    <div class="scrim" data-drawer-scrim hidden></div>`;

const tabBarHtml = (path) => `
    <nav class="tab-bar" aria-label="Quick links">
        ${[DASHBOARD, NEW_NCR, CATALOG, HELP].map((item) => tabLink(item, path)).join("")}
    </nav>`;

// The profile button and its menu: name, email and groups at the top, then Help and Sign out
function profileMenuHtml(user) {
    const name = escapeHtml(`${user.usrFirstName} ${user.usrLastName}`);
    // A user in no group can only look; say so instead of showing nothing
    const groups = user.groups.length ? user.groups : ["Read-only"];

    return `
        <div class="menu" data-menu>
            <button type="button" class="profile-btn" data-menu-trigger aria-haspopup="menu" aria-expanded="false" aria-controls="profile-menu">
                <span class="avatar" aria-hidden="true">${escapeHtml(initials(user))}</span>
                <span class="profile-btn__name">${name}</span>
                <span class="sr-only">, account menu</span>
                ${icon("chevron", "icon--sm profile-btn__chevron")}
            </button>
            <div class="menu__list" id="profile-menu" hidden>
                <div class="menu__header">
                    <span class="menu__header-name">${name}</span>
                    <span class="menu__header-detail">${escapeHtml(user.usrEmail ?? "")}</span>
                    <ul class="profile-groups" aria-label="Your groups">
                        ${groups.map((group) => `<li><span class="chip chip--blue">${escapeHtml(group)}</span></li>`).join("")}
                    </ul>
                </div>
                <div class="menu__items" role="menu" aria-label="Account">
                    <a class="menu__item" role="menuitem" href="${HELP.href}">${icon("help")}Help</a>
                    <button type="button" class="menu__item" role="menuitem" data-sign-out>${icon("logout")}Sign out</button>
                </div>
            </div>
        </div>`;
}

// Fills the account corner once GET /api/auth/me answers: the profile menu, or a Sign in link
function renderAccount(shell, user) {
    const account = shell.querySelector("[data-account]");

    if (!user) {
        account.innerHTML = `<a class="btn btn--secondary btn--sm" href="${PAGES.login}">Sign in</a>`;
        return;
    }

    account.innerHTML = profileMenuHtml(user);
    initMenu(account.querySelector("[data-menu]"));

    account.querySelector("[data-sign-out]").addEventListener("click", async (event) => {
        event.currentTarget.disabled = true;
        await logout();
        // Reload: the page guard (js/app.js) sends a signed-out visitor to the login page
        window.location.reload();
    });
}

// Phone drawer: opens from the hamburger, traps focus while open, closes on Esc,
// the close button, a scrim click or growing to desktop width.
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
    scrim.addEventListener("click", close);
    drawer.querySelector("[data-drawer-close]").addEventListener("click", close);
    DESKTOP.addEventListener("change", (event) => {
        if (event.matches) close();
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
        ${tabBarHtml(path)}`;

    const main = document.querySelector("#main");
    if (main) shell.querySelector(".app-shell__main").append(main);
    if (rail) shell.querySelector(".app-shell__rail").append(rail);
    document.body.prepend(shell);

    // The skip link must be the very first thing in <body>, before the frame
    const skipLink = document.createElement("a");
    skipLink.href = "#main";
    skipLink.className = "skip-link";
    skipLink.textContent = "Skip to main content";
    document.body.prepend(skipLink);

    initDrawer(shell);
    // The server draft count wins; a local draft that could not be moved still counts
    document.addEventListener(DRAFTS_CHANGED, (event) => {
        setDraftIndicator(shell, event.detail.count > 0 || hasLocalDraft());
    });
    getCurrentUser().then((user) => {
        renderAccount(shell, user);
        initNotificationBell(shell, user);
    });
}
