// The NCR form (pages/ncr-edit.html?id=): the Quality, Engineering, Purchasing and Close-out sections of one NCR.
// New NCR opens pages/ncr-edit.html?new, which first makes an empty draft and then edits it here.
// The fields are described in js/utils/ncr-fields.js and built by js/components/form-fields.js.
import { createNcr, getLookups, getNcrById, saveSectionDraft, submitSection } from "../services/ncr-service.js";
import { getCurrentUser, isDemoMode } from "../services/auth-service.js";
import { HOME_PATH, hasRole } from "../services/access.js";
import { buildField, fieldWrapper, setFieldRequired, setFieldVisible, setLabelState, setReadOnly } from "../components/form-fields.js";
import { confirmSend } from "../components/send-confirm.js";
import { setupSearchablePicker } from "../components/searchable-picker.js";
import { showErrors, clearErrors, showFormError } from "../components/form-errors.js";
import { stageState, renderStepper } from "../components/ncr-stages.js";
import { setStageCardState, markStageCardSkipped, SKIPPED_ENGINEERING_TEXT, minimizeStageCard, initStageCardToggle, initJumpLinks, initCollapseAll } from "../components/stage-card.js";
import { renderHeaderChips, renderHeaderMeta } from "../components/ncr-header.js";
import { renderSummary, renderActivity, initSendChecklist } from "../components/rail-cards.js";
import { initChoiceGroups, refreshChoiceGroup } from "../components/choice-group.js";
import { setupAutosave, readDraft, clearDraft } from "../components/draft-autosave.js";
import { confirmDeleteDraft } from "../components/draft-prompt.js";
import { showToast, showToastNextPage, showPendingToast, showInlineAlert, showSaveStatus, SAVE_STATUS } from "../components/notifications.js";
import { formatUserName, formatDate, formatDateTime, productLabel, ncrLabel } from "../utils/formatters.js";
import { validateSection } from "../utils/validation.js";
import { el, button, errorText } from "../utils/dom.js";
import { ncrDetailsUrl, ncrEditUrl } from "../utils/paths.js";
import { PROCESS_TYPES, STAGE_LABEL, isWip, stageAfterQuality } from "../utils/workflow.js";
import {
    QUALITY_FIELDS,
    ENGINEERING_FIELDS,
    ENGINEERING_GROUPS,
    PURCHASING_FIELDS,
    PURCHASING_GROUPS,
    CLOSEOUT_FIELDS,
    CLOSEOUT_GROUPS,
    SECTION_FIELDS,
    PICKER_RECORDS,
    YES_NO
} from "../utils/ncr-fields.js";

const params = new URLSearchParams(window.location.search);
// The NCR this page edits. On ?new it is set once the empty draft exists.
let id = params.get("id");
const form = document.getElementById("ncr-form");
const $ = (selector) => document.querySelector(selector);

// The stepper's steps jump to their cards
const STAGE_CARD_IDS = { 0: "section-quality", 1: "section-engineering", 2: "section-purchasing", 3: "section-closeout" };

// Each form section's name on screen (Purchasing's stage is called Operations)
const SECTION_LABEL = {
    quality: STAGE_LABEL.Quality,
    engineering: STAGE_LABEL.Engineering,
    purchasing: STAGE_LABEL.Operations,
    closeout: STAGE_LABEL["Quality Close-out"]
};

// Who fills in Purchasing and Close-out (the same lists as the cards' data-roles in pages/ncr-edit.html)
const PURCHASING_ROLES = ["Operations", "Procurement", "Administrator"];
const CLOSEOUT_ROLES = ["Quality", "Administrator"];

// Close-out is the last stage, so completing it closes the NCR instead of sending it on
const CLOSEOUT_DESTINATION = "Complete and close the NCR";

// True while the form's process type is WIP (it can still change while Quality is current)
const formIsWip = () => form.querySelector(`[name="ncrProcessType"][value="${PROCESS_TYPES.wip}"]`)?.checked ?? false;

// "YYYY-MM-DD" today in local time (toISOString would be tomorrow after 8 pm in Ontario)
const today = () => new Date().toLocaleDateString("en-CA");

const HELP_STORAGE_KEY = "fireNcr.formHelp";

// == Reading and filling a section

const sectionRoot = (section) => form.querySelector(`[data-section="${section}"]`);

