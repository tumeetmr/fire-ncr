import { createNcr, getLookups, getNcrById, saveSectionDraft, submitSection } from "../services/ncr-service.js";
import { stageState } from "../components/ncr-stages.js";
import { setStageCardState, setStageCardOpen, minimizeStageCard, initStageCardToggle, initJumpLinks, initCollapseAll } from "../components/stage-card.js";
import { formatUserName, formatDateTime } from "../utils/formatters.js";
import { validateSection } from "../utils/validation.js";
import { showToast, showToastNextPage, showPendingToast, showInlineAlert, showSaveStatus, SAVE_STATUS } from "../components/notifications.js";
import { confirmDeleteDraft } from "../components/draft-prompt.js";
import { getCurrentUser } from "../services/auth-service.js";
import { HOME_PATH } from "../services/access.js";
import { initChoiceGroups, refreshChoiceGroup } from "../components/choice-group.js";
import { renderStepper, renderRouting } from "../components/ncr-stages.js";
import { renderHeaderChips, renderHeaderMeta } from "../components/ncr-header.js";
import { showRecentActivity } from "../components/rail-activity.js";
import { setupAutosave, readDraft, clearDraft } from "../components/draft-autosave.js";
import { isDraftRestore } from "../utils/paths.js";

const id = new URLSearchParams(window.location.search).get("id");
const isEdit = Boolean(id);
const breadcrumbElement = document.querySelector("#breadcrumb-number");

/* The summary box at the top of the form card. One place for every problem:
   each field problem is a link that moves focus to its field, and anything
   else (_form, network, server) is plain text. role="alert" makes a screen
   reader read it out; focus moves here so it is also the next Tab stop. */
// Every stage card on the page. On the create page the form is itself the card.
function stageCardsOf(form) {
    if (!form) return [];
    return form.matches(".stage-card") ? [form] : [...form.querySelectorAll(".stage-card")];
}

function showSummary(fieldProblems, general) {
    let errorElement = document.getElementById("form-error");

    if (!errorElement) {
        errorElement = document.createElement("div");
        errorElement.id = "form-error";
        errorElement.tabIndex = -1;
        const body = document.querySelector("#ncr-form .stage-card__body");
        if (body) body.prepend(errorElement);
        else document.getElementById("ncr-form")?.before(errorElement);
    }

    const count = fieldProblems.length;
    const title = document.createElement("p");
    title.className = "notice__title";
    title.textContent = count
        ? `Fix ${count} ${count === 1 ? "field" : "fields"} to continue`
        : "Error";

    const list = document.createElement("ul");
    list.className = "notice__list";
    for (const { message, target } of fieldProblems) {
        const link = document.createElement("a");
        link.href = `#${target.id}`; // Choice buttons have no id; the click handler still focuses them
        link.textContent = message;
        link.addEventListener("click", (e) => {
            e.preventDefault();
            target.focus();
        });
        const item = document.createElement("li");
        item.append(link);
        list.append(item);
    }
    for (const message of general) {
        const item = document.createElement("li");
        item.textContent = message;
        list.append(item);
    }

    const body = document.createElement("div");
    body.className = "notice__body";
    body.append(title, list);

    const notice = document.createElement("div");
    notice.className = "notice notice--error";
    notice.setAttribute("role", "alert");
    notice.append(buildIcon("alert", "icon--md notice__icon"), body);

    errorElement.replaceChildren(notice);
    errorElement.hidden = false;
    // The summary sits in the first card's body, so that card must be open to show it
    const summaryCard = errorElement.closest(".stage-card");
    if (summaryCard) setStageCardOpen(summaryCard, true);
    errorElement.focus();
}

function showError(message) {
    showSummary([], [message]);
}

function hideError() {
    const errorElement = document.getElementById("form-error");
    if (errorElement) errorElement.hidden = true;
}

// The box around one field: a choice pair, a picker or a plain field
function fieldWrapper(form, name) {
    return form.querySelector(`[data-name="${name}"], [data-picker-name="${name}"]`)
        ?? form.querySelector(`#f-${name}`)?.closest(".field");
}

function clearErrors(form) {
    hideError();
    form.querySelectorAll(".has-error").forEach((el) => el.classList.remove("has-error"));
    form.querySelectorAll("[data-field-error]").forEach((el) => el.remove());
    form.querySelectorAll("[aria-invalid]").forEach((el) => {
        el.removeAttribute("aria-invalid");
        const ids = (el.getAttribute("aria-describedby") ?? "").split(" ").filter((i) => !i.endsWith("-error"));
        if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
        else el.removeAttribute("aria-describedby");
    });
}

/* Shows { fieldName: message } errors next to their fields and lists them all
   in the summary box. Anything that is not a field (_form, network, server)
   goes only in the summary box. */
