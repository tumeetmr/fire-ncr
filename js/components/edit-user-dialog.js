/* Edit a user on the Users page: their groups, a new temporary password, and
   turning the account off (with a confirm step) or back on. A modal built with
   buildModal (js/components/modal.js); the password and account parts are form
   boxes (css/molecules/form-box.css).

   openEditUser({
       user,                                  // from GET /api/users
       me,                                    // the signed-in Administrator
       opener: editButton,
       onChange: (updatedUser, message) => {} // after every save; message is for a toast, or null
   });

   An Administrator cannot remove their own Administrator group, reset their own
   password or turn themselves off: those controls are locked and say why. The
   server refuses them too (server/routes/users.js). */
import { buildModal, openModal, closeModal } from "./modal.js";
import { buildGroupChoices, checkedGroups } from "./group-choices.js";
import { initChoiceGroups } from "./choice-group.js";
import { showErrors, clearErrors, setBusy } from "./auth-form.js";
import { showInlineAlert } from "./notifications.js";
import { fullName } from "./user-row.js";
import { el, button, errorText } from "../utils/dom.js";
import { ADMINISTRATOR } from "../services/access.js";
import { updateUser, resetPassword, generateTemporaryPassword } from "../services/user-service.js";

const TITLE_ID = "edit-user-title";
const KEEP_OWN_ADMIN = "You cannot remove your own Administrator group. Ask another Administrator.";
const KEEP_OWN_PASSWORD = "You cannot reset your own password here. Ask another Administrator.";
const KEEP_OWN_ACCOUNT = "You cannot turn off your own account. Ask another Administrator.";

// A titled box with a line of explanation, room for the buttons, and room for the result
function buildBox(legend, idPrefix, explanation) {
    const box = el("fieldset", "form-box");
    box.append(el("legend", "form-box__legend", legend));
    const hint = el("p", "hint", explanation);
    hint.id = `${idPrefix}-hint`;
    const actions = el("div", "cell-actions");
    const result = el("div");
    box.append(hint, actions, result);
    return { box, hint, actions, result };
}

// A button that cannot be used here, linked to the sentence that says why
function lock(control, hint, reason) {
    control.disabled = true;
    hint.textContent = reason;
    control.setAttribute("aria-describedby", hint.id);
}

function buildPasswordBox(user, isSelf, onChange) {
    const { box, hint, actions, result } = buildBox("Password", "edit-user-password",
        `Gives ${user.usrFirstName} a new temporary password and signs them out everywhere. They choose their own at the next sign-in.`);

    const reset = button("Reset password", "btn btn--secondary", async () => {
        result.replaceChildren();
        const password = generateTemporaryPassword();
        setBusy(reset, true);
        const res = await resetPassword(user.Id, password);
        setBusy(reset, false);
        if (!res.ok) {
            showInlineAlert(result, `The password was not reset. ${errorText(res)}`, "error");
            return;
        }
        // Shown once: only the hash is kept, so the Administrator passes it on now
        showInlineAlert(result, `Give ${user.usrFirstName} this temporary password: ${password}`, "success");
        onChange(res.data, null);
    });
    if (isSelf) lock(reset, hint, KEEP_OWN_PASSWORD);
    actions.append(reset);
    return box;
}

function buildAccountBox(user, isSelf, onChange) {
    const name = fullName(user);
    const isOn = user.usrActive === 1;
    const { box, hint, actions, result } = buildBox("Account", "edit-user-account", isOn
        ? `Turning the account off signs ${user.usrFirstName} out everywhere. They cannot sign in until it is turned back on.`
        : `${user.usrFirstName} cannot sign in while the account is off.`);

    async function save(usrActive, buttons, message) {
        result.replaceChildren();
        buttons.forEach((b) => setBusy(b, true));
        const res = await updateUser(user.Id, { usrActive });
        if (res.ok) {
            closeModal();
            onChange(res.data, message);
            return;
        }
        buttons.forEach((b) => setBusy(b, false));
        showInlineAlert(result, errorText(res), "error");
    }

    if (!isOn) {
        const turnOn = button("Turn account back on", "btn btn--secondary", () =>
            save(1, [turnOn], `${name} can sign in again.`));
        actions.append(turnOn);
        return box;
    }

    const turnOff = button("Turn off account", "btn btn--danger", askToTurnOff);
    if (isSelf) lock(turnOff, hint, KEEP_OWN_ACCOUNT);
    actions.append(turnOff);

    // The confirm step: the question and two buttons take the place of Turn off account
    function askToTurnOff() {
        const question = el("p", "", `Turn off ${name}'s account?`);
        question.setAttribute("role", "alert");
        const cancel = button("Keep it on", "btn btn--secondary btn--sm", () => {
            actions.replaceChildren(turnOff);
            turnOff.focus();
        });
        const confirm = button("Turn off", "btn btn--danger btn--sm", () =>
            save(0, [cancel, confirm], `${name} is turned off and signed out everywhere.`));
        actions.replaceChildren(question, cancel, confirm);
        cancel.focus();
    }
    return box;
}

export function openEditUser({ user, me, opener, onChange }) {
    const name = fullName(user);
    const isSelf = user.Id === me.Id;
    const { dialog, panel, body } = buildModal(`Edit ${name}`, TITLE_ID);

    // The form wraps the body and the foot, so Save stays in view while the body scrolls
    const form = el("form", "catalog-form");
    form.noValidate = true;
    const groups = buildGroupChoices({
        idPrefix: "edit-user",
        checked: user.groups,
        locked: isSelf ? { group: ADMINISTRATOR, reason: KEEP_OWN_ADMIN } : null
    });
    body.append(
        el("p", "hint", user.usrEmail),
        groups,
        buildPasswordBox(user, isSelf, onChange),
        buildAccountBox(user, isSelf, onChange)
    );

    const cancel = button("Cancel", "btn btn--secondary");
    cancel.setAttribute("data-modal-close", "");
    const save = el("button", "btn btn--primary", "Save groups");
    save.type = "submit";
    const footer = el("footer", "modal__foot");
    footer.append(cancel, save);
    form.append(body, footer);
    panel.append(form);

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        clearErrors(form);
        setBusy(save, true);
        const res = await updateUser(user.Id, { groups: checkedGroups(form) });
        if (res.ok) {
            closeModal();
            onChange(res.data, `${name}'s groups are saved.`);
            return;
        }
        setBusy(save, false);
        showErrors(form, res.errors ?? { _form: "Something went wrong. Try again." });
    });

    document.body.append(dialog);
    initChoiceGroups(dialog);
    openModal(dialog, { opener });
}