// One section as the object the server expects: column names as keys, each value in its column's type
function readSection(section) {
    const root = sectionRoot(section);
    const data = {};
    if (!root) return data;

    for (const field of SECTION_FIELDS[section]) {
        if (field.readonly) continue; // the server assigns the NCR number

        if (field.type === "choice") {
            const ticked = root.querySelector(`[data-name="${field.name}"] input:checked`);
            data[field.name] = !ticked ? null : field.options === YES_NO ? ticked.value === "true" : ticked.value;
        } else if (field.type === "select") {
            // A disabled picker (supplier on a WIP NCR) sends null
            const picker = root.querySelector(`[data-picker-name="${field.name}"]`);
            const value = picker.querySelector(`input[name="${field.name}"]`).value;
            data[field.name] = picker.querySelector('[role="combobox"]').disabled || value === "" ? null : Number(value);
        } else {
            const value = root.querySelector(`[name="${field.name}"]`).value.trim();
            if (field.type === "number") data[field.name] = value === "" ? null : Number(value);
            else if (field.type === "date") data[field.name] = value || null;
            else data[field.name] = value;
        }
    }
    return data;
}

// One field's answer in the words shown on screen ("Yes", the supplier's name, "Dec 1, 2026"), or "" when empty
function shownValue(root, field) {
    if (field.type === "choice") {
        const ticked = root.querySelector(`[data-name="${field.name}"] input:checked`)?.value;
        return field.options.find((option) => option.value === ticked)?.label ?? "";
    }
    if (field.type === "select") {
        // Text typed in the search box but never picked is not an answer
        const picker = root.querySelector(`[data-picker-name="${field.name}"]`);
        const picked = picker.querySelector(`input[name="${field.name}"]`).value;
        return picked ? picker.querySelector('[role="combobox"]').value : "";
    }
    const value = root.querySelector(`[name="${field.name}"]`).value.trim();
    return field.type === "date" && value ? formatDate(value) : value;
}

// What the confirm dialog lists for one section: the filled-in fields on screen, in screen order
function summarizeSection(section) {
    const root = sectionRoot(section);
    return SECTION_FIELDS[section]
        .filter((field) => !fieldWrapper(form, field.name)?.closest("[hidden]"))
        .map((field) => ({ label: field.label, value: shownValue(root, field), long: field.type === "textarea" }))
        .filter((item) => item.value);
}

// Fills one section from a saved record or a local draft
function fillSection(section, record, pickers) {
    if (!sectionRoot(section)) return;

    for (const field of SECTION_FIELDS[section]) {
        const value = record[field.name];
        if (field.type === "choice") {
            const chosen = value == null ? "" : field.options === YES_NO ? String(Boolean(value)) : value;
            const group = form.querySelector(`[data-name="${field.name}"]`);
            group.querySelectorAll("input").forEach((radio) => { radio.checked = radio.value === chosen; });
            refreshChoiceGroup(group);
        } else if (field.type === "select") {
            pickers[field.name].setValue(value, record[PICKER_RECORDS[field.name]]);
        } else {
            form.elements[field.name].value = field.type === "date" ? value?.slice(0, 10) ?? "" : value ?? "";
        }
    }
    if (section === "engineering") syncEngineeringRules();
    if (section === "purchasing") syncPurchasingRules();
}

// Builds one section's boxes (a <fieldset> per group) and its choice groups. Returns the section, or null when the page has none.
function buildSectionBoxes(section, fields, groups) {
    const root = sectionRoot(section);
    if (!root) return null;
    root.append(...groups.map((group) => buildSectionBox(fields, group)));
    return root;
}

// == Rules that depend on other answers

// A WIP NCR is made in-house, so it has no supplier
function syncSupplier(pickers) {
    const wrap = form.querySelector('[data-picker-name="ncrSupplierId"]');
    const wip = formIsWip();
    pickers.ncrSupplierId.setDisabled(wip);
    setLabelState(wrap, wip ? "readonly" : "required");
}

/* Engineering:
   - Disposition steps: shown and required only for Repair or Rework
   - Updated revision: shown and required only when the drawing is updated
   - Revision date: shown only when the drawing is updated (optional, as on the server) */
function syncEngineeringRules() {
    const root = sectionRoot("engineering");
    if (!root) return;

    const disposition = root.querySelector('[data-name="engDisposition"] input:checked')?.value;
    const needsSteps = disposition === "Repair" || disposition === "Rework";
    setFieldVisible(form, "engDispositionSteps", needsSteps);
    setFieldRequired(form, "engDispositionSteps", needsSteps);

    const drawingUpdate = root.querySelector('[data-name="engDrawingUpdate"] input:checked')?.value === "true";
    setFieldVisible(form, "engUpdatedRev", drawingUpdate);
    setFieldRequired(form, "engUpdatedRev", drawingUpdate);
    setFieldVisible(form, "engRevisionDate", drawingUpdate);
}

