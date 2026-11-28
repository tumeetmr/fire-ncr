import { getNcrById, closeNcr, cancelNcr } from "../services/ncr-service.js";
import { getCurrentUser } from "../services/auth-service.js";
import { hasRole } from "../services/access.js";
import { showToast, showToastNextPage, showPendingToast } from "../components/notifications.js";
import { formatDate, formatUserName, formatDateTime, formatDuration, daysBetween } from "../utils/formatters.js";
import { stageState, isClosedEarly, renderStepper, renderRouting } from "../components/ncr-stages.js";
import { renderHeaderChips, renderHeaderMeta } from "../components/ncr-header.js";
import { setStageCardState, initStageCardToggle, initJumpLinks, initCollapseAll } from "../components/stage-card.js";
import { showRecentActivity } from "../components/rail-activity.js";
import { initTabs } from "../components/tabs.js";
import { initAttachmentsPanel } from "../components/attachments-panel.js";
import { createNcrAttachmentService } from "../services/attachment-service.js";
import { openModal, closeModal } from "../components/modal.js";

// Get the NCR ID from the URL (example: ncr-details.html?id=5)
const params = new URLSearchParams(window.location.search);
const id = params.get("id");

// The create page adds created=1 after a new NCR is saved
const justCreated = params.has("created");

// The Engineering form adds engineeringSubmitted=1 after successful submission.
const engineeringJustSubmitted = params.has("engineeringSubmitted");

// The Quality form adds qualitySubmitted=<next stage> after Save to Engineering/Purchasing
const qualitySubmittedStage = params.get("qualitySubmitted");

// Get the HTML elements that we need to update
const numberElement = document.querySelector("#ncr-number");
const breadcrumbElement = document.querySelector("#breadcrumb-number");
const statusElement = document.querySelector("#ncr-status");
const stageCard = document.querySelector("#stage-card");
const loadingElement = document.querySelector("#loading-message");
const errorElement = document.querySelector("#error-message");
const qualityElement = document.querySelector("#quality-data");
const engineeringElement = document.querySelector("#engineering-data");
const engineeringStatusElement = document.querySelector("#engineering-status");
const engineeringActions = document.querySelector("#engineering-actions");
const engineeringEditLink = document.querySelector("#engineering-edit-link");
const qualityTabStatus = document.querySelector('[data-jump-status="quality"]');
const engineeringTabStatus = document.querySelector('[data-jump-status="engineering"]');
const editLink = document.querySelector("#edit-link");
const closeNcrButton = document.querySelector("#close-ncr-btn");
const closeReplaceNcrButton = document.querySelector("#close-replace-ncr-btn");
// Elements for the close NCR confirmation modal
const closeNcrModal = document.querySelector("#close-ncr-modal");
const closeNcrForm = document.querySelector("#close-ncr-form");
const closeNcrReason = document.querySelector("#close-ncr-reason");
const closeNcrError = document.querySelector("#close-ncr-error");
const replacementElement = document.querySelector("#ncr-replacement");
const confirmCloseNcrButton = document.querySelector("#confirm-close-ncr-btn");
const trackerElement = document.querySelector("#stage-tracker");
// Elements for cancelling an NCR (Administrators only)
const cancelNcrButton = document.querySelector("#cancel-ncr-btn");
const cancelNcrModal = document.querySelector("#cancel-ncr-modal");
const cancelNcrForm = document.querySelector("#cancel-ncr-form");
const cancelNcrField = document.querySelector("#cancel-ncr-field");
const cancelNcrReason = document.querySelector("#cancel-ncr-reason");
const cancelNcrError = document.querySelector("#cancel-ncr-error");
const confirmCancelNcrButton = document.querySelector("#confirm-cancel-ncr-btn");
const cancelReasonElement = document.querySelector("#ncr-cancel-reason");
// Same limits as POST /api/ncrs/:id/cancel (server/routes/ncrs.js)
const MIN_CANCEL_REASON = 10;
const MAX_CANCEL_REASON = 500;

// The NCR number, kept for the toast after cancelling
let loadedNcrNumber = "";

// Chip colour for each Engineering status
const ENGINEERING_STATUS_CHIPS = {
    "Not Started": "chip--grey",
    "Not Completed": "chip--grey",
    "Draft": "chip--amber",
    "Complete": "chip--green",
    "Not Required": "chip--grey"
};

