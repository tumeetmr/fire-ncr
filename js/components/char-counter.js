// Character counter for a textarea (C-011). Add data-char-counter to a
// textarea that has a maxlength, and put an empty element with
// aria-live="polite" right after it:
//
//   <textarea class="textarea" maxlength="500" data-char-counter></textarea>
//   <span class="hint" aria-live="polite"></span>
//
// The element shows "120 / 500".
export function initCharCounter(textarea, counter = textarea.nextElementSibling) {
    const max = textarea.maxLength;
    if (!counter || max < 1) return;

    const update = () => {
        counter.textContent = `${textarea.value.length} / ${max}`;
    };

    textarea.addEventListener("input", update);
    update();
}

export function initCharCounters(root = document) {
    root.querySelectorAll("textarea[data-char-counter]").forEach((textarea) => initCharCounter(textarea));
}