// Purchasing: show fields only when they are needed
function syncPurchasingRules() {
    const root = sectionRoot("purchasing");
    if (!root) return;

    const yes = (name) =>
        root.querySelector(`[data-name="${name}"] input:checked`)?.value === "true";

    for (const [name, on] of [
        ["purCARNumber", yes("purCARRaised")],
        ["purFollowUpType", yes("purFollowUpRequired")],
        ["purFollowUpDate", yes("purFollowUpRequired")],
        ["purRMANumber", yes("purReturnRequested")],
        ["purCarrierName", yes("purReturnRequested")],
        ["purCarrierAccountNo", yes("purReturnRequested")]
    ]) {
        setFieldVisible(form, name, on);
        setFieldRequired(form, name, on);
    }
}

// == Building the form

// One Engineering or Purchasing box: a <fieldset> (css/molecules/form-box.css), so its legend is read on entering it.
// A supplier-only box is marked, so a WIP NCR can hide it (showNcr).
function buildSectionBox(fields, group) {
    const box = el("fieldset", "form-box");
    box.dataset.group = group.key;
    if (group.supplierOnly) box.dataset.supplierOnly = "";
    const grid = el("div", "field-grid field-grid--wide");
    grid.append(...fields.filter((field) => field.group === group.key).map(buildField));
    box.append(el("legend", "form-box__legend", group.legend), grid);
    return box;
}

function buildForm() {
    const quality = sectionRoot("quality").querySelector(".field-grid");
    quality.append(...QUALITY_FIELDS.map(buildField));
    initChoiceGroups(quality);

    const engineering = buildSectionBoxes("engineering", ENGINEERING_FIELDS, ENGINEERING_GROUPS);
    if (engineering) {
        initChoiceGroups(engineering);
        syncEngineeringRules();
        engineering.addEventListener("change", syncEngineeringRules);
    }

    const purchasing = buildSectionBoxes("purchasing", PURCHASING_FIELDS, PURCHASING_GROUPS);
    if (purchasing) {

        // Shown in place of the supplier-only boxes on a WIP NCR (showNcr)
        const wipNote = el("div");
        wipNote.dataset.wipNote = "";
        wipNote.hidden = true;
        purchasing.querySelector("[data-supplier-only]").after(wipNote);
        showInlineAlert(wipNote, "WIP NCRs are made in-house, so there is no supplier return.", "info");

        initChoiceGroups(purchasing);
        syncPurchasingRules();
        purchasing.addEventListener("change", syncPurchasingRules);
    }

    const closeout = buildSectionBoxes("closeout", CLOSEOUT_FIELDS, CLOSEOUT_GROUPS);
    if (closeout) initChoiceGroups(closeout);

    // Radios cannot be readonly, so a finished stage's choice groups swallow clicks
    // (arrow keys and Space arrive as clicks too)
    form.addEventListener("click", (event) => {
        if (event.target.closest("[data-readonly]")) event.preventDefault();
    }, true);
}

function setupPickers(lookups) {
    const quality = sectionRoot("quality");
    const engineering = sectionRoot("engineering");
    const purchasing = sectionRoot("purchasing");
    const closeout = sectionRoot("closeout");
    const picker = (root, name, items, getLabel) =>
        setupSearchablePicker({ field: root.querySelector(`[data-picker-name="${name}"]`), items, getLabel });

    return {
        ncrSupplierId: picker(quality, "ncrSupplierId", lookups.suppliers, (s) => s.supName),
        ncrProductId: picker(quality, "ncrProductId", lookups.products, productLabel),
        ncrQualityUserId: picker(quality, "ncrQualityUserId", lookups.users, formatUserName),
        ...(engineering && {
            engEngineerUserId: picker(engineering, "engEngineerUserId", lookups.users.filter((user) => user.groups.includes("Engineering")), formatUserName)
        }),
        ...(purchasing && {
            purManagerUserId: picker(
                purchasing,
                "purManagerUserId",
                lookups.users.filter((user) => user.groups.includes("Operations")),
                formatUserName
            )
        }),
        ...(closeout && {
            cloInspectorUserId: picker(
                closeout,
                "cloInspectorUserId",
                lookups.users.filter((user) => user.groups.includes("Quality")),
                formatUserName
            )
        })
    };
}

// == Help switch: shows or hides the hints and the field legend. The choice is remembered.

