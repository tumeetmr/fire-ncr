// NCR details page: the header card and its actions, the stepper, and the
// Form, Files, Activity and Report tabs for one NCR (?id=).
import { getNcrById, closeNcr, cancelNcr } from "../services/ncr-service.js";
import { getCurrentUser } from "../services/auth-service.js";
import { hasRole } from "../services/access.js";
import { showToast, showToastNextPage, showPendingToast } from "../components/notifications.js";
import { formatDate, formatDateTime, formatDuration, formatUserName, yesNo, productLabel, supplierLabel, ncrLabel } from "../utils/formatters.js";
import { el, errorText } from "../utils/dom.js";
import { idFromUrl, ncrDetailsUrl, ncrEditUrl, ncrReportUrl } from "../utils/paths.js";
import { stageState, isClosedEarly, renderStepper } from "../components/ncr-stages.js";
import { daysOpen, isWip, STAGE_LABEL } from "../utils/workflow.js";
import { ENGINEERING_FIELDS, PURCHASING_FIELDS, PURCHASING_GROUPS, CLOSEOUT_FIELDS } from "../utils/ncr-fields.js";
import { renderSectionFacts } from "../components/section-facts.js";
import { renderHeaderChips, renderHeaderMeta } from "../components/ncr-header.js";
import { setStageCardState, markStageCardSkipped, SKIPPED_ENGINEERING_TEXT, initStageCardToggle, initJumpLinks, initCollapseAll } from "../components/stage-card.js";
import { renderSummary, setSummaryFiles, renderActivity } from "../components/rail-cards.js";
import { initTabs } from "../components/tabs.js";
import { initMenu } from "../components/menu.js";
import { initAttachmentsPanel } from "../components/attachments-panel.js";
import { renderReport } from "../components/report-pages.js";
import { initReportPreviews } from "../components/report-preview.js";
import { createNcrAttachmentService } from "../services/attachment-service.js";
import { openModal, closeModal } from "../components/modal.js";

const id = idFromUrl();
const params = new URLSearchParams(window.location.search);

const $ = (selector) => document.querySelector(selector);

const page = {
    heading: $("#ncr-number"),
    breadcrumb: $("#breadcrumb-number"),
    status: $("#ncr-status"),
    loading: $("#loading-message"),
    error: $("#error-message"),
    tracker: $("#stage-tracker"),
    replacement: $("#ncr-replacement"),
    cancelReason: $("#ncr-cancel-reason"),
    qualityCard: $("#stage-card"),
    qualityData: $("#quality-data"),
    engineeringData: $("#engineering-data"),
    engineeringStatus: $("#engineering-status"),
    engineeringCard: $("#engineering-stage-card"),
    engineeringEmpty: $("#engineering-empty"),
    engineeringActions: $("#engineering-actions"),
    engineeringLink: $("#engineering-edit-link"),
    purchasingData: $("#purchasing-data"),
    purchasingStatus: $("#purchasing-status"),
    purchasingCard: $("#purchasing-stage-card"),
    purchasingEmpty: $("#purchasing-empty"),
    purchasingActions: $("#purchasing-actions"),
    purchasingLink: $("#purchasing-edit-link"),
    closeoutData: $("#closeout-data"),
    closeoutStatus: $("#closeout-status"),
    closeoutEmpty: $("#closeout-empty"),
    closeoutActions: $("#closeout-actions"),
    closeoutLink: $("#closeout-edit-link"),
    filesCount: $("[data-files-count]"),
    summary: $("#rail-summary")
};

// The number of files, once the Files tab has loaded them (shown on the tab and in At a glance)
let filesCount = null;
// The NCR and its saved attachments, for the report. Either can load first.
let reportNcr = null;
let reportFiles = [];

function showReport() {
    if (reportNcr) renderReport($("#panel-report [data-report-content]"), reportNcr, reportFiles);
}

// Selects a tab (form, files, activity, report) and moves focus to it, as a click on it would
function openTab(name) {
    const tab = document.getElementById(`tab-${name}`);
    tab.click();
    tab.focus();
}

const actions = {
    edit: $("#edit-link"),
    close: $("#close-ncr-btn"),
    closeReplace: $("#close-replace-ncr-btn"),
    cancel: $("#cancel-ncr-btn"),
    more: initMenu($("#ncr-more")),
    moreButton: $("#ncr-more [data-menu-trigger]")
};

