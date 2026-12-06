// Set your password (P3-6). Someone signed in with a temporary password from an Administrator is
// sent here from every page (js/app.js) and cannot use the API until they save their own.
import { getCurrentUser, setPassword } from "../services/auth-service.js";
import { redirectToLogin, HOME_PATH } from "../services/access.js";
import { validateSetPassword } from "../utils/validation.js";
import { showErrors, clearErrors, setBusy } from "../components/auth-form.js";
import { showToastNextPage } from "../components/notifications.js";

const form = document.getElementById("set-password-form");
const button = document.getElementById("set-password-btn");

const user = await getCurrentUser();
if (!user) {
    redirectToLogin();
} else {
    form.username.value = user.usrEmail;
    document.documentElement.classList.remove("auth-pending");
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = { password: form.password.value, confirmPassword: form.confirmPassword.value };

    const errors = validateSetPassword(data);
    if (Object.keys(errors).length) return showErrors(form, errors);
    clearErrors(form);

    setBusy(button, true);
    const res = await setPassword(data);
    if (res.ok) {
        showToastNextPage("Password saved. Use it the next time you sign in.");
        window.location.replace(HOME_PATH);
        return; // stays disabled while the dashboard loads
    }
    // Typed passwords are not kept after a failed try
    form.password.value = "";
    form.confirmPassword.value = "";
    showErrors(form, res.errors ?? { _form: "Something went wrong. Try again." });
    setBusy(button, false);
});