const HELP_LEGEND_HTML = `
    <h3 class="sr-only" id="form-help-legend-title">Field legend</h3>
    <ul class="rail-legend">
        <li><span class="rail-legend__swatch rail-legend__swatch--required" aria-hidden="true"></span><span><span class="field-marker field-marker--required" aria-hidden="true">*</span> Required: must be filled in</span></li>
        <li><span class="rail-legend__swatch rail-legend__swatch--optional" aria-hidden="true"></span><span><span class="field-marker field-marker--optional">Optional</span> Can be left empty</span></li>
        <li><span class="rail-legend__swatch rail-legend__swatch--readonly" aria-hidden="true"></span><span><span class="field-marker field-marker--readonly">Read-only</span> Filled in by the system</span></li>
    </ul>`;

function readHelpSetting() {
    try {
        return localStorage.getItem(HELP_STORAGE_KEY) !== "off";
    } catch {
        return true; // storage blocked: Help stays on
    }
}

function initFormHelp() {
    const toggle = $("#form-help-toggle");
    if (!toggle) return;
    const stateLabel = $("[data-help-state]");
    const legend = $("[data-help-content]");
    legend.innerHTML = HELP_LEGEND_HTML;
    legend.setAttribute("aria-labelledby", "form-help-legend-title");

    const apply = (enabled) => {
        toggle.checked = enabled;
        stateLabel.textContent = enabled ? "On" : "Off";
        legend.hidden = !enabled;
        form.querySelectorAll("[data-help-text]").forEach((hint) => { hint.hidden = !enabled; });
    };

    toggle.addEventListener("change", () => {
        apply(toggle.checked);
        try {
            localStorage.setItem(HELP_STORAGE_KEY, toggle.checked ? "on" : "off");
        } catch {
            // storage blocked: the switch still works for this page
        }
    });
    apply(readHelpSetting());
}

// == Stage cards

/* Current is editable. Done is read-only; locked and skipped are switched off.
   A card that is not current has nothing to save or send, so its action footer
   (buttons, lock note, save status) is taken out, and its toggle no longer shows it. */
function applyStageState(card, state) {
    setStageCardState(card, state === "upcoming" ? "locked" : state);
    if (state === "current") return;

    if (state === "done") setReadOnly(card);
    else card.querySelectorAll("input, textarea").forEach((input) => { input.disabled = true; });
    removeFooter(card);
}

// Takes a card's action footer out, and out of what its toggle shows
function removeFooter(card) {
    const footer = card.querySelector(".stage-card__footer");
    if (!footer) return;
    footer.hidden = true;
    const toggle = card.querySelector(".stage-card__toggle");
    const controls = toggle.getAttribute("aria-controls").split(" ").filter((part) => part !== footer.id);
    toggle.setAttribute("aria-controls", controls.join(" "));
}

// == Quality's submit button

// Where Quality is sent, as people call it: Engineering, or Purchasing when Engineering is not required
const qualityDestination = () => STAGE_LABEL[stageAfterQuality(form.querySelector('[name="ncrEngineeringRequired"]:checked')?.value === "true")];

// The button names where Quality goes, and follows the Engineering required answer
function setupQualitySubmit() {
    const submit = $("#submit-btn");
    const refresh = () => { submit.textContent = `Send to ${qualityDestination()}`; };
    form.querySelector('[data-name="ncrEngineeringRequired"]').addEventListener("change", refresh);
    refresh();
    return { refresh };
}

// == Saving

// The browser check for one section; Purchasing's rules depend on whether the NCR is WIP
const checkSection = (section, data) => validateSection(section, data, { isWip: formIsWip() });

/* Checks a section in the browser, asks the user to confirm what they are sending
   (js/components/send-confirm.js), then sends it; the server checks it again.
   send(data) resolves to { ok, data } or { ok: false, errors }; onDone(res) runs on success.
   Resolves true once sent, false when it was stopped by an error or Cancel. */
async function sendSection({ section, sendButton, destination, confirmationMessage, send, onDone }) {
    const data = readSection(section);
    const errors = checkSection(section, data);
    if (Object.keys(errors).length) {
        showErrors(form, errors);
        showToast("Check the messages on the form", "error");
        return false;
    }
    clearErrors(form);

    const confirmed = await confirmSend({
        section: SECTION_LABEL[section],
        destination,
        items: summarizeSection(section),
        opener: sendButton,
        message: confirmationMessage
    });
    if (!confirmed) return false;

    sendButton.disabled = true;
    const res = await send(data);
    if (res.ok) {
        clearErrors(form);
        onDone(res);
        return true;
    }
    // Nothing on the form is cleared, so what was typed is kept
    showErrors(form, res.errors ?? {});
    showToast("Check the messages on the form", "error");
    sendButton.disabled = false;
    return false;
}

