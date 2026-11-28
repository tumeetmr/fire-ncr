/* One row of the NCR log table (css/molecules/table-cells.css), built from an
   NCR summary as GET /api/ncrs returns it. Used by the dashboard and by the
   fake rows on pages/ui-kit.html. textContent only: supplier names and defect
   text come from users. */
import { formatDate, stageLabel } from "../utils/formatters.js";
import { isClosedEarly } from "./ncr-stages.js";

export const STAGE_ORDER = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];

// The values of displayStatus the server sends (server/lib/workflow.js), in the order the Status column sorts
export const DISPLAY_STATUSES = ["Draft", "With Quality", "With Engineering", "With Operations", "With Purchasing", "Awaiting Quality close-out", "Closed", "Cancelled"];

const STATUS_CHIP_COLOUR = { Draft: "amber", "Awaiting Quality close-out": "amber", Closed: "green" };

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function cell(label, content) {
    const td = document.createElement("td");
    if (label) td.dataset.label = label;
    td.append(content);
    return td;
}

// Where the NCR is: the stage number (1 to 5) and a label for it
export function stageInfo(ncr) {
    const index = STAGE_ORDER.indexOf(ncr.ncrStage);
    const closed = ncr.ncrStatus === "Closed";
    const number = index === -1 ? 1 : index + 1;
    const label = closed ? "Closed" : `${number} · ${stageLabel(ncr.ncrStage)}`;
    return { number, closed, label };
}

// Five segments: done up to the current stage, the current one striped (everything done when closed)
export function stageBar(ncr) {
    const { number, closed } = stageInfo(ncr);
    const early = isClosedEarly(ncr);
    const list = el("ol", "progress-steps");
    list.setAttribute("aria-label", early ? `Closed at stage ${number} of 5` : closed ? "Closed, all 5 stages done" : `Stage ${number} of 5`);

    STAGE_ORDER.forEach((name, i) => {
        // Closed part-way: done before the stage it stopped at, nothing after it
        const state = closed && !early ? "done"
            : i + 1 < number ? "done"
            : i + 1 === number ? (early ? "done" : "current") : "upcoming";
        const item = el("li", "progress-steps__item" + (state === "upcoming" ? "" : ` is-${state}`));
        item.append(el("span", "sr-only", `Stage ${i + 1}, ${stageLabel(name)}, ${state}`));
        list.append(item);
    });
    return list;
}

// One chip with the displayStatus in words (never colour alone), then "Your turn" when it waits on the
// current user's stage. A draft in the list is always the user's own (GET /api/ncrs?draft=mine).
export function statusChips(ncr, myStage) {
    const chips = [el("span", `chip chip--${STATUS_CHIP_COLOUR[ncr.displayStatus] ?? "grey"}`, ncr.displayStatus)];
    if (ncr.displayStatus === "Draft") chips.push(el("span", "cell-main__detail", "Your draft"));
    else if (ncr.displayStatus !== "Closed" && ncr.ncrStage === myStage) chips.push(el("span", "chip chip--blue", "Your turn"));
    return chips;
}

// onDeleteDraft(ncr, button), when given, adds a Delete button to a draft's row
export function buildNcrRow(ncr, { myStage, onDeleteDraft } = {}) {
    const row = document.createElement("tr");
    // A draft opens on the edit page, where Quality carries on filling it in
    const detailsUrl = `/pages/${ncr.ncrIsDraft ? "ncr-edit" : "ncr-details"}.html?id=${ncr.Id}`;

    const idCell = el("div", "cell-id");
    const link = el("a", "link-id", ncr.ncrNumber);
    link.href = detailsUrl;
    idCell.append(link);
    if (ncr.replacement) {
        const note = el("span", "cell-main__detail", "Replaced by ");
        const replacement = el("a", "link-id", ncr.replacement.ncrNumber);
        replacement.href = `/pages/ncr-details.html?id=${ncr.replacement.Id}`;
        note.append(replacement);
        idCell.append(note);
    }
    row.append(cell("NCR no.", idCell));

    // supplier is null for a WIP NCR. A draft can have no supplier, item or defect yet.
    const noSupplier = ncr.ncrIsDraft && ncr.ncrProcessType !== "WIP (Production Order)" ? "No supplier yet" : "WIP (Production Order)";
    const main = el("div", "cell-main");
    main.append(
        el("strong", "cell-main__title", ncr.supplier?.supName ?? noSupplier),
        el("span", "cell-main__detail", ncr.product ? `${ncr.product.prodDescription} · SAP ${ncr.product.prodSAPNumber}` : "No item yet")
    );
    row.append(cell("Supplier / item", main));

    const defect = el("div", "cell-text");
    const counts = ncr.ncrQuantityDefective != null && ncr.ncrQuantityReceived != null
        ? `${ncr.ncrQuantityDefective} of ${ncr.ncrQuantityReceived}` : null;
    defect.append(...(counts ? [counts, document.createElement("br")] : []), ncr.ncrDefectDescription ?? "No description yet");
    row.append(cell("Defect", defect));

    // One Status cell: the chip, then the five-step bar (a draft has not started the workflow, so no bar)
    const status = el("div", "cell-stage");
    const chips = el("div", "cell-chips");
    chips.append(...statusChips(ncr, myStage));
    status.append(chips);
    if (ncr.displayStatus !== "Draft") status.append(stageBar(ncr));
    row.append(cell("Status", status));

    row.append(cell("Created", el("div", "cell-date", formatDate(ncr.ncrQualityDate))));

    const actions = el("div", "cell-actions");
    const open = el("a", "cell-open");
    open.href = detailsUrl;
    open.append(ncr.ncrIsDraft ? "Continue " : "Open ", el("span", null, "→"), el("span", "sr-only", ` NCR ${ncr.ncrNumber}`));
    open.children[0].setAttribute("aria-hidden", "true");
    actions.append(open);
    // Only the signed-in user's own drafts are in the list (GET /api/ncrs?draft=mine). A submitted or Closed NCR never gets the button.
    if (ncr.ncrIsDraft && onDeleteDraft) {
        const remove = el("button", "btn btn--danger btn--sm", "Delete");
        remove.type = "button";
        remove.setAttribute("aria-label", `Delete draft NCR ${ncr.ncrNumber ?? ncr.Id}`);
        remove.addEventListener("click", () => onDeleteDraft(ncr, remove));
        actions.append(remove);
    }
    row.append(cell("", actions));

    return row;
}
