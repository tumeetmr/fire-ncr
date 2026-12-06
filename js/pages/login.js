import { login, getCurrentUser, safeNext } from "../services/auth-service.js";
import { validateLogin } from "../utils/validation.js";
import { showErrors, clearErrors, setBusy } from "../components/auth-form.js";
import { mustSetPassword, SET_PASSWORD_PATH } from "../services/access.js";

const form = document.getElementById("login-form");
const button = document.getElementById("login-btn");
const next = safeNext(new URLSearchParams(window.location.search).get("next"));

// Already signed in: nothing to do here
if (await getCurrentUser()) window.location.replace(next);

// Carry ?next= over to the register page, so people end up where they were going
const registerLink = document.getElementById("register-link");
if (new URLSearchParams(window.location.search).has("next")) {
    registerLink.href = `${registerLink.getAttribute("href")}?next=${encodeURIComponent(next)}`;
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = { usrEmail: form.usrEmail.value.trim(), password: form.password.value };

    const errors = validateLogin(data);
    if (Object.keys(errors).length) return showErrors(form, errors);
    clearErrors(form);

    setBusy(button, true);
    const res = await login(data);
    if (res.ok) {
        // A temporary password from an Administrator: choose their own first (js/app.js sends them back otherwise)
        window.location.href = mustSetPassword(res.data.user) ? SET_PASSWORD_PATH : next;
        return; // stays disabled while the next page loads
    }
    form.password.value = "";
    showErrors(form, res.errors ?? { _form: "Something went wrong. Try again." });
    setBusy(button, false);
});
