import { getNcrById } from "../services/ncr-service.js";
import { showToast } from "../components/notifications.js";
import { formatDate, formatUserName, formatDateTime, formatDuration, daysBetween } from "../utils/formatters.js";
import { stageState, renderStepper, renderRouting } from "../components/ncr-stages.js";
import { renderHeaderChips, renderHeaderMeta } from "../components/ncr-header.js";
import { setStageCardState } from "../components/stage-card.js";
import { showRecentActivity } from "../components/rail-activity.js";
import { initTabs } from "../components/tabs.js";
import { initAttachmentsPanel } from "../components/attachments-panel.js";

// Get the NCR ID from the URL (example: ncr-details.html?id=5)
const params = new URLSearchParams(window.location.search);
const id = params.get("id");

// The create page adds created=1 after a new NCR is saved
const justCreated = params.has("created");

// The Engineering form adds engineeringSubmitted=1 after successful submission.
const engineeringJustSubmitted = params.has("engineeringSubmitted");

// Get the HTML elements that we need to update
const numberElement = document.querySelector("#ncr-number");
const breadcrumbElement = document.querySelector("#breadcrumb-number");
const statusElement = document.querySelector("#ncr-status");
const stageCard = document.querySelector("#stage-card");
const loadingElement = document.querySelector("#loading-message");
const errorElement = document.querySelector("#error-message");
const qualityElement = document.querySelector("#quality-data");
const editLink = document.querySelector("#edit-link");
const trackerElement = document.querySelector("#stage-tracker");

// Get the HTML elements used to display the NCR history
const historyDurationElement = document.querySelector("#history-duration");
const historyEmptyElement = document.querySelector("#history-empty");
const historyListElement = document.querySelector("#history-list");

// Show a 1 / 0 database flag as Yes or No
function yesNo(value) {
    if (value === null || value === undefined) return null;
    return Number(value) === 1 ? "Yes" : "No";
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

        // Get the history events returned with this NCR
        const historyItems = Array.isArray(ncr.history) ? ncr.history : [];

        // Display the history timeline and how long the NCR has been open
        showHistory(historyItems);
        showHistoryDuration(ncr, historyItems);

        // Update the page heading, breadcrumb, and browser tab title
        numberElement.textContent = `NCR ${ncr.ncrNumber}`;
        document.querySelector("#report-ncr-number").textContent = `NCR ${ncr.ncrNumber}`;
        breadcrumbElement.textContent = `NCR ${ncr.ncrNumber}`;
        document.title = `NCR ${ncr.ncrNumber} | Fire-NCR`;
        const reportLink = document.querySelector("#open-report-link");
        if (reportLink) reportLink.href = `/pages/ncr-report.html?id=${encodeURIComponent(ncr.Id ?? id)}`;
        renderQualityReport(ncr);

        // Header card: status and stage chips, supplier / PO / SKU line
        renderHeaderChips(ncr);
        renderHeaderMeta(ncr);

        // Show how far the NCR has got through the workflow
        renderStepper(trackerElement, ncr);
        renderRouting(document.querySelector("#rail-routing"), ncr);
        showRecentActivity(historyItems);

        // Quality is the only stage with fields so far; its card follows the NCR
        setStageCardState(stageCard, stageState(ncr, 0) === "done" ? "done" : "current");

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

        // Edit opens the edit form for this NCR; a Closed NCR can't be edited
        if (ncr.ncrStatus !== "Closed") {
            editLink.href = `/pages/ncr-edit.html?id=${encodeURIComponent(ncr.Id ?? id)}`;
            editLink.hidden = false;
        }

        // Hide the loading message after the NCR has been displayed
        loadingElement.hidden = true;

        // Confirm a new NCR, then drop created=1 so a refresh does not show it again
        if (justCreated) {
            showToast(`NCR ${ncr.ncrNumber} created`, "success");
            params.delete("created");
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

// Start loading the NCR when this JavaScript file runs
initTabs();
initAttachmentsPanel(document.querySelector("[data-attachments-panel]"));
loadNcr();
