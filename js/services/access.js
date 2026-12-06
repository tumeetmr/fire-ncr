// Who may see what. This is the ONE place to change page access in the browser.
// (The server enforces the same idea in server/lib/access.js; this file is for a good experience,
// the server is the real lock. Keep the two in step.)
//
// 1. A new page is PROTECTED by default: signed-out visitors go to the login page.
//    Make a page open to everyone by adding it to PUBLIC_PAGES.
// 2. Limit a page to some roles by adding it to PAGE_ROLES.
// 3. Limit a button, link or section in the markup with data-roles. It is hidden for everyone else:
//        <a href="..." data-roles="any">New NCR</a>                       any group member
//        <button data-roles="Quality,Engineering">Approve</button>        one of these groups
//    Content added later by a script is handled too. In script code use hasRole(user, roles).
//
// A "roles" value is ANY_GROUP or a list of names from GROUPS.
//
// 4. Someone signed in with a temporary password (usrMustChangePassword = 1) is sent to
//    SET_PASSWORD_PATH from every page until they choose their own (js/app.js).
import { PAGES } from "../utils/paths.js";

export const LOGIN_PATH = PAGES.login;
export const REGISTER_PATH = PAGES.register;
export const HOME_PATH = PAGES.dashboard;
export const SET_PASSWORD_PATH = PAGES.setPassword;

export const ANY_GROUP = "any-group";
export const ADMINISTRATOR = "Administrator";
export const GROUPS = ["Quality", "Engineering", "Operations", "Procurement", ADMINISTRATOR];

// Open to signed-out visitors
export const PUBLIC_PAGES = [PAGES.login, PAGES.register, PAGES.help, "/", PAGES.home];

// Pages that need a role as well as a login. A signed-in person without it goes to HOME_PATH.
export const PAGE_ROLES = {
    [PAGES.ncrEdit]: ANY_GROUP,
    [PAGES.users]: [ADMINISTRATOR]
};

export const isPublicPage = (path) => PUBLIC_PAGES.includes(path);
export const rolesForPage = (path) => PAGE_ROLES[path];
export const mustSetPassword = (user) => user?.usrMustChangePassword === 1;

// roles: ANY_GROUP, a list of group names, or undefined (no requirement)
export function hasRole(user, roles) {
    if (!roles) return true;
    const groups = user?.groups ?? [];
    return roles === ANY_GROUP ? groups.length > 0 : roles.some((role) => groups.includes(role));
}

// "any" or "Quality, Engineering" (the data-roles value) -> ANY_GROUP or ["Quality", "Engineering"]
const parseRoles = (value) => (value.trim().toLowerCase() === "any" ? ANY_GROUP : value.split(",").map((role) => role.trim()).filter(Boolean));

// Shows or hides every [data-roles] element at or inside root
export function applyRoleVisibility(root, user) {
    const elements = root.matches?.("[data-roles]") ? [root] : [];
    elements.push(...(root.querySelectorAll?.("[data-roles]") ?? []));
    for (const element of elements) element.hidden = !hasRole(user, parseRoles(element.dataset.roles));
}

// Applies the rules now and to anything added to the page later
export function watchRoleVisibility(user) {
    applyRoleVisibility(document, user);
    new MutationObserver((changes) => {
        for (const change of changes) {
            for (const node of change.addedNodes) if (node.nodeType === Node.ELEMENT_NODE) applyRoleVisibility(node, user);
        }
    }).observe(document.body, { childList: true, subtree: true });
}

export function redirectToLogin() {
    const here = window.location.pathname + window.location.search;
    window.location.replace(`${LOGIN_PATH}?next=${encodeURIComponent(here)}`);
}
