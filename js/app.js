import { renderNavigation } from "./components/navigation.js";
import { initDraftPrompt } from "./components/draft-prompt.js";
import { getCurrentUser, isDemoMode } from "./services/auth-service.js";
import { isPublicPage, rolesForPage, hasRole, mustSetPassword, redirectToLogin, watchRoleVisibility, HOME_PATH, SET_PASSWORD_PATH } from "./services/access.js";

// Page guard. Rules live in js/services/access.js. Protected pages start hidden
// (<html class="auth-pending">) so a signed-out visitor never sees them flash by.
const path = window.location.pathname;

const user = await getCurrentUser();

if (!isPublicPage(path) && !user) {
    redirectToLogin();
} else if (mustSetPassword(user) && path !== SET_PASSWORD_PATH) {
    // A temporary password from an Administrator: choosing their own comes before anything else
    window.location.replace(SET_PASSWORD_PATH);
} else if (!isPublicPage(path) && !hasRole(user, rolesForPage(path))) {
    window.location.replace(HOME_PATH);
} else {
    renderNavigation();
    initDraftPrompt(user);
    watchRoleVisibility(user);
    document.documentElement.classList.remove("auth-pending");

    // Demo mode only: switch user from the floating demo bar
    if (user && (await isDemoMode())) {
        const { addSwitchUser } = await import("./components/demo-tools.js");
        addSwitchUser(user);
    }
}
