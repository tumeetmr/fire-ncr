/* Segmented filter and filter chips behaviour (see css/molecules/segmented.css).
   Mark a segmented filter with data-segmented (one button pressed at a time)
   and filter chips with data-filter-chips (any number pressed), then call
   initSegmented() once.

   Each time the selection changes the group fires a "filterchange" event:
   segmented  -> event.detail.value  (the pressed button's data-value)
   chips      -> event.detail.values (array of the pressed data-values) */

function valueOf(button) {
    return button.dataset.value ?? button.firstChild?.textContent.trim() ?? "";
}

function initSegmentedGroup(group) {
    const buttons = [...group.querySelectorAll(".segmented__btn")];

    group.addEventListener("click", event => {
        const button = event.target.closest(".segmented__btn");
        if (!button || button.disabled) return;

        for (const other of buttons) {
            other.setAttribute("aria-pressed", String(other === button));
        }
        group.dispatchEvent(new CustomEvent("filterchange", { detail: { value: valueOf(button) } }));
    });
}

function initChipGroup(group) {
    group.addEventListener("click", event => {
        const chip = event.target.closest(".filter-chip");
        if (!chip || chip.disabled) return;

        chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
        const values = [...group.querySelectorAll('.filter-chip[aria-pressed="true"]')].map(valueOf);
        group.dispatchEvent(new CustomEvent("filterchange", { detail: { values } }));
    });
}

export function initSegmented(root = document) {
    for (const group of root.querySelectorAll("[data-segmented], [data-filter-chips]")) {
        if (group.dataset.segmentedReady) continue;
        group.dataset.segmentedReady = "";

        if (group.hasAttribute("data-segmented")) initSegmentedGroup(group);
        else initChipGroup(group);
    }
}

// Update the number on a button, for example after the list reloads
export function setFilterCount(button, count) {
    const badge = button.querySelector(".segmented__count, .filter-chip__count");
    if (badge) badge.textContent = String(count);
}

// Press the button with this data-value (and release the others) without firing filterchange
export function setPressed(group, value) {
    for (const button of group.querySelectorAll(".segmented__btn")) {
        button.setAttribute("aria-pressed", String(valueOf(button) === value));
    }
}