// Get the HTML elements used to display the NCR history
const historyDurationElement = document.querySelector("#history-duration");
const historyEmptyElement = document.querySelector("#history-empty");
const historyListElement = document.querySelector("#history-list");

// Show a 1 / 0 database flag as Yes or No
function yesNo(value) {
    if (value === null || value === undefined) return null;
    return Number(value) === 1 ? "Yes" : "No";
}

// Get the status text shown on each Jump to button
function getTabStatus(state) {
    if (state === "done") return "Done";
    if (state === "current") return "Current";
    if (state === "skipped") return "Skipped";
    return "Locked";
}
// Display an error message and hide the loading message
function showError(message) {
    loadingElement.hidden = true;
    statusElement.textContent = "Unavailable";
    statusElement.className = "chip chip--grey";
    errorElement.textContent = message;
    errorElement.hidden = false;
}

// Add one label and value row to the key-value list
function addField(container, label, value) {
    const row = document.createElement("div");
    row.className = "kv__row";

    const labelElement = document.createElement("dt");
    labelElement.textContent = label;

    // Display the value safely as text
    const valueElement = document.createElement("dd");
    valueElement.textContent = value === null || value === undefined || value === ""
        ? "Not provided"
        : String(value);

    row.append(labelElement, valueElement);
    container.appendChild(row);
}

function setReportValue(field, value) {
    document.querySelectorAll(`[data-report-field="${field}"]`).forEach(element => {
        element.textContent = value === null || value === undefined || value === ""
            ? "Not provided"
            : String(value);
    });
}

function renderQualityReport(ncr) {
    const fields = {
        ncrNumber: ncr.ncrNumber,
        isoDocumentNo: ncr.isoDocument?.isoDocumentNo,
        isoTitle: ncr.isoDocument?.isoTitle,
        isoRevisionNo: ncr.isoDocument?.isoRevisionNo,
        isoDocumentDate: ncr.isoDocument?.isoDocumentDate && formatDate(ncr.isoDocument.isoDocumentDate),
        isoRevisionDate: ncr.isoDocument?.isoRevisionDate && formatDate(ncr.isoDocument.isoRevisionDate),
        ncrStatus: ncr.ncrStatus,
        ncrStage: ncr.ncrStage,
        ncrProcessType: ncr.ncrProcessType,
        supplier: ncr.supplier ? ncr.supplier.supName : "Not applicable (WIP)",
        item: ncr.product
            ? `${ncr.product.prodSAPNumber} — ${ncr.product.prodDescription}`
            : null,
        ncrPOProductionNo: ncr.ncrPOProductionNo,
        ncrSalesOrderNo: ncr.ncrSalesOrderNo,
        ncrQualityDate: ncr.ncrQualityDate && formatDate(ncr.ncrQualityDate),
        ncrDefectDescription: ncr.ncrDefectDescription,
        ncrQuantityReceived: ncr.ncrQuantityReceived,
        ncrQuantityDefective: ncr.ncrQuantityDefective,
        ncrItemMarked: yesNo(ncr.ncrItemMarked),
        ncrEngineeringRequired: yesNo(ncr.ncrEngineeringRequired),
        qualityUser: formatUserName(ncr.qualityUser)
    };

    for (const [field, value] of Object.entries(fields)) setReportValue(field, value);
}

// Show how long the NCR has been open
function showHistoryDuration(ncr, historyItems) {
    // Get the date the NCR was created
    const startDate = ncr.ncrQualityDate;

    // Find the event where the NCR was closed
    const closedEvent = historyItems.find(
        (item) => item.hstToStatus === "Closed"
    );

    // Use the closing date if the NCR is closed
    const endDate = ncr.ncrStatus === "Closed" && closedEvent
        ? closedEvent.hstTimestamp
        : null;

    // Calculate and display how long the NCR has been open
    const daysOpen = daysBetween(startDate, endDate);
    historyDurationElement.textContent =
        `Time open: ${formatDuration(daysOpen)}`;
}

