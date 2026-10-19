/* Add-product form with validation (C-046). Markup: css/organisms/catalog-table.css,
   shown in a modal (js/components/modal.js).

   const form = initAddProductForm({
       dialog: document.getElementById("add-product-modal"),
       getProducts: () => products,
       onSave: product => { ... }       // { prodSAPNumber, prodDescription }
   });

   Both fields are required. A SAP number that already exists shows
   ERR-SAP-DUP and disables Save (js/components/sap-check.js). On Save the
   modal closes and onSave gets the new product. form.reset() empties the
   form; call it before the modal opens. */
import { createSapCheck } from "./sap-check.js";
import { closeModal } from "./modal.js";

const ICON = '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="/assets/icons/sprite.svg#icon-alert"></use></svg>';

export function initAddProductForm({ dialog, getProducts, onSave }) {
    const form = dialog.querySelector("form");
    const sap = form.elements.prodSAPNumber;
    const description = form.elements.prodDescription;
    const saveButton = form.querySelector('[type="submit"]');
    const sapError = form.querySelector("#" + sap.id + "-error");
    const descriptionError = form.querySelector("#" + description.id + "-error");

    const sapCheck = createSapCheck({ input: sap, error: sapError, saveButton, getProducts });

    function setRequiredError(input, error, message) {
        const field = input.closest(".field");
        if (message) {
            error.innerHTML = ICON;
            error.append(message);
            error.dataset.source = "required";
        } else if (error.dataset.source === "required") {
            error.replaceChildren();
            delete error.dataset.source;
        }
        error.hidden = !message;
        if (message) input.setAttribute("aria-invalid", "true");
        else if (error.dataset.source !== "dup") input.removeAttribute("aria-invalid");
        field.classList.toggle("has-error", Boolean(message));
    }

    function validate() {
        const missingSap = sap.value.trim() === "";
        const missingDescription = description.value.trim() === "";

        if (missingSap) setRequiredError(sap, sapError, "Enter a SAP number");
        else if (sapError.dataset.source === "required") setRequiredError(sap, sapError, "");
        setRequiredError(description, descriptionError, missingDescription ? "Enter a description" : "");

        sapCheck.check();
        return !missingSap && !missingDescription && !sapCheck.isDuplicate();
    }

    // Typing clears a "required" message; the duplicate check owns its own
    sap.addEventListener("input", () => {
        if (sapError.dataset.source === "required" && sap.value.trim()) setRequiredError(sap, sapError, "");
    });
    description.addEventListener("input", () => {
        if (description.value.trim()) setRequiredError(description, descriptionError, "");
    });

    form.addEventListener("submit", event => {
        event.preventDefault();
        if (!validate()) {
            const firstBad = form.querySelector('[aria-invalid="true"]');
            firstBad?.focus();
            return;
        }
        const product = { prodSAPNumber: sap.value.trim(), prodDescription: description.value.trim() };
        closeModal();
        onSave?.(product);
    });

    return {
        reset() {
            form.reset();
            sapCheck.reset();
            setRequiredError(sap, sapError, "");
            setRequiredError(description, descriptionError, "");
        }
    };
}
