/* Duplicate SAP number check (C-058). Compares what is typed in the SAP
   number field with the products already loaded in the browser.

   const check = createSapCheck({
       input: document.getElementById("product-sap"),   // the SAP number <input>
       error: document.getElementById("product-sap-error"),
       saveButton: document.getElementById("product-save"),
       getProducts: () => products                      // [{ prodSAPNumber, prodDescription }]
   });

   Checks on input and on blur. A match shows ERR-SAP-DUP in the error
   element, sets aria-invalid on the input and disables the Save button. Change
   the number and Save comes back. check.isDuplicate() answers right now;
   check.reset() clears everything (when the form is reopened).

   Upper and lower case and spaces around the number do not matter. Leading
   zeros do (004512 and 4512 are different numbers). */

export const SAP_DUP_CODE = "ERR-SAP-DUP";

const normalise = value => value.trim().toLowerCase();

export function findDuplicate(products, sap) {
    const wanted = normalise(sap);
    if (!wanted) return null;
    return products.find(product => normalise(product.prodSAPNumber) === wanted) ?? null;
}

export function createSapCheck({ input, error, saveButton, getProducts }) {
    const field = input.closest(".field");
    let duplicate = null;

    function show() {
        duplicate = findDuplicate(getProducts(), input.value);

        if (duplicate) {
            const text = `${SAP_DUP_CODE}: SAP number ${duplicate.prodSAPNumber} already exists (${duplicate.prodDescription}).`;
            error.replaceChildren(...errorContent(text));
            error.dataset.source = "dup";
            error.hidden = false;
            input.setAttribute("aria-invalid", "true");
            field?.classList.add("has-error");
        } else if (error.dataset.source === "dup") {
            // Only clear our own message; a "required" message belongs to the form
            clear();
        }
        saveButton.disabled = duplicate !== null;
    }

    function clear() {
        error.hidden = true;
        error.replaceChildren();
        delete error.dataset.source;
        input.removeAttribute("aria-invalid");
        field?.classList.remove("has-error");
    }

    function errorContent(text) {
        const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.setAttribute("class", "icon icon--sm");
        icon.setAttribute("aria-hidden", "true");
        icon.setAttribute("focusable", "false");
        const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
        use.setAttribute("href", "/assets/icons/sprite.svg#icon-alert");
        icon.append(use);
        return [icon, text];
    }

    input.addEventListener("input", show);
    input.addEventListener("blur", show);

    return {
        isDuplicate: () => findDuplicate(getProducts(), input.value) !== null,
        check: show,
        reset() {
            duplicate = null;
            clear();
            saveButton.disabled = false;
        }
    };
}