// Display the history events with the newest event first
function showHistory(historyItems) {
    // Clear the existing history list
    historyListElement.replaceChildren();

    // Show a message if there are no history events
    if (!Array.isArray(historyItems) || historyItems.length === 0) {
        historyEmptyElement.hidden = false;
        return;
    }

    // Hide the empty message when history is available
    historyEmptyElement.hidden = true;

    // Copy and reverse the events so the newest appears first
    const newestFirst = [...historyItems].reverse();

    // Create a list item for each history event
    newestFirst.forEach((event) => {
        const listItem = document.createElement("li");
        listItem.className = "history-item";

        // Display when the event happened
        const timestamp = document.createElement("p");
        timestamp.className = "history-timestamp";
        timestamp.textContent = formatDateTime(event.hstTimestamp);

        // Display who made the change
        const user = document.createElement("p");
        user.className = "history-user";
        user.textContent = `Changed by: ${formatUserName(event.user)}`;

        // Display what changed
        const action = document.createElement("p");
        action.className = "history-action";
        action.textContent = event.hstAction || "Change recorded";

        // Add the main event details
        listItem.append(timestamp, user, action);

        // Display the stage change if one exists
        if (event.hstFromStage || event.hstToStage) {
            const stage = document.createElement("p");
            stage.textContent =
                `Stage: ${event.hstFromStage || "—"} → ${event.hstToStage || "—"}`;
            listItem.appendChild(stage);
        }

        // Display the status change if one exists
        if (event.hstFromStatus || event.hstToStatus) {
            const status = document.createElement("p");
            status.textContent =
                `Status: ${event.hstFromStatus || "—"} → ${event.hstToStatus || "—"}`;
            listItem.appendChild(status);
        }

        // Add the event to the history list
        historyListElement.appendChild(listItem);
    });
}

