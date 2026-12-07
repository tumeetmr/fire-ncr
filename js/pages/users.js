// The Users page (P3-6), Administrators only (js/services/access.js PAGE_ROLES). Same layout as
// the suppliers page: a filtered, sorted list, and an Add user form in a modal. Edit opens
// js/components/edit-user-dialog.js.
import { getCurrentUser } from "../services/auth-service.js";
import { GROUPS } from "../services/access.js";
import { listUsers, addUser, generateTemporaryPassword } from "../services/user-service.js";
import { initSearch } from "../components/search.js";
import { openModal, closeModal } from "../components/modal.js";
import { createTableControls } from "../components/table-controls.js";
import { buildUserRow, matchesUser, userStatus, fullName, USER_STATUSES, NO_GROUP } from "../components/user-row.js";
import { buildGroupChoices, checkedGroups } from "../components/group-choices.js";
import { initChoiceGroups } from "../components/choice-group.js";
import { openEditUser } from "../components/edit-user-dialog.js";
import { showErrors, clearErrors, setBusy } from "../components/auth-form.js";
import { showToast } from "../components/notifications.js";
import { validateNewUser } from "../utils/validation.js";
import { button } from "../utils/dom.js";

const searchInput = document.querySelector("#user-search-input");
const groupSelect = document.querySelector("#user-group-select");
const statusSelect = document.querySelector("#user-status-select");
const addButton = document.querySelector("#add-user");
const dialog = document.querySelector("#add-user-modal");
const form = document.querySelector("#add-user-form");
const saveButton = document.querySelector("#add-user-save");

initSearch();

let users = [];
let me = null;

const STATUS_ORDER = Object.values(USER_STATUSES);

const table = createTableControls({
    table: document.querySelector("#user-table"),
    pager: document.querySelector("#pager"),
    pageSize: 10,
    columns: 5,
    sort: { key: "name", dir: "asc" },
    sorters: {
        name: user => `${user.usrLastName} ${user.usrFirstName}`,
        email: user => user.usrEmail,
        status: user => STATUS_ORDER.indexOf(userStatus(user))
    },
    matches: matchesUser,
    renderRow: user => buildUserRow(user, openEdit),
    states: {
        loading: () => ["Loading users…"],
        empty: () => ["No users yet. ", button("Add user", "btn btn--secondary", openAddUser)],
        noMatches: () => ["Nobody matches your filters. ", button("Clear filters", "btn btn--secondary", clearFilters)],
        error: () => ["Could not load users. ", button("Retry", "btn btn--secondary", load)]
    }
});

// == Filters

groupSelect.append(...GROUPS.map(group => new Option(group, group)), new Option("No group (read-only)", NO_GROUP));
statusSelect.append(...STATUS_ORDER.map(status => new Option(status, status)));

searchInput.addEventListener("input", () => table.setFilters({ search: searchInput.value.trim() }));
document.querySelector("#user-search").addEventListener("search", event => table.setFilters({ search: event.detail.query }));
groupSelect.addEventListener("change", () => table.setFilters({ group: groupSelect.value }));
statusSelect.addEventListener("change", () => table.setFilters({ status: statusSelect.value }));

function clearFilters() {
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input")); // so the clear button hides
    groupSelect.value = "";
    statusSelect.value = "";
    table.setFilters({ search: "", group: "", status: "" });
}

// == A saved user replaces their row (or is added), then the table redraws

function showUser(saved, message) {
    users = [...users.filter(user => user.Id !== saved.Id), saved];
    table.setRows(users);
    if (message) showToast(message, "success");
}

// == Add user

form.querySelector("[data-group-choices]").replaceWith(buildGroupChoices({ idPrefix: "add-user" }));
initChoiceGroups(form);

document.querySelector("#generate-password").addEventListener("click", () => {
    form.password.value = generateTemporaryPassword();
    // Selected, so it can be copied straight away, and read out by a screen reader
    form.password.focus();
    form.password.select();
});

function openAddUser() {
    form.reset();
    clearErrors(form);
    setBusy(saveButton, false);
    openModal(dialog, { opener: addButton });
}
addButton.addEventListener("click", openAddUser);

form.addEventListener("submit", async event => {
    event.preventDefault();
    const data = {
        usrFirstName: form.usrFirstName.value.trim(),
        usrLastName: form.usrLastName.value.trim(),
        usrEmail: form.usrEmail.value.trim(),
        groups: checkedGroups(form),
        password: form.password.value
    };

    const errors = validateNewUser(data);
    if (Object.keys(errors).length) return showErrors(form, errors);
    clearErrors(form);

    setBusy(saveButton, true);
    const res = await addUser(data);
    setBusy(saveButton, false);
    if (!res.ok) return showErrors(form, res.errors ?? { _form: "Something went wrong. Try again." });

    closeModal();
    showUser(res.data, `${fullName(res.data)} added. Give them the temporary password.`);
});

// == Edit

function openEdit(user, opener) {
    openEditUser({ user, me, opener, onChange: showUser });
}

// == Load

async function load() {
    table.showState("loading");
    const [res, currentUser] = await Promise.all([listUsers(), getCurrentUser()]);
    if (!res.ok || !currentUser) {
        table.showState("error");
        return;
    }
    users = res.data;
    me = currentUser;
    addButton.disabled = false;
    table.setRows(users);
}

table.setFilters({ search: "", group: "", status: "" });
load();
