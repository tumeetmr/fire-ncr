import { initCharCounters } from "../components/char-counter.js";

// Show the current value of each colour token next to its swatch, read
// straight from css/variables.css so the UI kit never goes out of date.
const rootStyles = getComputedStyle(document.documentElement);

document.querySelectorAll("[data-token]").forEach(el => {
    el.textContent = rootStyles.getPropertyValue(el.dataset.token).trim().toUpperCase();
});

initCharCounters();
