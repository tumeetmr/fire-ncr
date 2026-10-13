import { getNcrById } from "../services/ncr-service.js";
import { showToast } from "../components/notifications.js";
import { formatDate, formatUserName } from "../utils/formatters.js";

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

// Show a 1 / 0 database flag as Yes or No
function yesNo(value) {
    if (value === null || value === undefined) return null;
    return Number(value) === 1 ? "Yes" : "No";
}

// Display an error message and hide the loading message
function showError(message) {
    loadingElement.hidden = true;
    statusElement.textContent = "Unavailable";
    statusElement.className = "badge";
    errorElement.textContent = message;
    errorElement.hidden = false;
}

// Create a paragraph to display one field of NCR information
function addField(container, label, value) {
    const paragraph = document.createElement("p");
    const labelElement = document.createElement("strong");

    // Make the label bold and add its text
    labelElement.textContent = `${label}: `;
    paragraph.appendChild(labelElement);

    // Display the value safely as text
    paragraph.appendChild(document.createTextNode(
        value === null || value === undefined || value === ""
            ? "Not provided"
            : String(value)
    ));

    container.appendChild(paragraph);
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

        // Update the page heading, breadcrumb, and browser tab title
        numberElement.textContent = `NCR ${ncr.ncrNumber}`;
        breadcrumbElement.textContent = `NCR ${ncr.ncrNumber}`;
        document.title = `NCR ${ncr.ncrNumber} | Fire-NCR`;

        // Display the NCR status and use the matching badge style
        statusElement.textContent = ncr.ncrStatus || "Unknown";
        statusElement.className = "badge " +
            (ncr.ncrStatus === "Closed" ? "badge-closed" : "badge-active");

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