function showErrors(form, errors) {
    clearErrors(form);
    const general = [];
    const fieldProblems = [];

    for (const [name, message] of Object.entries(errors)) {
        const wrap = fieldWrapper(form, name);
        if (!wrap) {
            general.push(message);
            continue;
        }

        const isChoice = wrap.classList.contains("choice-group");
        const note = document.createElement("p");
        note.id = `f-${name}-error`;
        // No role="alert" here: the summary box is the one announcement
        note.className = "field-error";
        note.dataset.fieldError = "";
        note.append(buildIcon("alert", "icon--sm"), message);
        wrap.classList.add("has-error");
        wrap.append(note);

        // The group for a choice pair, the box the user types in otherwise
        const target = isChoice ? wrap : wrap.querySelector('input:not([type="hidden"]), textarea');
        target.setAttribute("aria-invalid", "true");
        const ids = target.getAttribute("aria-describedby");
        target.setAttribute("aria-describedby", ids ? `${ids} ${note.id}` : note.id);

        // The box the summary link focuses: first choice, or the typing box
        const focusTarget = wrap.querySelector('input:not([type="hidden"]):not(:disabled), textarea');
        if (focusTarget) fieldProblems.push({ message, target: focusTarget });
        else general.push(message);
    }

    // List problems in screen order, whatever order the client or server sent them in
    fieldProblems.sort((a, b) =>
        a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

    // A collapsed section hides its errors: open it before focus moves to the summary
    stageCardsOf(form).forEach((card) => {
        if (card.querySelector(".has-error")) setStageCardOpen(card, true);
    });

    if (fieldProblems.length || general.length) showSummary(fieldProblems, general);
}

function updateLastSavedLine(iso) {
    const line = document.getElementById("last-saved");
    if (!line || !iso) return;
    showSaveStatus(line, SAVE_STATUS.DRAFT_SAVED, `at ${formatDateTime(iso)}`);
}

// Set in init(). A real save or create removes the draft so it is not restored.
let autosave = null;

// Offers the draft kept in this browser. Restore fills it into the form;
// Discard deletes it.
function showDraftNotice(form, draft, onRestore, draftId = (isEdit ? id : null)) {
    const box = document.createElement("div");
    // Each section has its own notice so both can show at once
    box.id = draftId === (isEdit ? id : null) ? "draft-notice" : "engineering-draft-notice";
    form.before(box);

    const notice = showInlineAlert(box, `You have an unsaved draft from ${formatDateTime(draft.savedAt)}.`, "info");
    const actions = document.createElement("div");
    actions.className = "notice__actions";

    const restore = document.createElement("button");
    restore.type = "button";
    restore.className = "btn btn--primary";
    restore.textContent = "Restore draft";
    restore.addEventListener("click", () => {
        onRestore();
        box.remove();
    });

    const discard = document.createElement("button");
    discard.type = "button";
    discard.className = "btn btn--secondary";
    discard.textContent = "Discard draft";
    discard.addEventListener("click", () => {
        clearDraft(draftId);
        box.remove();
    });

    actions.append(restore, discard);
    notice.querySelector(".notice__body").append(actions);
}

/* Puts the submit button back to locked. The page's "relock" handler refreshes the button;
   the checkbox is unticked here too, so it is right even if that handler is not attached. */
function relockSubmit(button) {
    const unlock = document.getElementById("quality-submit-unlock");
    if (unlock) unlock.checked = false;
    button.dispatchEvent(new CustomEvent("relock"));
}

/* Save changes on the edit page. Every save adds an Updated row to the
   NCR's history on the server. */
async function saveChanges(form, button) {
    const data = serializeSection("quality");

    // Browser check first, so nothing is sent until the form is complete
    const errors = validateSection("quality", data);
    if (Object.keys(errors).length) {
        showErrors(form, errors);
        showToast("Could not save. Check the messages on the form", "error");
        return;
    }

    // Disabled while the request is out so a double click cannot save twice
    button.disabled = true;
    try {
        // Finish Quality: the server checks it and moves the NCR to the next stage
        const res = await submitSection(id, "quality", data);
        if (res.ok) {
            autosave?.clear();
            clearErrors(form);
            // A toast here would vanish with the page, so the details page shows it
            const next = encodeURIComponent(res.data.ncrStage ?? "");
            window.location.href = `/pages/ncr-details.html?id=${encodeURIComponent(id)}&qualitySubmitted=${next}`;
            return;
        } else {
            // Bad values from the server, or { network: ... } when it is off.
            // Nothing on the form is cleared, so what was typed is kept.
            showErrors(form, res.errors ?? {});
            showToast("Could not save. Check the messages on the form", "error");
        }
    } finally {
        // Back to locked: the person has to tick the box again to send it on.
        // The page's lock handler decides whether the button is enabled
        button.disabled = true;
        relockSubmit(button);
    }
}

/* Create a new NCR on the create page. The server gives it the next
   NCR number and writes its first history row. */
async function createNewNcr(form, button) {
    const data = serializeSection("quality");

    // Browser check first, so nothing is sent until the form is complete
    const errors = validateSection("quality", data);
    if (Object.keys(errors).length) {
        showErrors(form, errors);
        showToast("Could not create the NCR. Check the messages on the form", "error");
        return;
    }

    // Disabled while the request is out so a double click cannot create two NCRs
    button.disabled = true;
    let created = false;
    try {
        const res = await createNcr(data);
        if (res.ok) {
            created = true;
            autosave?.clear();
            // A toast here would vanish with the page, so created=1 asks
            // the details page to show it
            window.location.href = `/pages/ncr-details.html?id=${res.data.Id}&created=1`;
        } else {
            // Bad values from the server, or { network: ... } when it is off.
            // Nothing on the form is cleared, so what was typed is kept.
            showErrors(form, res.errors ?? {});
            showToast("Could not create the NCR. Check the messages on the form", "error");
        }
    } finally {
        // After a success it stays off while the details page loads
        if (!created) {
            button.disabled = true;
            relockSubmit(button);
        }
    }
}

/* Fetches the NCR being edited. Returns null (and shows why) if it
   could not be loaded. */
async function loadNcr(id) {
    try {
        const res = await getNcrById(id);
        if (res.ok && res.data) return res.data;

        const message = Object.values(res.errors || {}).join(" ");
        showError(message || "NCR not found.");
    } catch (error) {
        showError("An unexpected error occurred while loading the NCR.");
    }
    return null;
}

/* Delete draft (K26). The button is in the Quality footer, hidden by default. It shows only to the
   person who created the NCR, and only while it is still a draft, so a submitted or Closed NCR never
   gets it. The server checks both again; this just keeps the button off where it cannot work. */
async function setupDeleteDraft(ncr) {
    const button = document.getElementById("delete-draft-btn");
    if (!button || !ncr.ncrIsDraft) return;

    const user = await getCurrentUser();
    if (!user || user.Id !== ncr.ncrCreatedByUserId) return;
    button.hidden = false;

    button.addEventListener("click", async () => {
        const result = await confirmDeleteDraft(ncr, { opener: button });
        // Keep draft: the modal already put focus back on this button
        if (result.cancelled) return;
        // The server said no: show why and stay on the page
        if (!result.ok) {
            showToast(result.message, "error");
            return;
        }

        // Stop a pending autosave and drop the local copies so nothing is offered back later
        autosave?.clear();
        clearDraft(`${id}:engineering`);
        // The page is about to change, so the dashboard shows the toast (and moves focus to its heading)
        showToastNextPage(`Draft ${ncr.ncrNumber ?? ncr.Id} deleted`);
        window.location.replace(HOME_PATH);
    });
}

const YES_NO = [{ value: "true", label: "Yes" }, { value: "false", label: "No" }];

const QUALITY_FIELDS = [
    { name: "ncrNumber", label: "NCR No.", readonly: true, placeholder: `${new Date().getFullYear()}-### (assigned when saved)` },
    {
        name: "ncrProcessType", label: "Identify Process Applicable", type: "choice", required: true,
        options: [
            { value: "Supplier or Rec-Insp", label: "Supplier or Rec-Insp" },
            { value: "WIP (Production Order)", label: "WIP (Production Order)" }
        ]
    },
    { name: "ncrSupplierId", label: "Supplier Name", type: "select", required: true, placeholder: "e.g. Select a supplier", help: "Not applicable to production orders. WIP parts are made in-house."},
    { name: "ncrPOProductionNo", label: "PO or Prod. No.", required: true, placeholder: "e.g. PO-44821", help: "Not applicable to production orders. WIP parts are made in-house."},
    { name: "ncrSalesOrderNo", label: "Sales Order No.", required: true, placeholder: "e.g. SO-10233" },
    { name: "ncrProductId", label: "Description of Item (including SAP No.)", type: "select", required: true, placeholder: "e.g. Search by SAP No. or description" },
    { name: "ncrQuantityReceived", label: "Quantity Received", type: "number", required: true, placeholder: "e.g. 40" },
    { name: "ncrQuantityDefective", label: "Quantity Defective", type: "number", required: true, placeholder: "e.g. 4", help: "Not applicable to production orders. WIP parts are made in-house."},
    { name: "ncrDefectDescription", label: "Description of Defect", type: "textarea", required: true, placeholder: "e.g. Holes drilled 3 mm off centre on four plates." },
    { name: "ncrItemMarked", label: "Item marked Nonconforming", type: "choice", required: true, options: YES_NO },
    { name: "ncrEngineeringRequired", label: "Engineering required", type: "choice", options: YES_NO, value: "true" },
    { name: "ncrQualityUserId", label: "Quality Representative's Name", type: "select", required: true, placeholder: "e.g. Select a person" },
    { name: "ncrQualityDate", label: "Date", type: "date", required: true }
];

/* Engineering is two boxes, in the paper form's order (#475):
   "engineer" = who is filling it in, "disposition" = what is decided and what
   the customer must be told. The order here is the screen, tab and error order. */
const ENGINEERING_GROUPS = [
    { key: "engineer", legend: "Engineer information", intro: "Who is completing the Engineering review, and when." },
    { key: "disposition", legend: "Customer information and disposition", intro: "What is done with the item and what the customer must be told." }
];

const ENGINEERING_FIELDS = [
    {
        name: "engEngineerUserId",
        label: "Engineer",
        type: "select",
        group: "engineer",
        required: true,
        placeholder: "Select an engineer"
    },
    {
        name: "engDate",
        label: "Engineering Date",
        type: "date",
        group: "engineer",
        required: true
    },
    {
        name: "engDisposition",
        label: "Disposition",
        type: "choice",
        group: "disposition",
        required: true,
        options: [
            { value: "Use As Is", label: "Use As Is" },
            { value: "Repair", label: "Repair" },
            { value: "Rework", label: "Rework" },
            { value: "Scrap", label: "Scrap" }
        ]
    },
    {
        name: "engDispositionSteps",
        label: "Disposition Steps",
        type: "textarea",
        group: "disposition",
        rows: 8,
        required: false,
        placeholder: "Describe the steps required for the disposition."
    },
    {
        name: "engCustomerNotify",
        label: "Customer Notification",
        type: "choice",
        group: "disposition",
        required: false,
        options: YES_NO
    },
    {
        name: "engDrawingUpdate",
        label: "Drawing Update Required",
        type: "choice",
        group: "disposition",
        required: false,
        options: YES_NO
    },
    {
        name: "engOriginalRev",
        label: "Original Revision",
        group: "disposition",
        required: false,
        placeholder: "Enter original revision"
    },
    {
        name: "engUpdatedRev",
        label: "Updated Revision",
        group: "disposition",
        required: false,
        placeholder: "Enter updated revision"
    },
    {
        name: "engRevisionDate",
        label: "Revision Date",
        type: "date",
        group: "disposition",
        required: false
    }
];

    function stateClass(required, readonly) {
        if (readonly) return "is-readonly";
        return required ? "is-required" : "is-optional";
    }

    function helpText(id, help) {
        const small = document.createElement("p");
        small.id = id;
        small.className = "hint";
        small.dataset.helpText = "";
        small.textContent = help;
        return small;
    }

    // "required", "optional" or "readonly": the one state a field is in
    function fieldState(required, readonly) {
        if (readonly) return "readonly";
        return required ? "required" : "optional";
    }

    const MARKER_TEXT = { required: "Required", optional: "Optional", readonly: "Read-only" };

    // The text marker next to the label, so the state never depends on colour.
    // A required input already announces "required" itself, so that one marker
    // is hidden from screen readers to avoid reading it twice.
    function buildMarker(state) {
        const marker = document.createElement("span");
        marker.className = "field-marker";
        applyMarker(marker, state);
        return marker;
    }

    function applyMarker(marker, state) {
        marker.className = `field-marker field-marker--${state}`;
        marker.textContent = MARKER_TEXT[state];
        if (state === "required") marker.setAttribute("aria-hidden", "true");
        else marker.removeAttribute("aria-hidden");
    }

    // Keeps the star and the text marker in step when a field changes state
    function setLabelState(wrap, state) {
        const lab = wrap.querySelector(".label");
        if (!lab) return;

        const star = lab.querySelector(".label__star");
        if (state === "required" && !star) lab.insertBefore(buildStar(), lab.querySelector(".field-marker"));
        if (state !== "required" && star) star.remove();

        const marker = lab.querySelector(".field-marker");
        if (marker) applyMarker(marker, state);
        else lab.append(buildMarker(state));
    }

    // <label class="label"> with the aria-hidden star and the text marker. The
    // input's own required attribute is what screen readers announce, so the
    // star is only for eyes.
    function buildLabel(text, forId, required, readonly = false) {
        const lab = document.createElement("label");
        lab.className = "label";
        lab.htmlFor = forId;
        lab.append(text);
        if (required && !readonly) lab.append(buildStar());
        lab.append(buildMarker(fieldState(required, readonly)));
        return lab;
    }

    function buildStar() {
        const star = document.createElement("span");
        star.className = "label__star";
        star.setAttribute("aria-hidden", "true");
        star.textContent = "*";
        return star;
    }

    function buildField({ name, label, type = "text", required = false, readonly = false, placeholder = "", help = "", rows = 4 }) {
        const wrap = document.createElement("div");
        wrap.className = `field ${stateClass(required, readonly)}`;

        let input;
        if (type === "textarea") {
            input = document.createElement("textarea");
            input.className = "textarea";
            input.rows = rows;
        } else {
            input = document.createElement("input");
            input.className = "input";
            input.type = type;
            if (type === "number") {
                input.min = "1";
                input.step = "1";
                input.inputMode = "numeric";
            }
        }
        input.id = `f-${name}`;
        input.name = name;
        input.placeholder = placeholder;
        if (required && !readonly) input.required = true;
        if (readonly) input.readOnly = true;

        const lab = buildLabel(label, input.id, required, readonly);

        // The calendar icon sits in the trailing slot of the input
        let control = input;
        if (type === "date") {
            control = document.createElement("div");
            control.className = "input-group";
            control.append(input, buildIcon("calendar", "icon--md input-group__icon"));
        }

        wrap.append(lab, control);
        if (help) {
            const helpId = `${input.id}-help`;
            input.setAttribute("aria-describedby", helpId);
            wrap.append(helpText(helpId, help));
        }
        return wrap;
    }

    function buildIcon(name, classes) {
        const NS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(NS, "svg");
        svg.setAttribute("class", `icon ${classes}`);
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("focusable", "false");
        const use = document.createElementNS(NS, "use");
        use.setAttribute("href", `/assets/icons/sprite.svg#icon-${name}`);
        svg.append(use);
        return svg;
    }

    function buildChoicePair({ name, label, required = false, options, value = "", help = "" }) {
        const wrap = document.createElement("div");
        wrap.className = `choice-group ${stateClass(required, false)}`;
        wrap.dataset.name = name;
        wrap.setAttribute("role", "radiogroup");
        wrap.dataset.choiceGroup = "";

        const title = document.createElement("span");
        title.id = `f-${name}-label`;
        title.className = "label";
        title.append(label);
        if (required) {
            title.append(buildStar());
            wrap.setAttribute("aria-required", "true");
        }

        title.append(buildMarker(fieldState(required, false)));
        wrap.setAttribute("aria-labelledby", title.id);

        const row = document.createElement("div");
        row.className = "choice-group__options";

        for (const option of options) {
            const lab = document.createElement("label");
            lab.className = "choice choice--card";

            const box = document.createElement("input");
            box.className = "choice__input";
            box.type = "radio";
            box.name = name;
            box.value = option.value;
            box.checked = option.value === value;

            lab.append(box, option.label);
            row.append(lab);
        }

        wrap.append(title, row);
        if (help) {
            const helpId = `f-${name}-help`;
            wrap.setAttribute("aria-describedby", helpId);
            wrap.append(helpText(helpId, help));
        }

        return wrap;
    }

    function syncSupplier(form, supplierPicker) {
        const field = form.querySelector('[data-picker-name="ncrSupplierId"]');
        const isWip = form.querySelector('[name="ncrProcessType"][value="WIP (Production Order)"]').checked;

        supplierPicker.setDisabled(isWip);
        field.classList.toggle("is-required", !isWip);
        field.classList.toggle("is-readonly", isWip);
        setLabelState(field, isWip ? "readonly" : "required");
    }

    /* Text box that filters a list as you type (ARIA combobox pattern).
       The chosen Id goes in a hidden input with the field's name so the
       form submits it the same way a <select> would. */
    function buildSearchablePicker({ name, label, required = false, placeholder = "", help = "" }) {
        const wrap = document.createElement("div");
        wrap.className = `field ${stateClass(required, false)}`;
        wrap.dataset.pickerName = name;

        const search = document.createElement("input");
        search.className = "input";
        search.type = "text";
        search.id = `f-${name}`;
        search.autocomplete = "off";
        search.placeholder = placeholder;
        search.setAttribute("role", "combobox");
        search.setAttribute("aria-expanded", "false");
        search.setAttribute("aria-autocomplete", "list");
        search.setAttribute("aria-controls", `f-${name}-list`);
        if (required) search.setAttribute("aria-required", "true");

        // Browsers skip validation on hidden inputs, so the save code has to
        // check hidden.required itself.
        const hidden = document.createElement("input");
        hidden.type = "hidden";
        hidden.name = name;
        hidden.required = required;

        const list = document.createElement("ul");
        list.id = `f-${name}-list`;
        list.className = "searchable-picker-list";
        list.setAttribute("role", "listbox");
        list.hidden = true;

        const lab = buildLabel(label, search.id, required);

        // The list is positioned against this box, so it opens right under the
        // input and not below the help text.
        const box = document.createElement("div");
        box.className = "searchable-picker";
        box.append(search, hidden, list);

        wrap.append(lab, box);
        if (help) {
            const helpId = `${search.id}-help`;
            search.setAttribute("aria-describedby", helpId);
            wrap.append(helpText(helpId, help));
        }
        return wrap;
    }

    /* Wires up one picker. Used for both suppliers and products: the list
       and how to label and search each item are passed in. */
    function setupSearchablePicker({ field, items, getLabel, getSearchText }) {
        const search = field.querySelector('[role="combobox"]');
        const hidden = field.querySelector('input[type="hidden"]');
        const list = field.querySelector('[role="listbox"]');
        const required = hidden.required;

        let filtered = [];
        let activeIndex = -1;

        function closeList() {
            list.hidden = true;
            search.setAttribute("aria-expanded", "false");
            search.removeAttribute("aria-activedescendant");
            activeIndex = -1;
        }

        function choose(item) {
            search.value = getLabel(item);
            hidden.value = item.Id;
            // A hidden input fires nothing itself; the form listens for this
            hidden.dispatchEvent(new Event("change", { bubbles: true }));
            closeList();
        }

        function render() {
            // A read-only picker (a finished stage) shows its value but never opens
            if (search.readOnly) return;
            const query = search.value.trim().toLowerCase();
            filtered = items.filter((item) => getSearchText(item).toLowerCase().includes(query));

            list.replaceChildren();
            activeIndex = -1;
            search.removeAttribute("aria-activedescendant");

            if (filtered.length === 0) {
                const empty = document.createElement("li");
                empty.className = "searchable-picker-empty";
                empty.setAttribute("role", "presentation");
                empty.textContent = "No matches";
                list.append(empty);
            }

            filtered.forEach((item, index) => {
                const option = document.createElement("li");
                option.id = `${list.id}-option-${index}`;
                option.className = "searchable-picker-option";
                option.setAttribute("role", "option");
                option.setAttribute("aria-selected", "false");
                option.textContent = getLabel(item);

                // mousedown + preventDefault keeps focus in the box, so
                // focusout does not close the list before the pick lands.
                option.addEventListener("mousedown", (e) => {
                    e.preventDefault();
                    choose(item);
                });
                list.append(option);
            });

            list.hidden = false;
            search.setAttribute("aria-expanded", "true");
        }

        function moveActive(step) {
            if (list.hidden) render();
            if (filtered.length === 0) return;

            // Wrap around at either end
            activeIndex += step;
            if (activeIndex < 0) activeIndex = filtered.length - 1;
            if (activeIndex >= filtered.length) activeIndex = 0;

            list.querySelectorAll('[role="option"]').forEach((option, index) => {
                const active = index === activeIndex;
                option.setAttribute("aria-selected", String(active));
                if (active) {
                    search.setAttribute("aria-activedescendant", option.id);
                    option.scrollIntoView({ block: "nearest" });
                }
            });
        }

        // Typing means the old pick no longer matches the text
        search.addEventListener("input", () => {
            hidden.value = "";
            render();
        });

        search.addEventListener("focus", render);

        search.addEventListener("keydown", (e) => {
            switch (e.key) {
                case "ArrowDown":
                    e.preventDefault();
                    moveActive(1);
                    break;
                case "ArrowUp":
                    e.preventDefault();
                    moveActive(-1);
                    break;
                case "Enter":
                    if (list.hidden) break;
                    e.preventDefault();
                    if (activeIndex >= 0) choose(filtered[activeIndex]);
                    break;
                case "Escape":
                    if (list.hidden) break;
                    e.preventDefault();
                    closeList();
                    break;
                case "Tab":
                    closeList();
                    break;
            }
        });

        field.addEventListener("focusout", (e) => {
            if (!field.contains(e.relatedTarget)) closeList();
        });

        return {
            // fallback labels a saved pick that is not in the list, e.g. a
            // user who has since been made inactive
            setValue(id, fallback = null) {
                const item = items.find((i) => i.Id === id) ?? fallback;
                if (id == null || !item) {
                    this.clear();
                    return;
                }
                search.value = getLabel(item);
                hidden.value = item.Id;
            },
            clear() {
                search.value = "";
                hidden.value = "";
                closeList();
            },
            setDisabled(disabled) {
                search.disabled = disabled;
                hidden.required = required && !disabled;
                if (hidden.required) search.setAttribute("aria-required", "true");
                else search.removeAttribute("aria-required");
                if (disabled) this.clear();
            }
        };
    }

    // The stepper under the header card and the workflow routing rail card
    function showProgress(ncr) {
        renderStepper(document.querySelector("#stage-tracker"), ncr);
        renderRouting(document.querySelector("#rail-routing"), ncr);
    }
    
    const HELP_LEGEND_HTML = `
        <h3 id="form-help-legend-title">Field legend</h3>
        <ul class="rail-legend">
            <li><span class="rail-legend__swatch rail-legend__swatch--required" aria-hidden="true"></span><span><span class="field-marker field-marker--required">Required <span aria-hidden="true">*</span></span> Must be filled in</span></li>
            <li><span class="rail-legend__swatch rail-legend__swatch--optional" aria-hidden="true"></span><span><span class="field-marker field-marker--optional">Optional</span> Can be left empty</span></li>
            <li><span class="rail-legend__swatch rail-legend__swatch--readonly" aria-hidden="true"></span><span><span class="field-marker field-marker--readonly">Read-only</span> Filled in by the system</span></li>
        </ul>`;

    // Help switch: hides the legend, the routing rail and the long helper texts.
    // Returns apply() so it can run again after fields (and their hints) are built.
    function initFormHelp(form) {
        const toggle = form.querySelector("#form-help-toggle");
        const stateLabel = form.querySelector("[data-help-state]");
        const legend = form.querySelector("[data-help-content]");
        const routing = document.querySelector(".rail-card--routing");
        const rail = document.querySelector("#rail");
        if (!toggle) return;
        if (legend) {
            legend.innerHTML = HELP_LEGEND_HTML;
            legend.setAttribute("aria-labelledby", "form-help-legend-title");
        }

        let enabled = true;
        try {
            const saved = localStorage.getItem("fireNcr.formHelp");
            if (saved === "on" || saved === "off") enabled = saved === "on";
        } catch {
            // Storage can be unavailable in private browsing or restricted contexts.
        }

        const apply = () => {
            toggle.checked = enabled;
            if (stateLabel) stateLabel.textContent = enabled ? "On" : "Off";
            if (legend) legend.hidden = !enabled;
            if (routing) routing.hidden = !enabled;
            // The routing card is the rail's only content, so hide the landmark too
            if (rail) rail.hidden = !enabled;
            form.querySelectorAll("[data-help-text]").forEach((item) => {
                item.hidden = !enabled;
            });
            document.documentElement.classList.toggle("form-help-off", !enabled);
        };
        toggle.addEventListener("change", () => {
            enabled = toggle.checked;
            apply();
            try {
                localStorage.setItem("fireNcr.formHelp", enabled ? "on" : "off");
            } catch {
                // The switch still works for this page when storage is unavailable.
            }
        });
        apply();
        return apply;
    }

    function setFieldVisibility(form, fieldName, visible) {
        const field = form.querySelector(`[name="${fieldName}"]`);

        if (!field) return;

        field.closest(".field").hidden = !visible;
    }

    // Turns the star and the required state of one plain field on or off
    function setFieldRequired(form, fieldName, required) {
        const input = form.querySelector(`[name="${fieldName}"]`);
        const wrap = input?.closest(".field");
        if (!wrap) return;

        wrap.classList.toggle("is-required", required);
        wrap.classList.toggle("is-optional", !required);
        input.required = required;

        setLabelState(wrap, fieldState(required, false));
    }

    /* The Engineering rules that depend on other answers:
       - Disposition steps: shown and required only for Repair or Rework
       - Updated revision: shown and required only when the drawing is updated
       - Revision date: shown only when the drawing is updated (optional, as on the server)
       Original revision is always shown. Hidden fields leave the tab order. */
    function syncEngineeringConditions(form) {
        const root = form.querySelector('[data-section="engineering"]');
        if (!root) return;

        const disposition = root.querySelector('[data-name="engDisposition"] input[type="radio"]:checked')?.value;
        const needsSteps = disposition === "Repair" || disposition === "Rework";
        setFieldVisibility(form, "engDispositionSteps", needsSteps);
        setFieldRequired(form, "engDispositionSteps", needsSteps);

        const drawingUpdate = root.querySelector('[data-name="engDrawingUpdate"] input[type="radio"]:checked')?.value === "true";
        setFieldVisibility(form, "engUpdatedRev", drawingUpdate);
        setFieldRequired(form, "engUpdatedRev", drawingUpdate);
        setFieldVisibility(form, "engRevisionDate", drawingUpdate);
    }

    /* A finished stage is read-only, not disabled: its values stay focusable and
       readable by a screen reader (css/atoms/input.css styles [readonly]).
       Radios have no readonly, so clicks on a marked group are cancelled. */
    function setCardReadOnly(card) {
        card.querySelectorAll('input:not([type="radio"]):not([type="hidden"]), textarea').forEach((el) => {
            el.readOnly = true;
            el.setAttribute("aria-readonly", "true");
        });
        card.querySelectorAll(".choice-group").forEach((group) => {
            group.dataset.readonly = "";
            group.setAttribute("aria-readonly", "true");
        });
        card.querySelectorAll(".field, .choice-group").forEach((el) => {
            el.classList.remove("is-required", "is-optional");
            el.classList.add("is-readonly");
            el.removeAttribute("aria-required");
            setLabelState(el, "readonly");
        });
        card.querySelectorAll("button:not(.stage-card__toggle)").forEach((el) => { el.disabled = true; });
    }

    // A locked or skipped stage is not for this person yet: nothing is usable
    function setCardDisabled(card) {
        card.querySelectorAll("input, textarea, button:not(.stage-card__toggle)").forEach((el) => { el.disabled = true; });
    }

    // A disabled button must not look merely faded: add a lock icon (so it does not
    // rely on colour alone) and a short reason. Native disabled keeps it out of the tab order.
    function markButtonUnavailable(button, reason) {
        button.title = reason;
        if (button.querySelector(".btn__lock")) return;
        const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.setAttribute("class", "icon icon--md btn__lock");
        icon.setAttribute("aria-hidden", "true");
        icon.setAttribute("focusable", "false");
        const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
        use.setAttribute("href", "/assets/icons/sprite.svg#icon-lock");
        icon.append(use);
        button.prepend(icon);
    }
    
    async function init() {
        const form = document.getElementById("ncr-form");
        const stageCards = stageCardsOf(form);
        stageCards.forEach(initStageCardToggle);
        initJumpLinks(document.querySelector(".jump-row"));
        initCollapseAll(document.querySelector("[data-collapse-all]"), stageCards);
        const section = form?.querySelector('[data-section="quality"] .field-grid');
        // The whole Engineering body: its two boxes each hold a .field-grid
        const engineeringSection = form?.querySelector('[data-section="engineering"]');
        const qualityCard = form?.querySelector('[data-section="quality"]')?.closest(".stage-card");
        const engineeringCard = form?.querySelector('[data-section="engineering"]')?.closest(".stage-card");

        function updateStageCard(card, workflowState, unavailableReason) {
            if (!card) return;

            setStageCardState(card, workflowState === "upcoming" ? "locked" : workflowState);

            // Current is editable; done is read-only; locked and skipped are off
            if (workflowState === "done") setCardReadOnly(card);
            else if (workflowState !== "current") setCardDisabled(card);
            if (workflowState === "current") return;

            // A card that is not current has no live buttons and no live Cancel link
            card.querySelectorAll("button:not(.stage-card__toggle)").forEach((button) => markButtonUnavailable(button, unavailableReason));
            card.querySelectorAll("a.btn").forEach((link) => { link.hidden = true; });
        }

        /* One Engineering box: a <fieldset> so a screen reader announces the
           legend on entering it, with a short intro and its own field grid. */
        function buildEngineeringBox(group) {
            const box = document.createElement("fieldset");
            box.className = "form-box";
            box.dataset.engineeringGroup = group.key;

            const legend = document.createElement("legend");
            legend.className = "form-box__legend";
            legend.textContent = group.legend;

            const intro = document.createElement("p");
            intro.className = "form-box__intro helper-text";
            intro.textContent = group.intro;

            const grid = document.createElement("div");
            grid.className = "field-grid field-grid--wide";
            grid.append(...ENGINEERING_FIELDS.filter((f) => f.group === group.key).map((f) => {
                if (f.type === "choice") return buildChoicePair(f);
                if (f.type === "select") return buildSearchablePicker(f);
                return buildField(f);
            }));

            box.append(legend, intro, grid);
            return box;
        }

        if (!section) return;

        const syncFormHelp = initFormHelp(form);

        section.append(...QUALITY_FIELDS.map((f) => {
            if (f.type === "choice") return buildChoicePair(f);
            if (f.type === "select") return buildSearchablePicker(f);
            return buildField(f);
        }));

        initChoiceGroups(section);

        // The create page has no Engineering card, so everything Engineering is optional here
        if (engineeringSection) {
            // One box per group; every field keeps its name, so autosave and the server are unchanged
            engineeringSection.append(...ENGINEERING_GROUPS.map(buildEngineeringBox));
            initChoiceGroups(engineeringSection);

            // Show, hide and require the conditional fields as the answers change
            syncEngineeringConditions(form);
            engineeringSection.addEventListener("change", () => syncEngineeringConditions(form));
        }

        syncFormHelp?.();

        // Radios cannot be readonly, so a finished stage's choice groups swallow clicks
        // (arrow keys and Space also arrive as clicks)
        form.addEventListener("click", (e) => {
            if (e.target.closest("[data-readonly]")) e.preventDefault();
        }, true);

        // Off until the lists (and on the edit page the saved NCR) are in the
        // form, so a half-loaded form is never sent
        const button = document.getElementById("submit-btn");
        const unlockCheckbox = document.getElementById("quality-submit-unlock");
        const unlockLabel = unlockCheckbox.closest("label");

        button.disabled = true;
        unlockLabel.hidden = true;

        // Default to today. en-CA gives YYYY-MM-DD in local time
        // (toISOString would be tomorrow's date after 8 pm in Ontario).
        const today = new Date().toLocaleDateString("en-CA");
        if (!isEdit) form.elements.ncrQualityDate.value = today;
        // Quality's save button stays off once Quality is finished
        let qualityLocked = false;

        const reason = document.getElementById("quality-submit-reason");
        let destination = "Engineering";

        function updateQualitySubmitButton() {
            button.disabled = qualityLocked || !unlockCheckbox.checked;

            // A disabled button always says why, and the reason is linked to it
            reason.hidden = !button.disabled;
            if (button.disabled) button.setAttribute("aria-describedby", reason.id);
            else button.removeAttribute("aria-describedby");
            reason.querySelector("span").textContent = qualityLocked
                ? "Locked. Quality has already been sent on"
                : `Locked. Tick the box to send this to ${destination}`;
        }
        unlockCheckbox.addEventListener("change", updateQualitySubmitButton);

        // After a save the request code locks the button again: untick and refresh
        button.addEventListener("relock", () => {
            unlockCheckbox.checked = false;
            updateQualitySubmitButton();
        });

        // Update the button wording based on whether Engineering is required
        function updateQualitySubmitLabel() {
            const engineeringRequired = form.querySelector(
                '[name="ncrEngineeringRequired"]:checked'
            )?.value === "true";

            destination = engineeringRequired ? "Engineering" : "Purchasing";
            button.textContent = `Save to ${destination}`;
            updateQualitySubmitButton();
        }

        form.querySelector('[data-name="ncrEngineeringRequired"]')
            .addEventListener("change", updateQualitySubmitLabel);

        updateQualitySubmitLabel();

        // The pickers need the lookups before a saved NCR can be shown in them
        const [res, ncr] = await Promise.all([getLookups(), isEdit ? loadNcr(id) : null]);
        if (!res.ok) {
            showError("The supplier, product and user lists could not be loaded.");
            return;
        }

        const pickers = {
            ncrSupplierId: setupSearchablePicker({
                field: section.querySelector('[data-picker-name="ncrSupplierId"]'),
                items: res.data.suppliers,
                getLabel: (s) => s.supName,
                getSearchText: (s) => s.supName
            }),
            ncrProductId: setupSearchablePicker({
                field: section.querySelector('[data-picker-name="ncrProductId"]'),
                items: res.data.products,
                getLabel: (p) => `${p.prodSAPNumber} — ${p.prodDescription}`,
                getSearchText: (p) => `${p.prodSAPNumber} ${p.prodDescription}`
            }),
            ncrQualityUserId: setupSearchablePicker({
                field: section.querySelector('[data-picker-name="ncrQualityUserId"]'),
                items: res.data.users,
                getLabel: formatUserName,
                getSearchText: formatUserName
            }),
            ...(engineeringSection && {
                engEngineerUserId: setupSearchablePicker({
                    field: engineeringSection.querySelector('[data-picker-name="engEngineerUserId"]'),
                    items: res.data.users.filter((user) => user.groups.includes("Engineering")),
                    getLabel: formatUserName,
                    getSearchText: formatUserName
                })
            })
        };
        if (!isEdit) {
            unlockLabel.hidden = false;
        }

        if (ncr) {
            fillForm(form, ncr, pickers);
            updateQualitySubmitLabel();

            // Engineering date defaults to today until one is saved
            if (form.elements.engDate && !form.elements.engDate.value) form.elements.engDate.value = today;

            // Set card states and make fields editable, read-only or off based on the workflow.
            qualityLocked = stageState(ncr, 0) !== "current";
            // Update the Quality and Engineering cards with their workflow states
            updateStageCard(qualityCard, stageState(ncr, 0), "Quality is finished");
            updateStageCard(engineeringCard, stageState(ncr, 1),
                stageState(ncr, 1) === "done" ? "Engineering is finished" : "Quality must be submitted first");
            const qualityJumpStatus = document.querySelector('[data-jump-status="quality"]');
            const engineeringJumpStatus = document.querySelector('[data-jump-status="engineering"]');

            function getJumpStatus(state) {
                if (state === "done") return "Done";
                if (state === "current") return "Current";
                if (state === "skipped") return "Skipped";
                return "Locked";
            }

            if (qualityJumpStatus) qualityJumpStatus.textContent = getJumpStatus(stageState(ncr, 0));
            if (engineeringJumpStatus) engineeringJumpStatus.textContent = getJumpStatus(stageState(ncr, 1));
            // Keep Quality buttons visible but disabled once Quality is finished
            const qualitySaveDraftButton = document.getElementById("save-draft-btn");
            qualitySaveDraftButton.disabled = qualityLocked;

            document.getElementById("quality-draft-note").hidden = qualityLocked;
            unlockLabel.hidden = qualityLocked;
            updateQualitySubmitButton();

            // Remove the Quality Cancel link once Quality is finished
            document.getElementById("cancel-link").hidden = qualityLocked;

            /* N26: a finished Quality starts minimized to a one-line bar, so
               Engineering is on screen without scrolling. Show Quality opens the
               read-only fields; the choice holds until the page is reloaded.
               The Done chip beside the title says the status in words. */
            if (stageState(ncr, 0) === "done" && qualityCard) {
                minimizeStageCard(qualityCard, {
                    items: [
                        `NCR ${ncr.ncrNumber}`,
                        ncr.supplier ? ncr.supplier.supName : "WIP (no supplier)",
                        ncr.ncrPOProductionNo ? `PO ${ncr.ncrPOProductionNo}` : "No PO"
                    ],
                    openText: "Hide Quality",
                    closedText: "Show Quality"
                });
            }

            renderHeaderChips(ncr);
            renderHeaderMeta(ncr);
            setupDeleteDraft(ncr);
            showProgress(ncr);
            showRecentActivity(Array.isArray(ncr.history) ? ncr.history : []);
            document.querySelector("#cancel-link").href = `/pages/ncr-details.html?id=${encodeURIComponent(id)}`;
            document.querySelector("#engineering-cancel-link").href = `/pages/ncr-details.html?id=${encodeURIComponent(id)}`;

            // Breadcrumb links back to this NCR's details page
            if (breadcrumbElement) {
                breadcrumbElement.textContent = `NCR ${ncr.ncrNumber}`;
                breadcrumbElement.href = `/pages/ncr-details.html?id=${encodeURIComponent(id)}`;
                document.getElementById("edit-heading").textContent = `Edit NCR ${ncr.ncrNumber}`;

                document.title = `Edit NCR ${ncr.ncrNumber} | Fire-NCR`;
            }
            updateLastSavedLine(ncr.ncrUpdatedAt);

            // A finished Quality card has nothing left to save
            if (qualityLocked) document.getElementById("last-saved").hidden = true;
        }

        // Runs after fillForm so a saved WIP NCR starts with the supplier disabled
        const supplierPicker = pickers.ncrSupplierId;
        form.querySelector('[data-name="ncrProcessType"]').addEventListener("change", () => syncSupplier(form, supplierPicker));
        syncSupplier(form, supplierPicker);

        // An edit page whose NCR did not load keeps its button off
        if (isEdit && !ncr) return;

        const draftKey = isEdit ? id : null;
        autosave = setupAutosave({
            form,
            id: draftKey,
            collect: () => serializeSection("quality"),
            // An existing NCR is patched. A new one is created on the server as a draft
            // by its first save, which then moves to the edit page so later saves patch it.
            saveRemote: isEdit ? (data) => saveSectionDraft(id, "quality", data) : async (data) => {
                const res = await createNcr({ ...data, draft: true });
                if (res.ok) {
                    clearDraft(null);
                    window.location.replace(`/pages/ncr-edit.html?id=${res.data.Id}`);
                }
                return res;
            },
            onStatus: (status, iso, keptLocally) => {
                if (status === SAVE_STATUS.DRAFT_SAVED) updateLastSavedLine(iso);
                else showSaveStatus(document.getElementById("last-saved"), status, keptLocally ? "(kept on this device)" : "");
            }
        });
        document.getElementById("save-draft-btn").addEventListener("click", autosave.saveNow);

        // Engineering has its own draft, button pair and local storage key, so it
        // never overwrites Quality. Only the edit page has an Engineering card.
        if (engineeringSection && isEdit) {
            const engineeringDraftKey = `${id}:engineering`;
            const engineeringSaveButton = document.getElementById("engineering-save-draft-btn");
            const engineeringSubmitButton = document.getElementById("engineering-submit-btn");
            const statusLine = engineeringCard.querySelector(".stage-card__status");

            // Autosave stays quiet. Only the Save draft button also shows a toast.
            let toastNext = false;
            const engineeringAutosave = setupAutosave({
                form,
                id,
                storageId: engineeringDraftKey,
                watch: engineeringSection,
                collect: () => serializeSection("engineering"),
                saveRemote: (data) => saveSectionDraft(id, "engineering", data),
                clearLocalOnRemote: true,
                onStatus: (status, iso, keptLocally) => {
                    showSaveStatus(statusLine, status, keptLocally ? "(kept on this device)" : "");
                    if (!toastNext) return;
                    toastNext = false;
                    if (status === SAVE_STATUS.DRAFT_SAVED) showToast("Engineering draft saved", "success");
                    else showToast(keptLocally ? "Could not reach the server. Draft kept on this device" : "Could not save the Engineering draft", "error");
                }
            });
            engineeringSaveButton.addEventListener("click", async () => {
                toastNext = true;
                await engineeringAutosave.saveNow();
                toastNext = false;
            });

            engineeringSubmitButton.addEventListener("click", async () => {
                const data = serializeSection("engineering");
                const errors = validateSection("engineering", data);
                if (Object.keys(errors).length) {
                    showErrors(form, errors);
                    showToast("Could not submit Engineering. Check the messages on the form", "error");
                    return;
                }

                engineeringSubmitButton.disabled = true;
                try {
                    const res = await submitSection(id, "engineering", data);
                    if (res.ok) {
                        engineeringAutosave.clear();
                        clearErrors(form);
                        window.location.href = `/pages/ncr-details.html?id=${encodeURIComponent(id)}&engineeringSubmitted=1`;
                        return;
                    }
                    // Keep what was typed and show the server's messages
                    showErrors(form, res.errors ?? {});
                    showToast("Could not submit Engineering. Check the messages on the form", "error");
                } catch {
                    showErrors(form, { network: "Engineering could not be submitted. Please try again." });
                    showToast("Could not submit Engineering", "error");
                }
                engineeringSubmitButton.disabled = false;
            });

            // A local Engineering draft is offered unless Engineering is already finished
            const engineeringDraft = readDraft(engineeringDraftKey);
            if (engineeringDraft && stageState(ncr, 1) === "current") {
                showDraftNotice(
                    engineeringSection.querySelector(".form-box"), // above Box 1, inside the body
                    engineeringDraft,
                    () => { fillEngineering(form, engineeringDraft.data, null, pickers); },
                    engineeringDraftKey
                );
            } else if (engineeringDraft) {
                clearDraft(engineeringDraftKey);
            }
        }

        // A draft older than the saved NCR was already overtaken by a later save
        const draft = readDraft(draftKey);
        if (draft && ncr && new Date(draft.savedAt) <= new Date(ncr.ncrUpdatedAt)) {
            clearDraft(draftKey);
        } else if (draft && !isEdit && isDraftRestore(window.location.search)) {
            // Came from the "Continue draft" button, so fill it in without asking again
            fillForm(form, draft.data, pickers);
            syncSupplier(form, supplierPicker);
        } else if (draft) {
            showDraftNotice(form, draft, () => {
                fillForm(form, { ...ncr, ...draft.data }, pickers);
                syncSupplier(form, supplierPicker);
            });
        }

        form.addEventListener("submit", (e) => {
            e.preventDefault();
            if (isEdit) saveChanges(form, button);
            else createNewNcr(form, button);
        });
        updateQualitySubmitButton();

        // Back from the details page, the browser can restore this page as it
        // was left, with the button still off
        window.addEventListener("pageshow", (e) => {
            if (e.persisted) {
                unlockCheckbox.checked = false;
                updateQualitySubmitButton();
            }
        });
    }

    // The NCR also carries the linked records, used to label pickers whose
    // saved pick is no longer in the lookup lists
    const PICKER_RECORDS = {
        ncrSupplierId: "supplier",
        ncrProductId: "product",
        ncrQualityUserId: "qualityUser",
        engEngineerUserId: "engineeringUser"
    };

    const SECTION_FIELDS = { quality: QUALITY_FIELDS, engineering: ENGINEERING_FIELDS };

    /* Turns one section of the form into the object the server expects:
       keys are the column names, values have the column's type. */
    function serializeSection(sectionKey) {
        const section = document.querySelector(`[data-section="${sectionKey}"]`);
        const data = {};
        if (!section) return data;

        for (const field of SECTION_FIELDS[sectionKey] ?? []) {
            // The server assigns the NCR number
            if (field.name === "ncrNumber") continue;

            if (field.type === "choice") {
                // Radios, so read the value of the chosen one, not .checked
                const ticked = section.querySelector(`[data-name="${field.name}"] input[type="radio"]:checked`);
                if (!ticked) data[field.name] = null;
                else if (field.options === YES_NO) data[field.name] = ticked.value === "true";
                else data[field.name] = ticked.value;
            } else if (field.type === "select") {
                // A disabled picker (supplier on a WIP NCR) still sends null
                const picker = section.querySelector(`[data-picker-name="${field.name}"]`);
                const disabled = picker.querySelector('[role="combobox"]').disabled;
                const value = picker.querySelector(`input[name="${field.name}"]`).value;
                data[field.name] = disabled || value === "" ? null : Number(value);
            } else {
                const value = section.querySelector(`[name="${field.name}"]`).value.trim();
                if (field.type === "number") data[field.name] = value === "" ? null : Number(value);
                else if (field.type === "date") data[field.name] = value || null;
                else data[field.name] = value;
            }
        }
        return data;
    }

function fillForm(form, ncr, pickers) {
    // Load Quality fields
    for (const field of QUALITY_FIELDS) {
        if (field.type === "choice") {
            const value = ncr[field.name] == null ? ""
                : field.name === "ncrProcessType" ? ncr.ncrProcessType
                    : String(Boolean(ncr[field.name]));

            form.querySelectorAll(`[data-name="${field.name}"] input[type="radio"]`)
                .forEach((el) => { el.checked = el.value === value; });
            refreshChoiceGroup(form.querySelector(`[data-name="${field.name}"]`));
        } else if (field.type === "select") {
            pickers[field.name].setValue(ncr[field.name], ncr[PICKER_RECORDS[field.name]]);
        } else if (field.type === "date") {
            form.elements[field.name].value = ncr[field.name]?.slice(0, 10) ?? "";
        } else {
            form.elements[field.name].value = ncr[field.name] ?? "";
        }
    }

    // The create page has no Engineering card
    if (!form.querySelector('[data-section="engineering"]')) return;

    // Load Engineering fields from the nested engineering record
    const engineering = ncr.engineering ?? {};
    fillEngineering(form, engineering, engineering.engineerUser, pickers);
}

// Fills the Engineering fields from a saved record or a local draft
function fillEngineering(form, engineering, engineerUser, pickers) {
    for (const field of ENGINEERING_FIELDS) {
        if (field.type === "choice") {
            const value = engineering[field.name] == null ? ""
                : field.name === "engDisposition" ? engineering[field.name]
                    : String(Boolean(engineering[field.name]));

            form.querySelectorAll(`[data-name="${field.name}"] input[type="radio"]`)
                .forEach((el) => { el.checked = el.value === value; });
            refreshChoiceGroup(form.querySelector(`[data-name="${field.name}"]`));
        } else if (field.type === "select") {
            pickers[field.name].setValue(
                engineering[field.name],
                engineerUser
            );
        } else if (field.type === "date") {
            form.elements[field.name].value = engineering[field.name]?.slice(0, 10) ?? "";
        } else {
            form.elements[field.name].value = engineering[field.name] ?? "";
        }
    }

    // Show, hide and require the conditional fields for the loaded values
    syncEngineeringConditions(form);
}

// Show the message left by closing the previous NCR (if any)
showPendingToast();
    init();
