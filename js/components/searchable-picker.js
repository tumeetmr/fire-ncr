/* Searchable picker (molecule). A text box that filters a list as you type,
   the WAI-ARIA combobox pattern. Styles: css/molecules/searchable-picker.css

   The chosen item's Id goes in a hidden input with the field's name, so the
   form reads it the same way it would read a <select>.

   const field = buildSearchablePicker({ name, label, required, placeholder, help }, buildLabel);
   const picker = setupSearchablePicker({ field, items, getLabel, getSearchText });
   picker.setValue(id, fallbackItem); picker.clear(); picker.setDisabled(true); */
import { el } from "../utils/dom.js";

export function buildSearchablePicker({ name, label, required = false, placeholder = "", help = "" }, buildLabel) {
    const wrap = el("div", `field is-${required ? "required" : "optional"}`);
    wrap.dataset.pickerName = name;

    const search = el("input", "input");
    search.type = "text";
    search.id = `f-${name}`;
    search.autocomplete = "off";
    search.placeholder = placeholder;
    search.setAttribute("role", "combobox");
    search.setAttribute("aria-expanded", "false");
    search.setAttribute("aria-autocomplete", "list");
    search.setAttribute("aria-controls", `f-${name}-list`);
    if (required) search.setAttribute("aria-required", "true");

    // Browsers skip validation on hidden inputs, so the form checks hidden.required itself
    const hidden = el("input");
    hidden.type = "hidden";
    hidden.name = name;
    hidden.required = required;

    const list = el("ul", "searchable-picker__list");
    list.id = `f-${name}-list`;
    list.setAttribute("role", "listbox");
    list.hidden = true;

    // The list is positioned against this box, so it opens right under the input
    const box = el("div", "searchable-picker");
    box.append(search, hidden, list);

    wrap.append(buildLabel(label, search.id, required), box);
    if (help) {
        const hint = el("p", "hint", help);
        hint.id = `${search.id}-help`;
        hint.dataset.helpText = "";
        search.setAttribute("aria-describedby", hint.id);
        wrap.append(hint);
    }
    return wrap;
}

export function setupSearchablePicker({ field, items, getLabel, getSearchText = getLabel }) {
    const search = field.querySelector('[role="combobox"]');
    const hidden = field.querySelector('input[type="hidden"]');
    const list = field.querySelector('[role="listbox"]');
    const required = hidden.required;

    let filtered = [];
    let activeIndex = -1;

    function closeList() {
        list.hidden = true;
        search.setAttribute("aria-expanded", "false");
        search.removeAttribute("aria-activedescendant");
        activeIndex = -1;
    }

    function choose(item) {
        search.value = getLabel(item);
        hidden.value = item.Id;
        // A hidden input fires nothing itself; the form listens for this
        hidden.dispatchEvent(new Event("change", { bubbles: true }));
        closeList();
    }

    function render() {
        // A read-only picker (a finished stage) shows its value but never opens
        if (search.readOnly) return;
        const query = search.value.trim().toLowerCase();
        filtered = items.filter((item) => getSearchText(item).toLowerCase().includes(query));
        activeIndex = -1;
        search.removeAttribute("aria-activedescendant");

        if (!filtered.length) {
            const empty = el("li", "searchable-picker__empty", "No matches");
            empty.setAttribute("role", "presentation");
            list.replaceChildren(empty);
        } else {
            list.replaceChildren(...filtered.map((item, index) => {
                const option = el("li", "searchable-picker__option", getLabel(item));
                option.id = `${list.id}-option-${index}`;
                option.setAttribute("role", "option");
                option.setAttribute("aria-selected", "false");
                // mousedown + preventDefault keeps focus in the box, so focusout
                // does not close the list before the pick lands
                option.addEventListener("mousedown", (event) => {
                    event.preventDefault();
                    choose(item);
                });
                return option;
            }));
        }

        list.hidden = false;
        search.setAttribute("aria-expanded", "true");
    }

    // Arrow keys wrap around at either end
    function moveActive(step) {
        if (list.hidden) render();
        if (!filtered.length) return;
        activeIndex = (activeIndex + step + filtered.length) % filtered.length;

        list.querySelectorAll('[role="option"]').forEach((option, index) => {
            const active = index === activeIndex;
            option.setAttribute("aria-selected", String(active));
            if (active) {
                search.setAttribute("aria-activedescendant", option.id);
                option.scrollIntoView({ block: "nearest" });
            }
        });
    }

    // Typing means the old pick no longer matches the text
    search.addEventListener("input", () => {
        hidden.value = "";
        render();
    });
    search.addEventListener("focus", render);
    search.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            moveActive(event.key === "ArrowDown" ? 1 : -1);
        } else if (event.key === "Enter" && !list.hidden) {
            event.preventDefault();
            if (activeIndex >= 0) choose(filtered[activeIndex]);
        } else if (event.key === "Escape" && !list.hidden) {
            event.preventDefault();
            closeList();
        } else if (event.key === "Tab") {
            closeList();
        }
    });
    field.addEventListener("focusout", (event) => {
        if (!field.contains(event.relatedTarget)) closeList();
    });

    return {
        // fallback labels a saved pick that is no longer in the list (a user made inactive since)
        setValue(id, fallback = null) {
            const item = items.find((i) => i.Id === id) ?? fallback;
            if (id == null || !item) {
                this.clear();
                return;
            }
            search.value = getLabel(item);
            hidden.value = item.Id;
        },
        clear() {
            search.value = "";
            hidden.value = "";
            closeList();
        },
        setDisabled(disabled) {
            search.disabled = disabled;
            hidden.required = required && !disabled;
            if (hidden.required) search.setAttribute("aria-required", "true");
            else search.removeAttribute("aria-required");
            if (disabled) this.clear();
        }
    };
}