// The stepper's steps jump to their cards
const STAGE_CARD_IDS = { 0: "stage-card", 1: "engineering-stage-card", 2: "purchasing-stage-card", 3: "closeout-stage-card" };

// What the Engineering card says when it has no Engineering record to show
const ENGINEERING_EMPTY_TEXT = {
    "Not Started": "Engineering has not started yet.",
    "Not Completed": "This NCR was closed before Engineering was done."
};

const ENGINEERING_STATUS_CHIPS = {
    "Not Required": "chip--grey",
    "Not Started": "chip--grey",
    "Not Completed": "chip--grey",
    "Draft": "chip--amber",
    "Complete": "chip--green"
};

function showError(message) {
    page.loading.hidden = true;
    page.status.textContent = "Unavailable";
    page.status.className = "chip chip--grey";
    page.error.textContent = message;
    page.error.hidden = false;
}

// One label and value row in a key-value list
function addRow(list, label, value) {
    const row = el("div", "kv__row");
    row.append(el("dt", "", label), el("dd", "", value === null || value === undefined || value === "" ? "Not provided" : String(value)));
    list.append(row);
}

function qualityRows(ncr) {
    return [
        ["NCR number", ncr.ncrNumber],
        ["Process type", ncr.ncrProcessType],
        ["Supplier", supplierLabel(ncr)],
        ["Item", productLabel(ncr.product)],
        ["PO / Production number", ncr.ncrPOProductionNo],
        ["Sales order number", ncr.ncrSalesOrderNo],
        ["Quantity received", ncr.ncrQuantityReceived],
        ["Quantity defective", ncr.ncrQuantityDefective],
        ["Defect description", ncr.ncrDefectDescription],
        ["Item marked nonconforming", yesNo(ncr.ncrItemMarked)],
        ["Engineering required", yesNo(ncr.ncrEngineeringRequired)],
        ["Quality Representative", formatUserName(ncr.qualityUser)],
        ["Date", formatDate(ncr.ncrQualityDate)],
        ["ISO document", ncr.isoDocument?.isoDocumentNo]
    ];
}

function engineeringStatus(ncr) {
    const eng = ncr.engineering;
    if (!ncr.ncrEngineeringRequired) return "Not Required";
    if (isClosedEarly(ncr) && !eng) return "Not Completed";
    if (ncr.ncrStage === "Engineering" && ncr.ncrStatus !== "Closed") return eng ? "Draft" : "Not Started";
    if (ncr.ncrStage === "Quality" || !eng) return "Not Started";
    return "Complete";
}

// The Engineering card: its fields, or one sentence saying why there are none.
// Skipped (not required) looks like the stepper's skipped step: dashed, a dash for the number, nothing to open.
function showEngineering(ncr) {
    const status = engineeringStatus(ncr);
    page.engineeringStatus.textContent = status;
    page.engineeringStatus.className = `chip ${ENGINEERING_STATUS_CHIPS[status]}`;

    if (status === "Not Required") {
        markStageCardSkipped(page.engineeringCard, SKIPPED_ENGINEERING_TEXT);
        return;
    }
    if (ncr.engineering) {
        page.engineeringData.replaceChildren(renderSectionFacts(ENGINEERING_FIELDS, ncr.engineering));
    } else {
        page.engineeringEmpty.textContent = ENGINEERING_EMPTY_TEXT[status] ?? "";
        page.engineeringEmpty.hidden = false;
        page.engineeringData.hidden = true;
    }
}

// The chip colour for each Purchasing and Close-out status
const SECTION_STATUS_CHIPS = {
    "Not Started": "chip--grey",
    "Not Completed": "chip--grey",
    "Draft": "chip--amber",
    "Complete": "chip--green"
};

function purchasingStatus(ncr) {
    if (ncr.ncrStatus === "Closed") return ncr.ncrPurchasingComplete ? "Complete" : "Not Completed";
    if (ncr.ncrStage === "Operations" && !ncr.ncrIsDraft) return ncr.purchasing ? "Draft" : "Not Started";
    return "Not Started";
}

