/* One read-only list of facts for a saved section (Engineering, Purchasing), built from the
   section's field list (SECTION_FIELDS in js/utils/ncr-fields.js) and the record the API returned.
   Yes/no values are words, people are names, dates are formatted, and a missing value says so.
   The details page uses it for its Engineering and Purchasing panels; the report can use it too. */
import { el } from "../utils/dom.js";
import { formatDate, formatUserName, yesNo } from "../utils/formatters.js";

const EMPTY = "Not provided";

// engEngineerUserId -> engineerUser, purManagerUserId -> managerUser (the person the API joined in)
const personKey = (name) => {
    const role = name.slice(3).replace(/UserId$/, "");
    return `${role.charAt(0).toLowerCase()}${role.slice(1)}User`;
};

function factValue(field, record) {
    if (field.type === "select" && field.name.endsWith("UserId")) {
        const person = record[personKey(field.name)];
        return person ? formatUserName(person) : null;
    }
    const value = record[field.name];
    if (value === null || value === undefined || value === "") return null;
    if (field.options === undefined) return field.type === "date" ? formatDate(value) : value;
    // A choice: Yes / No, or the option's own label
    const isYesNo = field.options.some((option) => option.value === "true");
    return isYesNo ? yesNo(value) : field.options.find((option) => option.value === value)?.label ?? value;
}

// fields: a field list (or part of one); record: the saved section. Returns a <dl>.
export function renderSectionFacts(fields, record) {
    const list = el("dl", "kv kv--stacked");
    for (const field of fields) {
        const value = factValue(field, record ?? {});
        const row = el("div", "kv__row");
        row.append(el("dt", "", field.label), el("dd", "", value === null ? EMPTY : String(value)));
        list.append(row);
    }
    return list;
}