// Request the NCR from the server and display its information
async function loadNcr() {
    // Check that the URL contains a valid positive whole-number ID
    if (!id || !/^[1-9]\d*$/.test(id)) {
        showError("A valid NCR ID was not provided in the URL.");
        return;
    }

    try {
        // Wait for the server to return the requested NCR
        const result = await getNcrById(id);

        // Handle an unsuccessful server response, including a 404
        if (!result.ok) {
            const errors = result.errors || {};
            const message = Object.values(errors).join(" ");

            showError(message || "The NCR could not be loaded.");
            return;
        }

        // Check that the response actually contains an NCR
        if (!result.data) {
            showError("NCR not found.");
            return;
        }

        // Store the returned NCR so we can access its fields
        const ncr = result.data;

        // A Closed NCR's attachments cannot be changed
        attachmentsPanel?.setReadOnly(ncr.ncrStatus === "Closed");

        // Get the history events returned with this NCR
        const historyItems = Array.isArray(ncr.history) ? ncr.history : [];

        // Display the history timeline and how long the NCR has been open
        showHistory(historyItems);
        showHistoryDuration(ncr, historyItems);

        // Update the page heading, breadcrumb, and browser tab title
        loadedNcrNumber = ncr.ncrNumber;
        numberElement.textContent = `NCR ${ncr.ncrNumber}`;
        document.querySelector("#report-ncr-number").textContent = `NCR ${ncr.ncrNumber}`;
        breadcrumbElement.textContent = `NCR ${ncr.ncrNumber}`;
        document.title = `NCR ${ncr.ncrNumber} | Fire-NCR`;

        // Header card: status and stage chips, supplier / PO / SKU line
        renderHeaderChips(ncr);
        renderHeaderMeta(ncr);

        // Show how far the NCR has got through the workflow
        renderStepper(trackerElement, ncr);
        renderRouting(document.querySelector("#rail-routing"), ncr);
        showRecentActivity(historyItems);

        // Update the status shown on each Jump to button
        const qualityState = stageState(ncr, 0);
        const engineeringState = stageState(ncr, 1);
        qualityTabStatus.textContent = getTabStatus(qualityState);
        engineeringTabStatus.textContent = getTabStatus(engineeringState);
        // Update the Quality card status
        setStageCardState(stageCard, qualityState === "done" ? "done" : "current");

        // Display the NCR's quality information
        addField(qualityElement, "NCR number", ncr.ncrNumber);
        addField(qualityElement, "Process type", ncr.ncrProcessType);
        // A WIP NCR has no supplier
        addField(qualityElement, "Supplier", ncr.supplier ? ncr.supplier.supName : "Not applicable (WIP)");
        addField(qualityElement, "Item",
            ncr.product ? `${ncr.product.prodSAPNumber} — ${ncr.product.prodDescription}` : null);
        addField(qualityElement, "PO / Production number", ncr.ncrPOProductionNo);
        addField(qualityElement, "Sales order number", ncr.ncrSalesOrderNo);
        addField(qualityElement, "Quantity received", ncr.ncrQuantityReceived);
        addField(qualityElement, "Quantity defective", ncr.ncrQuantityDefective);
        addField(qualityElement, "Defect description", ncr.ncrDefectDescription);
        addField(qualityElement, "Item marked nonconforming", yesNo(ncr.ncrItemMarked));
        addField(qualityElement, "Engineering required", yesNo(ncr.ncrEngineeringRequired));
        addField(qualityElement, "Quality Representative", formatUserName(ncr.qualityUser));
        addField(qualityElement, "Date", formatDate(ncr.ncrQualityDate));
        addField(qualityElement, "ISO document", ncr.isoDocument?.isoDocumentNo);


        // Engineering fields shown on this page: [label, value]
        const engineering = ncr.engineering;
        renderQualityReport(ncr);

        // "Open full report" needs this NCR's id in the URL
        const openReportLink = document.querySelector("#open-report-link");
        if (openReportLink) openReportLink.href = `/pages/ncr-report.html?id=${encodeURIComponent(ncr.Id ?? id)}`;
        // Same order as the Engineering form's two boxes (#475): engineer first, then disposition
        const engineeringFields = engineering ? [
            ["Engineer", engineering.engineerUser && formatUserName(engineering.engineerUser)],
            ["Engineering date", engineering.engDate && formatDate(engineering.engDate)],
            ["Disposition", engineering.engDisposition],
            ["Disposition steps", engineering.engDispositionSteps],
            ["Customer notification", yesNo(engineering.engCustomerNotify)],
            ["Drawing update", yesNo(engineering.engDrawingUpdate)],
            ["Original revision", engineering.engOriginalRev],
            ["Updated revision", engineering.engUpdatedRev],
            ["Revision date", engineering.engRevisionDate && formatDate(engineering.engRevisionDate)]
        ] : [];

        // Engineering status: Not Required, Not Started, Draft (still at Engineering) or Complete
        let engineeringStatus;
        if (!ncr.ncrEngineeringRequired) engineeringStatus = "Not Required";
        else if (isClosedEarly(ncr) && !engineering) engineeringStatus = "Not Completed";
        else if (ncr.ncrStage === "Engineering" && ncr.ncrStatus !== "Closed") engineeringStatus = engineering ? "Draft" : "Not Started";
        else if (ncr.ncrStage === "Quality" || !engineering) engineeringStatus = "Not Started";
        else engineeringStatus = "Complete";

        engineeringStatusElement.textContent = engineeringStatus;
        engineeringStatusElement.className = `chip ${ENGINEERING_STATUS_CHIPS[engineeringStatus]}`;

        for (const [label, value] of engineeringFields) addField(engineeringElement, label, value);

        // Link the old and new NCR to each other ("Replaced by 2026-019" / "Replaces 2026-012")
        const linked = ncr.replacement
            ? { label: "Replaced by", ncr: ncr.replacement }
            : ncr.replaces ? { label: "Replaces", ncr: ncr.replaces } : null;
        if (linked) {
            const link = document.createElement("a");
            link.href = `/pages/ncr-details.html?id=${encodeURIComponent(linked.ncr.Id)}`;
            link.className = "mono";
            link.textContent = linked.ncr.ncrNumber;
            replacementElement.replaceChildren(`${linked.label} `, link);
            replacementElement.hidden = false;
        }

        // A cancelled NCR shows the Administrator's full reason (the history keeps a shortened copy)
        if (ncr.displayStatus === "Cancelled" && ncr.ncrCancelReason) {
            cancelReasonElement.textContent = `Cancelled: ${ncr.ncrCancelReason}`;
            cancelReasonElement.hidden = false;
        }

        // Edit opens the edit form for this NCR; a Closed NCR can't be edited
        if (ncr.ncrStatus !== "Closed") {
            editLink.href = `/pages/ncr-edit.html?id=${encodeURIComponent(ncr.Id ?? id)}`;
            editLink.hidden = false;
        }

        // Show the Close buttons only for active NCRs that are not drafts
        if (ncr.ncrStatus !== "Closed" && Number(ncr.ncrIsDraft) !== 1) {
            closeNcrButton.hidden = false;
            closeReplaceNcrButton.hidden = false;
        }

        // Show the Engineering button only to Engineers and Administrators.
        // A failed sign-in lookup just leaves the button hidden.
        const user = await getCurrentUser().catch(() => null);

        // Cancel this NCR: Administrators only, Active NCRs that are not drafts. Hiding it is only
        // for a good experience; the server checks the role and the status again.
        cancelNcrButton.hidden = !(
            hasRole(user, ["Administrator"]) &&
            ncr.ncrStatus === "Active" &&
            Number(ncr.ncrIsDraft) !== 1
        );

        if (
            hasRole(user, ["Engineering", "Administrator"]) &&
            ncr.ncrEngineeringRequired &&
            ncr.ncrStage === "Engineering" &&
            ncr.ncrStatus !== "Closed"
        ) {
            engineeringEditLink.href = `/pages/ncr-edit.html?id=${encodeURIComponent(ncr.Id ?? id)}`;
            engineeringEditLink.textContent = engineering ? "Continue Engineering" : "Start Engineering";
            engineeringActions.hidden = false;
        }

        // Hide the loading message after the NCR has been displayed
        loadingElement.hidden = true;

        // Confirm a new NCR, then drop created=1 so a refresh does not show it again
        if (justCreated) {
            showToast(`NCR ${ncr.ncrNumber} created`, "success");
            params.delete("created");
            history.replaceState(null, "", `?${params}`);
        }

        // Confirm that Quality has been sent on
        if (qualitySubmittedStage) {
            showToast(`NCR ${ncr.ncrNumber} has been sent to ${qualitySubmittedStage === "Operations" ? "Purchasing" : qualitySubmittedStage}`, "success");
            params.delete("qualitySubmitted");
            history.replaceState(null, "", `?${params}`);
        }

        // Confirm that Engineering has been completed and sent to Purchasing.
        if (engineeringJustSubmitted) {
            showToast(`NCR ${ncr.ncrNumber} has been sent to Purchasing`, "success");

            // Remove the URL flag so refreshing the Details page does not show the message again.
            params.delete("engineeringSubmitted");
            history.replaceState(null, "", `?${params}`);
        }
    } catch (error) {
        // Handle unexpected errors while loading the NCR
        showError("An unexpected error occurred while loading the NCR.");
    }
}