// Offers a draft kept in this browser: Restore fills it in, Discard deletes it
function showDraftNotice(before, draft, storageId, onRestore) {
    const box = el("div");
    before.before(box);
    const notice = showInlineAlert(box, `You have an unsaved draft from ${formatDateTime(draft.savedAt)}.`, "info");

    const actions = el("div", "notice__actions");
    actions.append(
        button("Restore draft", "btn btn--primary btn--sm", () => { onRestore(); box.remove(); }),
        button("Discard", "btn btn--secondary btn--sm", () => { clearDraft(storageId); box.remove(); })
    );
    notice.querySelector(".notice__body").append(actions);
}

/* New NCR: an empty draft, dated today. The address becomes the draft's own edit
   page (replacing ?new), so a reload or the Back button never makes a second one.
   Resolves like getNcrById: { ok, data: the NCR } or { ok: false, errors }. */
async function createEmptyDraft() {
    const res = await createNcr({ draft: true, ncrQualityDate: today() });
    if (res.ok) {
        id = String(res.data.Id);
        history.replaceState(null, "", ncrEditUrl(id));
    }
    return res;
}

// Draft saves: autosave a moment after typing stops, and the Save draft button
function setupQualityDrafts(ncr, pickers) {
    const statusLine = $("#last-saved");
    const showSaved = (iso) => showSaveStatus(statusLine, SAVE_STATUS.DRAFT_SAVED, `at ${formatDateTime(iso)}`);
    showSaved(ncr.ncrUpdatedAt);

    const autosave = setupAutosave({
        form,
        id,
        watch: sectionRoot("quality"),
        collect: () => readSection("quality"),
        saveRemote: (data) => saveSectionDraft(id, "quality", data),
        onStatus: (status, iso, keptLocally) => {
            if (status === SAVE_STATUS.DRAFT_SAVED) showSaved(iso);
            else showSaveStatus(statusLine, status, keptLocally ? "(kept on this device)" : "");
        }
    });
    $("#save-draft-btn").addEventListener("click", autosave.saveNow);

    // The browser keeps a copy when the server could not be reached. One older than the
    // saved NCR was already overtaken by a later save; a newer one is offered back.
    const draft = readDraft(id);
    if (draft && new Date(draft.savedAt) <= new Date(ncr.ncrUpdatedAt)) {
        clearDraft(id);
    } else if (draft) {
        showDraftNotice(form.querySelector(".stage-card__body"), draft, id, () => {
            fillSection("quality", { ...ncr, ...draft.data }, pickers);
            syncSupplier(pickers);
        });
    }

    return autosave;
}

/* Engineering and Purchasing drafts: autosave a moment after typing stops (quietly), the
   card's Save draft button (with a toast), and a draft kept in this browser, offered back
   only while the section is the current stage. Returns the autosave. */
function setupSectionDrafts(section, stageIndex, ncr, pickers) {
    const root = sectionRoot(section);
    const storageId = `${id}:${section}`;
    const statusLine = $(`#section-${section} .stage-card__status`);
    const label = SECTION_LABEL[section];

    let toastNext = false;
    const autosave = setupAutosave({
        form,
        id,
        storageId,
        watch: root,
        collect: () => readSection(section),
        saveRemote: (data) => saveSectionDraft(id, section, data),
        clearLocalOnRemote: true,
        onStatus: (status, iso, keptLocally) => {
            showSaveStatus(statusLine, status, keptLocally ? "(kept on this device)" : "");
            if (!toastNext) return;
            toastNext = false;
            if (status === SAVE_STATUS.DRAFT_SAVED) showToast(`${label} draft saved`, "success");
            else showToast(keptLocally ? "Could not reach the server. Draft kept on this device" : `Could not save the ${label} draft`, "error");
        }
    });

    $(`#${section}-save-draft-btn`).addEventListener("click", () => {
        toastNext = true;
        autosave.saveNow();
    });

    const draft = readDraft(storageId);
    if (draft && stageState(ncr, stageIndex) === "current") {
        showDraftNotice(root.querySelector(".form-box"), draft, storageId, () => fillSection(section, draft.data, pickers));
    } else if (draft) {
        clearDraft(storageId);
    }

    return autosave;
}

function setupEngineering(ncr, pickers) {
    const autosave = setupSectionDrafts("engineering", 1, ncr, pickers);
    const submit = $("#engineering-submit-btn");

    submit.addEventListener("click", () => {
        sendSection({
            section: "engineering",
            sendButton: submit,
            destination: STAGE_LABEL.Operations,
            send: (data) => submitSection(id, "engineering", data),
            onDone: (res) => {
                autosave.clear();
                window.location.href = ncrDetailsUrl(id, { sent: res.data.ncrStage ?? "Operations" });
            }
        });
    });
}

