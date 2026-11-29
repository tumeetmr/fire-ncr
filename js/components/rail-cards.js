/* The cards in the rail beside an NCR (css/organisms/rail-card.css), on the
   details and edit pages. Each fills a card that is already in the page:

   renderSummary(list, ncr)             At a glance: status, time open, who raised it, quantities, disposition
   setSummaryFiles(list, count, onOpen) adds the Files row once the count is known (details page)
   renderActivity(card, ncr, onSeeAll)  Recent activity, with repeats merged into one line
   initSendChecklist({ ... })           Before you send: the fields still to fill in (edit page) */
import { el, button, focusAndScroll } from "../utils/dom.js";
import { icon } from "../utils/icons.js";
import { formatDate, formatDateTime, formatDuration, formatUserName } from "../utils/formatters.js";
import { daysOpen } from "../utils/workflow.js";
import { fieldWrapper, focusTargetFor } from "./form-fields.js";

const MAX_ACTIVITY = 5;

// == At a glance

function addRow(list, key, label, value) {
    const row = el("div", "kv__row");
    row.dataset.summary = key;
    const dd = el("dd");
    dd.append(value);
    row.append(el("dt", "", label), dd);
    list.append(row);
    return row;
}

export function renderSummary(list, ncr) {
    list.replaceChildren();
    const closed = ncr.ncrStatus === "Closed";
    const raisedBy = ncr.history?.[0]?.user;

    addRow(list, "status", "Status", ncr.displayStatus);
    addRow(list, "open", closed ? "Closed after" : "Open for", formatDuration(daysOpen(ncr)));
    addRow(list, "raised", "Raised", `${raisedBy ? `${formatUserName(raisedBy)}, ` : ""}${formatDate(ncr.ncrCreatedAt)}`);
    if (ncr.ncrQuantityDefective != null && ncr.ncrQuantityReceived != null) {
        addRow(list, "defective", "Defective", `${ncr.ncrQuantityDefective} of ${ncr.ncrQuantityReceived}`);
    }
    if (ncr.engineering?.engDisposition) addRow(list, "disposition", "Disposition", ncr.engineering.engDisposition);
}

// "3 files" as a link that opens the Files tab
export function setSummaryFiles(list, count, onOpen) {
    list.querySelector('[data-summary="files"]')?.remove();
    if (count == null) return;
    const link = button(`${count} ${count === 1 ? "file" : "files"}`, "rail-card__link", onOpen);
    addRow(list, "files", "Files", link);
}

// == Recent activity

// Autosave writes the same "Updated by …" row again and again. Next to each other, those
// become one line: "Updated 4 times by Sam Lee", at the time of the newest one.
function mergeRepeats(newestFirst) {
    const runs = [];
    for (const event of newestFirst) {
        const key = `${event.hstAction}|${formatUserName(event.user)}`;
        const last = runs.at(-1);
        if (last?.key === key) last.count += 1;
        else runs.push({ key, event, count: 1 });
    }
    return runs;
}

function activityText({ event, count }) {
    const action = event.hstAction || "Change recorded";
    return `${action}${count > 1 ? ` ${count} times` : ""} by ${formatUserName(event.user)}`;
}

// card is the Recent activity rail card. onSeeAll, when given, adds a "See all activity" button.
export function renderActivity(card, ncr, onSeeAll) {
    const list = card.querySelector(".rail-activity");
    const empty = card.querySelector(".rail-card__empty");
    const runs = mergeRepeats([...(ncr.history ?? [])].reverse()).slice(0, MAX_ACTIVITY);

    empty.hidden = runs.length > 0;
    list.hidden = runs.length === 0;
    list.replaceChildren(...runs.map((run) => {
        const time = el("time", "", formatDateTime(run.event.hstTimestamp));
        time.dateTime = run.event.hstTimestamp;
        const item = el("li");
        item.append(time, el("span", "", activityText(run)));
        return item;
    }));

    card.querySelector(".rail-card__more")?.remove();
    if (onSeeAll && runs.length) card.querySelector(".rail-card__body").append(button("See all activity", "rail-card__link rail-card__more", onSeeAll));
}

// == Before you send

/* Lists what still stops a section from being sent, as links to the fields, and
   updates as the user types. It runs the same check as Send, so an empty list
   means Send will pass the browser check.
   card:        the Before you send rail card
   form:        the form the fields are in
   watch:       the element whose edits should refresh the list (the section)
   check():     { fieldName: message } for every problem, like validateSection()
   labels:      { fieldName: "Field label" }, to name each field in the list
   destination: () => where Send goes ("Engineering"), for the ready message */
export function initSendChecklist({ card, form, watch, check, labels, destination }) {
    const body = card.querySelector(".rail-card__body");

    // A missing field is named; any other problem says what is wrong with it
    const itemText = (name, message) =>
        / is required$/.test(message) || !labels[name] ? labels[name] ?? message : `${labels[name]}: ${message}`;

    function render() {
        const problems = Object.entries(check());
        if (!problems.length) {
            const ready = el("p", "rail-checklist__ready");
            ready.append(icon("check", "icon--sm"), `Ready to send to ${destination()}`);
            body.replaceChildren(ready);
            return;
        }

        // In screen order, whatever order the check found them in
        const items = problems
            .map(([name, message]) => ({ name, message, wrap: fieldWrapper(form, name) }))
            .sort((a, b) => (a.wrap && b.wrap && a.wrap.compareDocumentPosition(b.wrap) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1));

        const list = el("ul", "rail-checklist");
        for (const { name, message, wrap } of items) {
            const target = focusTargetFor(wrap);
            const item = el("li");
            item.append(target ? button(itemText(name, message), "rail-card__link", () => focusAndScroll(target, "center")) : itemText(name, message));
            list.append(item);
        }
        const count = problems.length;
        body.replaceChildren(el("p", "rail-checklist__lead", `${count} ${count === 1 ? "field" : "fields"} to fill in before sending to ${destination()}`), list);
    }

    watch.addEventListener("input", render);
    watch.addEventListener("change", render);
    card.hidden = false;
    render();
}
