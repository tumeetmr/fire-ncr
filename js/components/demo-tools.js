/* Demo tools for the presentation (issue #522): one-click sign-in, switch user, and Good / Bad quick fill
   on the NCR form, all in the floating demo bar (./demo-bar.js). The values are in js/utils/demo-data.js.

   Only imported in demo mode: each page checks isDemoMode() (js/services/auth-service.js) first and
   then loads this file with import(), so with demo mode off none of it reaches the browser. */
import { addDemoGroup } from "./demo-bar.js";
import { showToast } from "./notifications.js";
import { login, logout } from "../services/auth-service.js";
import { errorText } from "../utils/dom.js";
import { DEMO_USERS, DEMO_PASSWORD, DEMO_SECTIONS } from "../utils/demo-data.js";

const signIn = (user) => login({ usrEmail: user.email, password: DEMO_PASSWORD });

/* Sign-in page: one button per demo user. It calls the same login() as the form;
   onResult(res) is the page's own handling of the answer (go on, or show the error). */
export function addDemoSignIn(onResult) {
    addDemoGroup({
        title: "Sign in as",
        buttons: DEMO_USERS.map((user) => ({
            label: user.label,
            name: `Sign in as ${user.label}`,
            onClick: async () => onResult(await signIn(user))
        }))
    });
}

/* Every signed-in page: sign out and in again as another demo user, then reload this page
   (js/app.js sends them to the NCR log if the new user may not see it). */
export function addSwitchUser(currentUser) {
    addDemoGroup({
        title: "Switch user",
        order: 10,
        buttons: DEMO_USERS
            .filter((user) => user.email !== currentUser.usrEmail)
            .map((user) => ({
                label: user.label,
                name: `Switch user to ${user.label}`,
                onClick: async () => {
                    await logout();
                    const res = await signIn(user);
                    if (!res.ok) {
                        showToast(errorText(res, `Could not sign in as ${user.label}`), "error");
                        return;
                    }
                    window.location.reload();
                }
            }))
    });
}

// Which lookup list and which of its columns each picker's demo value names
const PICKER_LOOKUPS = {
    ncrSupplierId: ["suppliers", "supName"],
    ncrProductId: ["products", "prodSAPNumber"],
    ncrQualityUserId: ["users", "usrEmail"],
    engEngineerUserId: ["users", "usrEmail"],
    purManagerUserId: ["users", "usrEmail"],
    cloInspectorUserId: ["users", "usrEmail"]
};

/* The demo values with each picker's name swapped for its Id from GET /api/lookups.
   missing lists the names that are not in the database (not seeded), so the demo can say so. */
function withPickerIds(values, lookups) {
    const record = { ...values };
    const missing = [];
    for (const [field, [list, column]] of Object.entries(PICKER_LOOKUPS)) {
        if (!(field in record)) continue;
        const id = lookups[list].find((item) => item[column] === record[field])?.Id ?? null;
        if (id === null) missing.push(record[field]);
        record[field] = id;
    }
    return { record, missing };
}

/* NCR form: Good data and Bad data for the section this user can edit.
   fill(record) is the form's own fill (js/pages/ncr-form.js), so it fills exactly like loading a saved NCR. */
export function addQuickFill({ section, label, lookups, fill }) {
    const fillWith = (kind) => () => {
        const { record, missing } = withPickerIds(DEMO_SECTIONS[section][kind], lookups);
        fill(record);
        if (missing.length) showToast(`Not in the database, so left empty: ${missing.join(", ")}. Reload the sample data (docs/setup.md).`, "error");
        else showToast(`${label} filled with ${kind} data`, "success");
    };
    addDemoGroup({
        title: `Quick fill: ${label}`,
        order: -10,
        buttons: [
            { label: "Good data", name: `Fill ${label} with good data`, onClick: fillWith("good") },
            { label: "Bad data", name: `Fill ${label} with bad data`, onClick: fillWith("bad") }
        ]
    });
}