// Completing Purchasing hands the NCR to Quality for close-out (P3-12)
function setupPurchasing(ncr, pickers) {
    const autosave = setupSectionDrafts("purchasing", 2, ncr, pickers);
    const submit = $("#purchasing-submit-btn");

    submit.addEventListener("click", () => {
        sendSection({
            section: "purchasing",
            sendButton: submit,
            destination: SECTION_LABEL.closeout,
            send: (data) => submitSection(id, "purchasing", data),
            onDone: (res) => {
                autosave.clear();
                window.location.href = ncrDetailsUrl(id, { sent: res.data.ncrStage ?? "Quality Close-out" });
            }
        });
    });
}

/* Completing Close-out closes the NCR. A failed re-inspection also opens a new NCR for
   Quality, so the confirm dialog says so first. The NCR was not sent on to a stage, so the
   details page gets the closed message (no ?sent=). */
function setupCloseout(ncr, pickers) {
    const autosave = setupSectionDrafts("closeout", 3, ncr, pickers);
    const submit = $("#closeout-submit-btn");

    submit.addEventListener("click", () => {
        const failedReinspection = readSection("closeout").cloReinspectAcceptable === false;
        sendSection({
            section: "closeout",
            sendButton: submit,
            destination: CLOSEOUT_DESTINATION,
            confirmationMessage: failedReinspection ? `This closes ${ncrLabel(ncr)} and opens a new NCR for Quality.` : undefined,
            send: (data) => submitSection(id, "closeout", data),
            onDone: (res) => {
                autosave.clear();
                const replacementNumber = res.data.replacement?.ncrNumber;
                showToastNextPage(replacementNumber
                    ? `${ncrLabel(ncr)} closed. Quality has been told to start NCR ${replacementNumber}`
                    : `${ncrLabel(ncr)} closed`);
                window.location.href = ncrDetailsUrl(id);
            }
        });
    });
}

// Delete draft: only for the person who created the NCR, and only while it is a draft. The server checks both again.
function setupDeleteDraft(ncr, user, autosave) {
    const deleteButton = $("#delete-draft-btn");
    if (!ncr.ncrIsDraft || user?.Id !== ncr.ncrCreatedByUserId) return;
    deleteButton.hidden = false;

    deleteButton.addEventListener("click", async () => {
        const result = await confirmDeleteDraft(ncr, { opener: deleteButton });
        if (result.cancelled) return;
        if (!result.ok) {
            showToast(result.message, "error");
            return;
        }
        autosave.clear();
        clearDraft(`${id}:engineering`);
        clearDraft(`${id}:purchasing`);
        clearDraft(`${id}:closeout`);
        showToastNextPage(`Draft ${ncrLabel(ncr)} deleted`);
        window.location.replace(HOME_PATH);
    });
}

/* The section that is this user's to send, or null: Quality while it is current; Engineering,
   Purchasing or Close-out while it is current, for that stage's groups and Administrators */
function mySection(ncr, user) {
    if (stageState(ncr, 0) === "current") return "quality";
    if (stageState(ncr, 1) === "current" && hasRole(user, ["Engineering", "Administrator"])) return "engineering";
    if (stageState(ncr, 2) === "current" && hasRole(user, PURCHASING_ROLES)) return "purchasing";
    if (stageState(ncr, 3) === "current" && hasRole(user, CLOSEOUT_ROLES)) return "closeout";
    return null;
}

// Where each section is sent, as the checklist names it
const SECTION_DESTINATION = {
    quality: qualityDestination,
    engineering: () => STAGE_LABEL.Operations,
    purchasing: () => SECTION_LABEL.closeout,
    closeout: () => CLOSEOUT_DESTINATION
};

/* Before you send: for the section that is this user's to send (mySection).
   It runs the same check as that section's Send button. */
function setupChecklist(section) {
    if (!section) return;

    initSendChecklist({
        card: $("#rail-checklist"),
        form,
        watch: sectionRoot(section),
        check: () => checkSection(section, readSection(section)),
        labels: Object.fromEntries(SECTION_FIELDS[section].map((field) => [field.name, field.label])),
        destination: SECTION_DESTINATION[section]
    });
}

// == Demo mode only (issue #522): Good / Bad quick fill in the floating demo bar