// The Purchasing card: every field read-only, or one sentence saying why there are none.
// A WIP NCR has no supplier, so it leaves out the Supplier return box.
function showPurchasing(ncr) {
    const status = purchasingStatus(ncr);
    page.purchasingStatus.textContent = status;
    page.purchasingStatus.className = `chip ${SECTION_STATUS_CHIPS[status]}`;

    if (ncr.purchasing) {
        const hidden = new Set(PURCHASING_GROUPS.filter((group) => group.supplierOnly && isWip(ncr)).map((group) => group.key));
        const fields = PURCHASING_FIELDS.filter((field) => !hidden.has(field.group));
        page.purchasingData.replaceChildren(renderSectionFacts(fields, ncr.purchasing));
    } else {
        page.purchasingEmpty.textContent = status === "Not Completed"
            ? "This NCR was closed before Purchasing was done."
            : "Purchasing has not started yet.";
        page.purchasingEmpty.hidden = false;
        page.purchasingData.hidden = true;
    }
}

function closeoutStatus(ncr) {
    if (ncr.ncrStatus === "Closed") return ncr.ncrCloseoutComplete ? "Complete" : "Not Completed";
    if (ncr.ncrStage === "Quality Close-out" && !ncr.ncrIsDraft) return ncr.closeout ? "Draft" : "Not Started";
    return "Not Started";
}

// The Close-out card: the re-inspection read-only, or one sentence saying why there is none
function showCloseout(ncr) {
    const status = closeoutStatus(ncr);
    page.closeoutStatus.textContent = status;
    page.closeoutStatus.className = `chip ${SECTION_STATUS_CHIPS[status]}`;

    if (ncr.closeout) {
        page.closeoutData.replaceChildren(renderSectionFacts(CLOSEOUT_FIELDS, ncr.closeout));
    } else {
        page.closeoutEmpty.textContent = status === "Not Completed"
            ? "This NCR was closed before Close-out was done."
            : "Close-out has not started yet.";
        page.closeoutEmpty.hidden = false;
        page.closeoutData.hidden = true;
    }
}

// == Activity tab

function showHistory(ncr, events) {
    const list = $("#history-list");
    $("#history-empty").hidden = events.length > 0;

    $("#history-duration").textContent = `Time open: ${formatDuration(daysOpen(ncr))}`;

    // Newest first
    list.replaceChildren(...[...events].reverse().map((event) => {
        const item = el("li", "history-item");
        item.append(
            el("p", "history-timestamp", formatDateTime(event.hstTimestamp)),
            el("p", "history-user", formatUserName(event.user)),
            el("p", "history-action", event.hstAction || "Change recorded")
        );
        if (event.hstFromStage || event.hstToStage) item.append(el("p", "history-change", `Stage: ${event.hstFromStage || "—"} → ${event.hstToStage || "—"}`));
        if (event.hstFromStatus || event.hstToStatus) item.append(el("p", "history-change", `Status: ${event.hstFromStatus || "—"} → ${event.hstToStatus || "—"}`));
        return item;
    }));
}

// == Header

function showLinkedNcr(ncr) {
    const linked = ncr.replacement
        ? { label: "Replaced by", ncr: ncr.replacement }
        : ncr.replaces ? { label: "Replaces", ncr: ncr.replaces } : null;
    if (!linked) return;

    const link = el("a", "mono", linked.ncr.ncrNumber);
    link.href = ncrDetailsUrl(linked.ncr.Id);
    page.replacement.replaceChildren(`${linked.label} `, link);
    page.replacement.hidden = false;
}

// Each action shows only where it can work. Hiding is for a good experience: the server checks again.
function showActions(ncr, user) {
    const open = ncr.ncrStatus !== "Closed";
    const submitted = open && !ncr.ncrIsDraft;

    actions.edit.href = ncrEditUrl(ncr.Id);
    actions.edit.hidden = !open;
    actions.close.hidden = !submitted;
    actions.closeReplace.hidden = !submitted;
    actions.cancel.hidden = !(submitted && hasRole(user, ["Administrator"]));
    actions.more.refresh();

    if (hasRole(user, ["Engineering", "Administrator"]) && ncr.ncrEngineeringRequired && ncr.ncrStage === "Engineering" && open) {
        page.engineeringLink.href = ncrEditUrl(ncr.Id);
        page.engineeringLink.textContent = ncr.engineering ? "Continue Engineering" : "Start Engineering";
        page.engineeringActions.hidden = false;
    }

    // The whole footer is gated here so other groups never see an empty bar (the link's data-roles matches)
    if (hasRole(user, ["Operations", "Procurement", "Administrator"]) && open && !ncr.ncrIsDraft && ncr.ncrStage === "Operations") {
        page.purchasingLink.href = ncrEditUrl(ncr.Id);
        page.purchasingLink.textContent = ncr.purchasing ? "Continue Purchasing" : "Start Purchasing";
        page.purchasingActions.hidden = false;
    }

    if (hasRole(user, ["Quality", "Administrator"]) && open && !ncr.ncrIsDraft && ncr.ncrStage === "Quality Close-out") {
        page.closeoutLink.href = ncrEditUrl(ncr.Id);
        page.closeoutLink.textContent = ncr.closeout ? "Continue Close-out" : "Start Close-out";
        page.closeoutActions.hidden = false;
    }
}

