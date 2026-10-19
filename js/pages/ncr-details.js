import { getNcrById } from "../services/ncr-service.js";
import { showToast } from "../components/notifications.js";
import { formatDate, formatUserName, formatDateTime, formatDuration, daysBetween } from "../utils/formatters.js";

// Get the NCR ID from the URL (example: ncr-details.html?id=5)
const params = new URLSearchParams(window.location.search);
const id = params.get("id");

// The create page adds created=1 after a new NCR is saved
const justCreated = params.has("created");

// Get the HTML elements that we need to update
const numberElement = document.querySelector("#ncr-number");
const breadcrumbElement = document.querySelector("#breadcrumb-number");
const statusElement = document.querySelector("#ncr-status");
const loadingElement = document.querySelector("#loading-message");
const errorElement = document.querySelector("#error-message");
const qualityElement = document.querySelector("#quality-data");
const editLink = document.querySelector("#edit-link");
const trackerElement = document.querySelector("#stage-tracker");

// Get the HTML elements used to display the NCR history
const historyDurationElement = document.querySelector("#history-duration");
const historyEmptyElement = document.querySelector("#history-empty");
const historyListElement = document.querySelector("#history-list");

// The stages in workflow order, spelled exactly as the API sends ncrStage
const STAGES = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];

// The words shown under each step, so the state is not only shown by colour
const STATE_TEXT = {
    done: "Done",
    current: "Current",
    upcoming: "Locked",
    skipped: "Not required"
};

// The stepper modifier for each state
const STEP_CLASS = {
    done: "stepper__step--done",
    current: "stepper__step--active",
    upcoming: "stepper__step--locked",
    skipped: "stepper__step--skipped"
};

// The stage number atom modifier for each state ({n} is the step number)
const STAGE_NUM_CLASS = {
    done: "stage-num--done",
    current: "stage-num--n{n}",
    upcoming: "stage-num--locked",
    skipped: "stage-num--skipped"
};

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

// Work out whether one step is done, current, upcoming or skipped
function stageState(ncr, index) {
    // Engineering is skipped when Quality said it is not needed (0 from SQLite)
    if (STAGES[index] === "Engineering" && Number(ncr.ncrEngineeringRequired) === 0) {
        return "skipped";
    }

    // A closed NCR has finished every step
    if (ncr.ncrStatus === "Closed") return "done";

    // Compare this step's position with the NCR's current stage
    const currentIndex = STAGES.indexOf(ncr.ncrStage);
    if (currentIndex === -1 || index > currentIndex) return "upcoming";
    return index < currentIndex ? "done" : "current";
}

// Build the five-step stepper inside #stage-tracker
function showStageTracker(ncr) {
    const list = document.createElement("ol");
    list.className = "stepper";
    list.setAttribute("aria-label", "NCR progress");

    STAGES.forEach((stage, index) => {
        const state = stageState(ncr, index);
        const item = document.createElement("li");

        item.className = `stepper__step ${STEP_CLASS[state]}`;
        if (state === "current") item.setAttribute("aria-current", "step");

        // The stage number atom: green tick when done, grey lock when upcoming,
        // dashed when skipped, otherwise the stage colour with its number.
        // The name and state are written beside it, so screen readers skip the circle.
        const marker = document.createElement("span");
        marker.className = "stage-num " + STAGE_NUM_CLASS[state].replace("{n}", index + 1);
        marker.setAttribute("aria-hidden", "true");
        if (state === "done" || state === "upcoming") {
            marker.innerHTML = `<svg class="icon" focusable="false"><use href="/assets/icons/sprite.svg#icon-${state === "done" ? "check" : "lock"}"></use></svg>`;
        } else {
            marker.textContent = state === "skipped" ? "–" : String(index + 1);
        }

        const name = document.createElement("span");
        name.className = "stepper__name";
        name.textContent = stage;

        const stateLabel = document.createElement("span");
        stateLabel.className = "stepper__state";
        stateLabel.textContent = STATE_TEXT[state];

        item.append(marker, name, stateLabel);
        list.appendChild(item);
    });
    trackerElement.appendChild(list);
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
        breadcrumbElement.textContent = `NCR ${ncr.ncrNumber}`;
        document.title = `NCR ${ncr.ncrNumber} | Fire-NCR`;

        // Display the NCR status and use the matching chip colour
        statusElement.textContent = ncr.ncrStatus || "Unknown";
        statusElement.className = "chip " +
            (ncr.ncrStatus === "Closed" ? "chip--green" : "chip--blue");

        // Show how far the NCR has got through the workflow
        showStageTracker(ncr);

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
    } catch (error) {
        // Handle unexpected errors while loading the NCR
        showError("An unexpected error occurred while loading the NCR.");
    }
}

// Start loading the NCR when this JavaScript file runs
loadNcr();
