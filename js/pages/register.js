import { register, getCurrentUser, safeNext } from "../services/auth-service.js";
import { validateRegister } from "../utils/validation.js";
import { showErrors, clearErrors, setBusy } from "../components/auth-form.js";

const form = document.getElementById("register-form");
const button = document.getElementById("register-btn");
const params = new URLSearchParams(window.location.search);
const next = safeNext(params.get("next"));

if (await getCurrentUser()) window.location.replace(next);

const loginLink = document.getElementById("login-link");
if (params.has("next")) loginLink.href = `${loginLink.getAttribute("href")}?next=${encodeURIComponent(next)}`;

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = {
        usrFirstName: form.usrFirstName.value.trim(),
        usrLastName: form.usrLastName.value.trim(),
        usrEmail: form.usrEmail.value.trim(),
        password: form.password.value,
        confirmPassword: form.confirmPassword.value,
    };

    const errors = validateRegister(data);
    if (Object.keys(errors).length) return showErrors(form, errors);
    clearErrors(form);

    setBusy(button, true);
    const res = await register(data);
    if (res.ok) {
        window.location.href = next;
        return;
    }
    // Typed passwords are not kept after a failed try
    form.password.value = "";
    form.confirmPassword.value = "";
    showErrors(form, res.errors ?? { _form: "Something went wrong. Try again." });
    setBusy(button, false);
});