/* Fills a section the way loading a saved NCR does (fillSection), then tells the form's
   listeners (supplier rule, Send button text, autosave, checklist) as if a person had typed it */
function quickFill(section, record, pickers) {
    const values = { ...record };
    // The NCR number is the server's: keep the one on screen
    for (const field of SECTION_FIELDS[section].filter((f) => f.readonly)) values[field.name] = form.elements[field.name].value;
    // A WIP NCR has no supplier return: leave that box empty
    if (section === "purchasing" && formIsWip()) {
        for (const field of PURCHASING_FIELDS.filter((f) => f.group === "return")) delete values[field.name];
    }

    fillSection(section, values, pickers);
    clearErrors(form);
    const root = sectionRoot(section);
    root.querySelectorAll("input:checked").forEach((input) => input.dispatchEvent(new Event("change", { bubbles: true })));
    root.dispatchEvent(new Event("input", { bubbles: true }));
}

async function setupQuickFill(section, lookups, pickers) {
    if (!section || !(await isDemoMode())) return;
    const { addQuickFill } = await import("../components/demo-tools.js");
    addQuickFill({ section, label: SECTION_LABEL[section], lookups, fill: (record) => quickFill(section, record, pickers) });
}

// == The edit page's NCR: header, stepper, rail and card states

function showNcr(ncr, user) {
    const title = `Edit ${ncrLabel(ncr)}`;
    $("#edit-heading").textContent = title;
    document.title = `${title} | Fire-NCR`;
    const breadcrumb = $("#breadcrumb-number");
    breadcrumb.textContent = ncrLabel(ncr);
    breadcrumb.href = ncrDetailsUrl(id);
    // A draft has nothing to show on a details page yet, so its Cancel goes back to the log
    $("#cancel-link").href = ncr.ncrIsDraft ? HOME_PATH : ncrDetailsUrl(id);
    $("#engineering-cancel-link").href = ncrDetailsUrl(id);
    $("#purchasing-cancel-link").href = ncrDetailsUrl(id);
    $("#closeout-cancel-link").href = ncrDetailsUrl(id);

    renderHeaderChips(ncr);
    renderHeaderMeta(ncr);
    const qualityState = stageState(ncr, 0);
    const engineeringState = stageState(ncr, 1);
    const purchasingState = stageState(ncr, 2);
    const closeoutState = stageState(ncr, 3);
    const purchasingCard = $("#section-purchasing");
    const closeoutCard = $("#section-closeout");

    // A WIP NCR has no supplier: its supplier-only boxes give way to one line saying why
    const wip = isWip(ncr);
    purchasingCard.querySelectorAll("[data-supplier-only]").forEach((box) => { box.hidden = wip; });
    purchasingCard.querySelector("[data-wip-note]").hidden = !wip;

    // A stage not reached yet has nothing to show, so its card and stepper link are left out
    // (and Collapse all while only Quality is there)
    const notReached = (state) => state === "upcoming" || state === "unreached";
    const engineeringUpcoming = engineeringState === "upcoming";

    $("#section-engineering").hidden = engineeringUpcoming;
    purchasingCard.hidden = notReached(purchasingState);
    closeoutCard.hidden = notReached(closeoutState);
    $("[data-collapse-all]").hidden = engineeringUpcoming;

    const stageStates = [qualityState, engineeringState, purchasingState, closeoutState];
    const visibleStageLinks = Object.fromEntries(Object.entries(STAGE_CARD_IDS)
        .filter(([index]) => !(Number(index) === 1 ? engineeringUpcoming : notReached(stageStates[index]))));

    renderStepper($("#stage-tracker"), ncr, visibleStageLinks);
    renderSummary($("#rail-summary"), ncr);
    renderActivity($("#rail-activity-card"), ncr);

    applyStageState($("#section-quality"), qualityState);
    applyStageState($("#section-engineering"), engineeringState);
    applyStageState(purchasingCard, purchasingState);
    applyStageState(closeoutCard, closeoutState);
    // Only Purchasing roles fill in Purchasing, and only Quality (or an Administrator) fills in Close-out:
    // everyone else sees the current card read-only, with no buttons
    for (const [card, state, roles] of [[purchasingCard, purchasingState, PURCHASING_ROLES], [closeoutCard, closeoutState, CLOSEOUT_ROLES]]) {
        if (state === "current" && !hasRole(user, roles)) {
            setReadOnly(card);
            removeFooter(card);
        }
    }

    if (engineeringState === "skipped") markStageCardSkipped($("#section-engineering"), SKIPPED_ENGINEERING_TEXT);

    // Finished stages start minimized so the current stage is easier to work in
    if (qualityState === "done") {
        minimizeStageCard($("#section-quality"), {
            items: [ncrLabel(ncr), ncr.supplier?.supName ?? "WIP (no supplier)", ncr.ncrPOProductionNo ? `PO ${ncr.ncrPOProductionNo}` : "No PO"],
            openText: "Hide Quality",
            closedText: "Show Quality"
        });
    }

    // Engineering is minimized while Purchasing or Close-out is the current stage
    if (engineeringState === "done" && (purchasingState === "current" || closeoutState === "current")) {
        minimizeStageCard($("#section-engineering"), {
            items: [
                ncr.engineering?.engDisposition ?? "Engineering complete",
                ncr.engineering?.engineerUser ? formatUserName(ncr.engineering.engineerUser) : "",
                ncr.engineering?.engDate ? formatDate(ncr.engineering.engDate) : ""
            ],
            openText: "Hide Engineering",
            closedText: "Show Engineering"
        });
    }

    // Purchasing is minimized while Close-out is the current stage
    if (closeoutState === "current") {
        minimizeStageCard(purchasingCard, {
            items: [
                ncr.purchasing?.purDecision ?? "Purchasing complete",
                ncr.purchasing?.managerUser ? formatUserName(ncr.purchasing.managerUser) : "",
                ncr.purchasing?.purDate ? formatDate(ncr.purchasing.purDate) : ""
            ],
            openText: "Hide Purchasing",
            closedText: "Show Purchasing"
        });
    }
}

