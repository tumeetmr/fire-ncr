/* Search bar behaviour (see css/molecules/search.css). Mark each form with
   data-search and call initSearch() once.

   Fires "search" on the form with event.detail.query when the user submits
   (Enter) or clears the box. Typing alone does not fire it, so a page can
   decide whether to search as the user types. */

function initSearchForm(form) {
    const input = form.querySelector(".search__input");
    const clear = form.querySelector(".search__clear");

    const announce = () => {
        form.dispatchEvent(new CustomEvent("search", { detail: { query: input.value.trim() } }));
    };
    const sync = () => {
        clear.hidden = input.value === "";
    };

    input.addEventListener("input", sync);

    input.addEventListener("keydown", event => {
        if (event.key === "Escape" && input.value) {
            event.preventDefault();
            input.value = "";
            sync();
            announce();
        }
    });

    clear.addEventListener("click", () => {
        input.value = "";
        sync();
        input.focus();
        announce();
    });

    form.addEventListener("submit", event => {
        event.preventDefault();
        announce();
    });

    sync();
}

export function initSearch(root = document) {
    for (const form of root.querySelectorAll("[data-search]")) {
        if (form.dataset.searchReady) continue;
        form.dataset.searchReady = "";
        initSearchForm(form);
    }
}