// Text for the two ways of closing: the modal wording and whether to start a new NCR
const CLOSE_MODES = {
    close: {
        replace: false,
        title: "Close NCR",
        description: "Are you sure you want to close this NCR?",
        confirm: "Confirm"
    },
    replace: {
        replace: true,
        title: "Close and start a new NCR",
        description: "This will close the current NCR and create a new one using its Quality information. Continue?",
        confirm: "Close and create new NCR"
    }
};

// Open the confirmation window for one of the close modes
function openCloseModal(mode, opener) {
    closeNcrModal.querySelector("#close-ncr-modal-title").textContent = mode.title;
    closeNcrModal.querySelector("#close-ncr-modal-description").textContent = mode.description;
    confirmCloseNcrButton.textContent = mode.confirm;
    closeNcrForm.dataset.replace = String(mode.replace);
    closeNcrReason.value = "";
    closeNcrError.hidden = true;

    openModal(closeNcrModal, { opener });
}

closeNcrButton.addEventListener("click", () => openCloseModal(CLOSE_MODES.close, closeNcrButton));
closeReplaceNcrButton.addEventListener("click", () => openCloseModal(CLOSE_MODES.replace, closeReplaceNcrButton));

// Show a problem inside the modal (a toast would sit behind the open dialog)
function showCloseError(message) {
    closeNcrError.textContent = message;
    closeNcrError.hidden = false;
}

