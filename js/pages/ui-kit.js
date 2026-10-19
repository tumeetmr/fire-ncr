import { initCharCounters } from "../components/char-counter.js";
import { initChoiceGroups } from "../components/choice-group.js";
import { showToast, showSaveStatus } from "../components/notifications.js";

// Show the current value of each colour token next to its swatch, read
// straight from css/variables.css so the UI kit never goes out of date.
const rootStyles = getComputedStyle(document.documentElement);

document.querySelectorAll("[data-token]").forEach(el => {
    el.textContent = rootStyles.getPropertyValue(el.dataset.token).trim().toUpperCase();
});

initCharCounters();
initChoiceGroups();

// Working buttons for the toast and save-status demos
document.querySelectorAll("[data-kit-toast]").forEach(button => {
    button.addEventListener("click", () => {
        const type = button.dataset.kitToast;
        showToast(type === "error" ? "Could not save. Check the messages on the form" : "Changes saved", type);
    });
});

document.querySelectorAll("[data-kit-save]").forEach(button => {
    button.addEventListener("click", () => {
        showSaveStatus(document.getElementById("kit-save-status"), button.dataset.kitSave);
    });
});