// The form adds ?sent=<stage> after sending a section on; show it once, then drop it from the address
function showArrivalToast(ncr) {
    const sentTo = params.get("sent");
    if (!sentTo) return;
    showToast(`${ncrLabel(ncr)} sent to ${STAGE_LABEL[sentTo] ?? sentTo}`, "success");
    params.delete("sent");
    history.replaceState(null, "", `?${params}`);
}

function render(ncr, user) {
    const events = Array.isArray(ncr.history) ? ncr.history : [];

    page.heading.textContent = ncrLabel(ncr);
    page.breadcrumb.textContent = ncrLabel(ncr);
    document.title = `${ncrLabel(ncr)} | Fire-NCR`;
    renderHeaderChips(ncr);
    renderHeaderMeta(ncr);
    showLinkedNcr(ncr);
    // A cancelled NCR shows the Administrator's full reason (the history keeps a shortened copy)
    if (ncr.displayStatus === "Cancelled" && ncr.ncrCancelReason) {
        page.cancelReason.textContent = `Cancelled: ${ncr.ncrCancelReason}`;
        page.cancelReason.hidden = false;
    }

    renderStepper(page.tracker, ncr, STAGE_CARD_IDS);
    renderSummary(page.summary, ncr);
    setSummaryFiles(page.summary, filesCount, () => openTab("files"));
    renderActivity($("#rail-activity-card"), ncr, () => openTab("activity"));

    // Form tab
    setStageCardState(page.qualityCard, stageState(ncr, 0) === "done" ? "done" : "current");
    for (const [label, value] of qualityRows(ncr)) addRow(page.qualityData, label, value);
    showEngineering(ncr);
    showPurchasing(ncr);
    showCloseout(ncr);

    showHistory(ncr, events);

    // Report tab
    reportNcr = ncr;
    showReport();
    $("#open-report-link").href = ncrReportUrl(ncr.Id);

    showActions(ncr, user);
    page.loading.hidden = true;
    showArrivalToast(ncr);
}

async function loadNcr() {
    if (!id) {
        showError("A valid NCR ID was not provided in the URL.");
        return null;
    }
    const [result, user] = await Promise.all([getNcrById(id), getCurrentUser().catch(() => null)]);
    if (!result.ok || !result.data) {
        showError(errorText(result, "The NCR could not be loaded."));
        return null;
    }
    render(result.data, user);
    return result.data;
}

// == Close NCR, and Close and start a new NCR

const closeDialog = {
    modal: $("#close-ncr-modal"),
    form: $("#close-ncr-form"),
    reason: $("#close-ncr-reason"),
    error: $("#close-ncr-error"),
    confirm: $("#confirm-close-ncr-btn")
};

const CLOSE_MODES = {
    close: {
        replace: false,
        title: "Close NCR",
        description: "Are you sure you want to close this NCR?",
        confirm: "Close NCR"
    },
    replace: {
        replace: true,
        title: "Close and start a new NCR",
        description: "This closes the NCR and starts a new one with its Quality information.",
        confirm: "Close and start new"
    }
};

function openCloseModal(mode, opener) {
    $("#close-ncr-modal-title").textContent = mode.title;
    $("#close-ncr-modal-description").textContent = mode.description;
    closeDialog.confirm.textContent = mode.confirm;
    closeDialog.form.dataset.replace = String(mode.replace);
    closeDialog.reason.value = "";
    closeDialog.error.hidden = true;
    openModal(closeDialog.modal, { opener });
}

actions.close.addEventListener("click", () => openCloseModal(CLOSE_MODES.close, actions.close));
// A menu item is hidden once the menu closes, so focus goes back to the More button
actions.closeReplace.addEventListener("click", () => openCloseModal(CLOSE_MODES.replace, actions.moreButton));