// Send the close request when the confirmation form is submitted
closeNcrForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const replace = closeNcrForm.dataset.replace === "true";
    const reason = closeNcrReason.value.trim();

    closeNcrError.hidden = true;
    confirmCloseNcrButton.disabled = true;

    try {
        const result = await closeNcr(id, { replace, reason });

        if (!result.ok) {
            const errors = result.errors || {};
            showCloseError(Object.values(errors).join(" ") || "The NCR could not be closed.");
            return;
        }

        closeModal();

        // The page reloads or changes, so show the message on the next page
        showToastNextPage(replace && result.data.replacement
            ? "NCR closed and replacement created."
            : "NCR closed successfully.");

        if (replace && result.data.replacement) {
            window.location.href =
                `/pages/ncr-edit.html?id=${encodeURIComponent(result.data.replacement.Id)}`;
        } else {
            window.location.reload();
        }
    } catch (error) {
        console.error(error);
        showCloseError("An unexpected error occurred while closing the NCR.");
    } finally {
        confirmCloseNcrButton.disabled = false;
    }
});

// == Cancel this NCR (Administrators only, POST /api/ncrs/:id/cancel)

// Show a problem inside the cancel modal. onReason marks the Reason box as the cause.
function showCancelError(message, { onReason = false } = {}) {
    cancelNcrError.textContent = message;
    cancelNcrError.hidden = false;
    cancelNcrField.classList.toggle("has-error", onReason);
    if (onReason) {
        cancelNcrReason.setAttribute("aria-invalid", "true");
        cancelNcrReason.setAttribute("aria-describedby", "f-cancel-reason-help cancel-ncr-error");
        cancelNcrReason.focus();
    }
}

function clearCancelError() {
    cancelNcrError.hidden = true;
    cancelNcrError.textContent = "";
    cancelNcrField.classList.remove("has-error");
    cancelNcrReason.removeAttribute("aria-invalid");
    cancelNcrReason.setAttribute("aria-describedby", "f-cancel-reason-help");
}

// The same checks as the server, so most mistakes are caught before sending
function cancelReasonProblem(reason) {
    if (!reason) return "Enter the reason for cancelling";
    if (reason.length < MIN_CANCEL_REASON) return `Must be at least ${MIN_CANCEL_REASON} characters`;
    if (reason.length > MAX_CANCEL_REASON) return `Must be ${MAX_CANCEL_REASON} characters or fewer`;
    return null;
}

cancelNcrButton.addEventListener("click", () => {
    cancelNcrReason.value = "";
    clearCancelError();
    openModal(cancelNcrModal, { opener: cancelNcrButton });
});

cancelNcrForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const reason = cancelNcrReason.value.trim();
    const problem = cancelReasonProblem(reason);
    if (problem) {
        showCancelError(problem, { onReason: true });
        return;
    }

    clearCancelError();
    confirmCancelNcrButton.disabled = true;

    try {
        const result = await cancelNcr(id, { reason });

        if (!result.ok) {
            const errors = result.errors || {};
            if (errors.reason) showCancelError(errors.reason, { onReason: true });
            else showCancelError(Object.values(errors).join(" ") || "The NCR could not be cancelled.");
            return;
        }

        closeModal();

        // The page reloads to show the Cancelled NCR, so show the message there
        showToastNextPage(loadedNcrNumber ? `NCR ${loadedNcrNumber} cancelled.` : "NCR cancelled.");
        window.location.reload();
    } catch (error) {
        console.error(error);
        showCancelError("An unexpected error occurred while cancelling the NCR.");
    } finally {
        confirmCancelNcrButton.disabled = false;
    }
});

// Show the message left by the close action on the previous page
showPendingToast();

// Start loading the NCR when this JavaScript file runs
initTabs();
// Stage cards: collapse buttons, Collapse all, and the Jump to row
const stageCards = document.querySelectorAll(".stage-card");
stageCards.forEach(initStageCardToggle);
initJumpLinks(document.querySelector(".jump-row"));
initCollapseAll(document.querySelector("[data-collapse-all]"), stageCards);
// The Files tab loads its own list; it learns the NCR's status from loadNcr (a Closed NCR is read-only).
// Only start it for a valid id, so a bad address does not fire a request.
const attachmentsPanel = /^[1-9]\d*$/.test(id ?? "")
    ? initAttachmentsPanel(document.querySelector("[data-attachments-panel]"), { service: createNcrAttachmentService(id) })
    : null;
loadNcr();
