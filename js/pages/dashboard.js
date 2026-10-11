import { getStats } from "../services/ncr-service.js";
import { formatDuration } from "../utils/formatters.js";

// Get the summary card elements that we need to update
const activeElement = document.querySelector("#card-active-ncrs");
const stageElements = {
    Quality: document.querySelector("#card-with-quality"),
    Engineering: document.querySelector("#card-with-engineering"),
    Operations: document.querySelector("#card-with-operations"),
    Procurement: document.querySelector("#card-with-procurement")
};
const turnaroundElement = document.querySelector("#card-avg-turnaround");
const errorElement = document.querySelector("#stats-error");

// Show a message and leave the cards on their dash
function showError(message) {
    errorElement.textContent = message;
    errorElement.hidden = false;
}

// Put the numbers from the server into the cards
function fillCards(stats) {
    activeElement.textContent = stats.activeCount;

    for (const [stage, element] of Object.entries(stageElements)) {
        element.textContent = stats.byStage[stage] ?? 0;
    }

    // null when nothing is closed yet, formatDuration turns that into a dash
    turnaroundElement.textContent = formatDuration(stats.averageTurnaroundDays);
}

// Wait for the server, getStats() gives back a promise and not the numbers
const res = await getStats();
if (!res.ok) {
    const message = Object.values(res.errors || {}).join(" ");
    showError(message || "The dashboard numbers could not be loaded.");
} else {
    fillCards(res.data);
}