closeDialog.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const replace = closeDialog.form.dataset.replace === "true";
    closeDialog.error.hidden = true;
    closeDialog.confirm.disabled = true;

    const result = await closeNcr(id, { replace, reason: closeDialog.reason.value.trim() });
    closeDialog.confirm.disabled = false;
    if (!result.ok) {
        // A toast would sit behind the open dialog, so the problem shows inside it
        closeDialog.error.textContent = errorText(result, "The NCR could not be closed.");
        closeDialog.error.hidden = false;
        return;
    }

    closeModal();
    const replacement = replace ? result.data.replacement : null;
    const closed = `${page.heading.textContent} closed`;
    showToastNextPage(replacement?.ncrNumber ? `${closed}. Now fill in NCR ${replacement.ncrNumber}` : closed);
    if (replacement) window.location.href = ncrEditUrl(replacement.Id);
    else window.location.reload();
});

// == Cancel this NCR (Administrators only)

const cancelDialog = {
    modal: $("#cancel-ncr-modal"),
    form: $("#cancel-ncr-form"),
    field: $("#cancel-ncr-field"),
    reason: $("#cancel-ncr-reason"),
    error: $("#cancel-ncr-error"),
    confirm: $("#confirm-cancel-ncr-btn")
};
const CANCEL_HELP_ID = "f-cancel-reason-help";

// onReason marks the Reason box as the cause and moves focus to it
function showCancelError(message, onReason = false) {
    cancelDialog.error.textContent = message;
    cancelDialog.error.hidden = false;
    cancelDialog.field.classList.toggle("has-error", onReason);
    if (!onReason) return;
    cancelDialog.reason.setAttribute("aria-invalid", "true");
    cancelDialog.reason.setAttribute("aria-describedby", `${CANCEL_HELP_ID} ${cancelDialog.error.id}`);
    cancelDialog.reason.focus();
}

function clearCancelError() {
    cancelDialog.error.hidden = true;
    cancelDialog.field.classList.remove("has-error");
    cancelDialog.reason.removeAttribute("aria-invalid");
    cancelDialog.reason.setAttribute("aria-describedby", CANCEL_HELP_ID);
}

// The limits are the textarea's own minlength and maxlength, which match the server
function cancelReasonProblem(reason) {
    const { minLength, maxLength } = cancelDialog.reason;
    if (!reason) return "Enter the reason for cancelling";
    if (reason.length < minLength) return `Must be at least ${minLength} characters`;
    if (reason.length > maxLength) return `Must be ${maxLength} characters or fewer`;
    return null;
}

actions.cancel.addEventListener("click", () => {
    cancelDialog.reason.value = "";
    clearCancelError();
    openModal(cancelDialog.modal, { opener: actions.moreButton });
});

cancelDialog.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const reason = cancelDialog.reason.value.trim();
    const problem = cancelReasonProblem(reason);
    if (problem) {
        showCancelError(problem, true);
        return;
    }

    clearCancelError();
    cancelDialog.confirm.disabled = true;
    const result = await cancelNcr(id, { reason });
    cancelDialog.confirm.disabled = false;
    if (!result.ok) {
        if (result.errors?.reason) showCancelError(result.errors.reason, true);
        else showCancelError(errorText(result, "The NCR could not be cancelled."));
        return;
    }

    closeModal();
    showToastNextPage(`${page.heading.textContent} cancelled`);
    window.location.reload();
});

// == Start

showPendingToast();
initTabs();
initReportPreviews();

const stageCards = document.querySelectorAll(".stage-card");
stageCards.forEach(initStageCardToggle);
initJumpLinks(page.tracker);
initCollapseAll($("[data-collapse-all]"), stageCards);

// The Files tab loads its own list; a bad address starts nothing
document.addEventListener("attachmentscount", (event) => {
    filesCount = event.detail.count;
    page.filesCount.textContent = filesCount ?? "";
    // This also runs on every step of an upload, so the report is only built again when a file came or went
    const files = event.detail.attachments;
    if (files.map((file) => file.Id).join() !== reportFiles.map((file) => file.Id).join()) {
        reportFiles = files;
        showReport();
    }
    // Before the NCR has loaded the summary is still empty; render() adds the row then
    if (page.summary.children.length) setSummaryFiles(page.summary, filesCount, () => openTab("files"));
});
const attachments = id
    ? initAttachmentsPanel($("[data-attachments-panel]"), { service: createNcrAttachmentService(id) })
    : null;

loadNcr().then((ncr) => {
    // A Closed NCR's attachments cannot be changed
    if (ncr) attachments?.setReadOnly(ncr.ncrStatus === "Closed");
});
