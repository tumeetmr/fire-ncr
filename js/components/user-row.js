/* One row of the Users table, built from a user from GET /api/users. Same cell
   types as the NCR log (css/molecules/table-cells.css). textContent only:
   names come from users.

   buildUserRow(user, onEdit)        onEdit(user, editButton) runs when Edit is pressed
   matchesUser(user, { search, status, group })
   userStatus(user) -> "Active" | "Must set password" | "Turned off" */
import { el, button } from "../utils/dom.js";

export const USER_STATUSES = {
    active: "Active",
    mustSetPassword: "Must set password",
    off: "Turned off"
};

const STATUS_CHIPS = {
    [USER_STATUSES.active]: "chip--green",
    [USER_STATUSES.mustSetPassword]: "chip--amber",
    [USER_STATUSES.off]: "chip--grey"
};

// The group filter's value for people in no group (read-only)
export const NO_GROUP = "none";

export const fullName = (user) => `${user.usrFirstName} ${user.usrLastName}`;

export function userStatus(user) {
    if (user.usrActive !== 1) return USER_STATUSES.off;
    return user.usrMustChangePassword === 1 ? USER_STATUSES.mustSetPassword : USER_STATUSES.active;
}

function cell(label, content) {
    const td = document.createElement("td");
    td.dataset.label = label;
    td.append(content);
    return td;
}

function groupChips(groups) {
    const chips = el("div", "cell-chips");
    if (!groups.length) chips.append(el("span", "chip chip--grey", "Read-only"));
    for (const group of groups) chips.append(el("span", "chip chip--blue", group));
    return chips;
}

export function buildUserRow(user, onEdit) {
    const row = document.createElement("tr");
    const name = fullName(user);
    const status = userStatus(user);

    const main = el("div", "cell-main");
    main.append(el("strong", "cell-main__title", name));

    const statusChip = el("div", "cell-chips");
    statusChip.append(el("span", `chip ${STATUS_CHIPS[status]}`, status));

    const edit = button("Edit", "btn btn--secondary btn--sm", () => onEdit(user, edit));
    edit.append(el("span", "sr-only", ` ${name}`));
    const actions = el("div", "cell-actions");
    actions.append(edit);

    row.append(
        cell("Name", main),
        cell("Email", el("div", "cell-text", user.usrEmail)),
        cell("Groups", groupChips(user.groups)),
        cell("Status", statusChip),
        cell("Actions", actions)
    );
    return row;
}

export function matchesUser(user, { search, status, group }) {
    if (status && userStatus(user) !== status) return false;
    if (group === NO_GROUP && user.groups.length) return false;
    if (group && group !== NO_GROUP && !user.groups.includes(group)) return false;
    if (search) {
        const haystack = [fullName(user), user.usrEmail, ...user.groups].join(" ").toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
    }
    return true;
}
