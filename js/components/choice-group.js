/* Choice group behaviour. The inputs are native radios or checkboxes, so
   Tab, arrow keys and Space already work. This only keeps aria-checked in
   step with each input so every screen reader reads checked / not checked.

   Markup is in css/molecules/choice-group.css. Mark each group with
   data-choice-group, then call initChoiceGroups() once. */

function syncGroup(group) {
    for (const input of group.querySelectorAll(".choice__input")) {
        input.setAttribute("aria-checked", String(input.checked));
    }
}

export function initChoiceGroups(root = document) {
    for (const group of root.querySelectorAll("[data-choice-group]")) {
        if (group.dataset.choiceReady) continue;
        group.dataset.choiceReady = "";

        syncGroup(group);
        // Picking a radio unticks the others without firing their own change
        // event, so refresh the whole group each time
        group.addEventListener("change", () => syncGroup(group));
    }
}

// For code that sets .checked itself (for example when a form is filled)
export function refreshChoiceGroup(group) {
    syncGroup(group);
}
