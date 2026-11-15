import { renderNavigation } from "./components/navigation.js";
import { initDraftPrompt } from "./components/draft-prompt.js";
import { getCurrentUser } from "./services/auth-service.js";
import { isPublicPage, rolesForPage, hasRole, redirectToLogin, watchRoleVisibility, HOME_PATH } from "./services/access.js";

// Page guard. Rules live in js/services/access.js. Protected pages start hidden
// (<html class="auth-pending">) so a signed-out visitor never sees them flash by.
const path = window.location.pathname;

const user = await getCurrentUser();

if (!isPublicPage(path) && !user) {
    redirectToLogin();
} else if (!isPublicPage(path) && !hasRole(user, rolesForPage(path))) {
    window.location.replace(HOME_PATH);
} else {
    renderNavigation();
    initDraftPrompt(user);
    watchRoleVisibility(user);
    document.documentElement.classList.remove("auth-pending");
}
