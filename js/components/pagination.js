/* Pagination behaviour (see css/molecules/pagination.css for the markup).

   const pager = createPagination(document.getElementById("pager"), {
       page: 1, pageSize: 10, total: 47
   }, page => loadRows(page));

   The callback gets the new page number. When the data changes (a filter, a
   search) call pager.update({ page: 1, total: 12 }); only the fields you pass
   change, and the callback is not fired. */

const CHEVRON = '<svg class="icon icon--md" aria-hidden="true" focusable="false"><use href="/assets/icons/sprite.svg#icon-chevron"></use></svg>';

// Page numbers to show: first, last, the current page and one either side,
// with null standing for a gap ("...")
function pageList(page, pageCount) {
    const wanted = new Set([1, pageCount, page - 1, page, page + 1]);
    const pages = [...wanted].filter(n => n >= 1 && n <= pageCount).sort((a, b) => a - b);

    const out = [];
    for (const n of pages) {
        const last = out[out.length - 1];
        if (last && n - last > 2) out.push(null);
        else if (last && n - last === 2) out.push(last + 1);
        out.push(n);
    }
    return out;
}

export function createPagination(container, { page = 1, pageSize = 10, total = 0 }, onChange) {
    const state = { page, pageSize, total };

    const pageCount = () => Math.max(1, Math.ceil(state.total / state.pageSize));

    function button(label, page, content, extraClass = "") {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `pagination__btn ${extraClass}`.trim();
        b.setAttribute("aria-label", label);
        b.dataset.page = String(page);
        b.innerHTML = content;
        return b;
    }

    function render() {
        const count = pageCount();
        state.page = Math.min(Math.max(1, state.page), count);

        const from = state.total === 0 ? 0 : (state.page - 1) * state.pageSize + 1;
        const to = Math.min(state.page * state.pageSize, state.total);

        const summary = document.createElement("p");
        summary.className = "pagination__summary";
        summary.setAttribute("aria-live", "polite");
        summary.textContent = state.total === 0 ? "No results" : `Showing ${from} to ${to} of ${state.total}`;

        const nav = document.createElement("nav");
        nav.className = "pagination__nav";
        nav.setAttribute("aria-label", "Pagination");

        const prev = button("Previous page", state.page - 1, CHEVRON, "pagination__btn--prev");
        prev.disabled = state.page === 1;
        nav.append(prev);

        for (const n of pageList(state.page, count)) {
            if (n === null) {
                const gap = document.createElement("span");
                gap.className = "pagination__gap";
                gap.setAttribute("aria-hidden", "true");
                gap.textContent = "…";
                nav.append(gap);
                continue;
            }
            const b = button(`Page ${n}`, n, String(n));
            if (n === state.page) b.setAttribute("aria-current", "page");
            nav.append(b);
        }

        const next = button("Next page", state.page + 1, CHEVRON, "pagination__btn--next");
        next.disabled = state.page === count;
        nav.append(next);

        container.replaceChildren(summary, nav);
        container.classList.add("pagination");
    }

    container.addEventListener("click", event => {
        const b = event.target.closest(".pagination__btn");
        if (!b || b.disabled) return;

        const target = Number(b.dataset.page);
        if (target === state.page) return;

        const direction = b.classList.contains("pagination__btn--prev") ? "prev"
            : b.classList.contains("pagination__btn--next") ? "next" : "page";

        state.page = target;
        render();

        // Rendering replaces the buttons, so put focus back. If the button
        // that was used is now disabled (the end of the list) or gone, use
        // the current page so the keyboard user is not dropped.
        const again = container.querySelector(direction === "page"
            ? `[data-page="${target}"]`
            : `.pagination__btn--${direction}`);
        (again && !again.disabled ? again : container.querySelector('[aria-current="page"]'))?.focus();

        onChange?.(state.page);
    });

    render();

    return {
        update(changes) {
            Object.assign(state, changes);
            render();
        }
    };
}
