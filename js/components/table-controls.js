/* Table filter, search, sort and pagination behaviour (C-059) for the NCR log
   table (css/organisms/log-table.css). The page gives it ALL the rows once;
   it filters, sorts and pages them in the browser, so the four always work
   together.

   const table = createTableControls({
       table: document.querySelector("#log-table"),   // the <table>
       pager: document.querySelector("#pager"),
       pageSize: 10,
       columns: 7,                                    // for the message row
       sorters: { number: row => row.ncrNumber },     // data-sort name -> value
       sort: { key: "created", dir: "desc" },         // the starting sort
       matches: (row, filters) => true,               // keep this row?
       renderRow: row => <tr>,
       states: { empty: () => ["No NCRs yet."], noMatches: () => [...] },
       onChange: ({ shown, total }) => {}             // after every redraw
   });

   table.setRows(rows)       show data (or the "empty" message if there is none)
   table.setFilters({ ... }) merge into the filters, go back to page 1
   table.showState("error")  show a message instead of rows
   table.setSort(key, dir)   sort from somewhere else (the phone's "Sort by")
   table.getFiltered()       rows that match the filters, in sort order
   table.getFilters()       the filters set so far (for messages that depend on them)
   table.getSort()           { key, dir }

   A sortable header is <th><button data-sort="name"> and the <th> gets
   aria-sort. The four states are loading, empty, no matches and error;
   "loading", "empty", "noMatches" and "error" name them in showState. */
import { createPagination } from "./pagination.js";

export function createTableControls({ table, pager, pageSize = 10, columns, sorters, sort, matches, renderRow, states, onChange }) {
    const body = table.tBodies[0];
    const footer = pager.closest(".log-table__footer") ?? pager;

    let rows = [];
    let filters = {};
    let current = { ...sort };
    let page = 1;
    let message = null; // the state being shown, or null when showing rows

    const pagination = createPagination(pager, { page: 1, pageSize, total: 0 }, newPage => {
        page = newPage;
        draw();
    });

    function compare(a, b) {
        const get = sorters[current.key];
        const left = get(a);
        const right = get(b);
        const order = typeof left === "number" && typeof right === "number"
            ? left - right
            : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
        return current.dir === "asc" ? order : -order;
    }

    function getFiltered() {
        const kept = rows.filter(row => matches(row, filters));
        // Array.sort is stable, so rows that tie keep the order they came in
        return sorters[current.key] ? kept.sort(compare) : kept;
    }

    function markHeaders() {
        for (const button of table.tHead.querySelectorAll("[data-sort]")) {
            const th = button.closest("th");
            if (button.dataset.sort === current.key) {
                th.setAttribute("aria-sort", current.dir === "asc" ? "ascending" : "descending");
            } else {
                th.removeAttribute("aria-sort");
            }
        }
    }

    // One cell across the whole table. role="status" so the change is announced.
    function drawMessage(name) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = columns;
        cell.className = "log-table__state";

        const status = document.createElement("div");
        status.setAttribute("role", "status");
        status.append(...states[name]());

        cell.append(status);
        row.append(cell);
        body.replaceChildren(row);
        footer.hidden = true;
    }

    function draw() {
        markHeaders();

        if (message) {
            drawMessage(message);
            onChange?.({ shown: 0, total: rows.length });
            return;
        }

        const filtered = getFiltered();
        if (filtered.length === 0) {
            drawMessage(rows.length === 0 ? "empty" : "noMatches");
            onChange?.({ shown: 0, total: rows.length });
            return;
        }

        const pageCount = Math.ceil(filtered.length / pageSize);
        page = Math.min(page, pageCount);

        body.replaceChildren(...filtered.slice((page - 1) * pageSize, page * pageSize).map(renderRow));
        footer.hidden = false;
        pagination.update({ page, total: filtered.length });
        onChange?.({ shown: filtered.length, total: rows.length });
    }

    table.tHead.addEventListener("click", event => {
        const button = event.target.closest("[data-sort]");
        if (!button) return;

        const key = button.dataset.sort;
        current = { key, dir: current.key === key && current.dir === "asc" ? "desc" : "asc" };
        page = 1;
        draw();
    });

    return {
        setRows(newRows) {
            rows = newRows;
            message = null;
            page = 1;
            draw();
        },
        setFilters(changes) {
            filters = { ...filters, ...changes };
            page = 1;
            draw();
        },
        setSort(key, dir) {
            current = { key, dir };
            page = 1;
            draw();
        },
        showState(name) {
            message = name;
            draw();
        },
        getFiltered,
        getFilters: () => ({ ...filters }),
        getSort: () => ({ ...current })
    };
}