// == Start

async function init() {
    const stageCards = [...form.querySelectorAll(".stage-card")];
    stageCards.forEach(initStageCardToggle);
    initCollapseAll($("[data-collapse-all]"), stageCards);
    initJumpLinks($("#stage-tracker"));

    buildForm();
    initFormHelp();
    const qualitySubmit = setupQualitySubmit();
    const submit = $("#submit-btn");
    submit.disabled = true; // off until the lists and the NCR are in the form

    // The pickers need the lookups before the NCR can be shown in them
    const loadNcr = id ? getNcrById(id) : params.has("new") ? createEmptyDraft() : null;
    const [lookups, ncrResult, user] = await Promise.all([getLookups(), loadNcr, getCurrentUser()]);
    // if (!ncrResult) {
    //     showFormError(form, "No NCR was chosen. Open one from the NCR log, or choose New NCR.");
    //     return;
    // }
    // if (!ncrResult.ok) {
    //     showFormError(form, errorText(ncrResult, "NCR not found."));
    //     return;
    // }
    // if (!lookups.ok) {
    //     showFormError(form, "The supplier, product and user lists could not be loaded.");
    //     return;
    // }

    const ncr = ncrResult.data;
    const pickers = setupPickers(lookups.data);

    fillSection("quality", ncr, pickers);
    fillSection("engineering", ncr.engineering ?? {}, pickers);
    fillSection("purchasing", ncr.purchasing ?? {}, pickers);
    fillSection("closeout", ncr.closeout ?? {}, pickers);
    if (!form.elements.engDate.value) form.elements.engDate.value = today();
    if (!form.elements.cloInspectDate.value) form.elements.cloInspectDate.value = today();
    showNcr(ncr, user);

    form.querySelector('[data-name="ncrProcessType"]').addEventListener("change", () => syncSupplier(pickers));
    syncSupplier(pickers);
    qualitySubmit.refresh();

    const autosave = setupQualityDrafts(ncr, pickers);
    setupDeleteDraft(ncr, user, autosave);
    setupEngineering(ncr, pickers);
    const section = mySection(ncr, user);
    setupChecklist(section);
    setupPurchasing(ncr, pickers);
    setupCloseout(ncr, pickers);
    setupQuickFill(section, lookups.data, pickers);

    // Send Quality on to the next stage. sendSection checks every Quality field first,
    // and the server checks them all again.
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        autosave.cancel(); // a waiting autosave must not race the send
        sendSection({
            section: "quality",
            sendButton: submit,
            destination: qualityDestination(),
            send: (data) => submitSection(id, "quality", data),
            onDone: (res) => {
                autosave.clear();
                // A toast here would vanish with the page, so the details page shows it
                window.location.href = ncrDetailsUrl(id, { sent: res.data.ncrStage ?? "" });
            }
        });
    });
    submit.disabled = false;

    // Back from the details page, the browser can restore this page as it was left,
    // with the Send button still switched off from the last send
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) form.querySelectorAll(".stage-card__footer .btn--primary").forEach((sendButton) => { sendButton.disabled = false; });
    });
}

showPendingToast();
init();
