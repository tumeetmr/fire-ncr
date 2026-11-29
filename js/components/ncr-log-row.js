/* One row of the NCR log table (css/molecules/table-cells.css), built from an
   NCR summary as GET /api/ncrs returns it. Used by the dashboard and by the
   fake rows on pages/ui-kit.html. textContent only: supplier names and defect
   text come from users. */
import { formatDate, ncrLabel } from "../utils/formatters.js";
import { el, button } from "../utils/dom.js";
import { icon } from "../utils/icons.js";
import { STAGES, STAGE_LABEL, isWip } from "../utils/workflow.js";
import { ncrUrl, ncrDetailsUrl } from "../utils/paths.js";
import { isClosedEarly } from "./ncr-stages.js";

const STATUS_CHIP_COLOUR = { Draft: "amber", Closed: "green" };

function cell(label, content) {
    const td = el("td");
    if (label) td.dataset.label = label;
    td.append(content);
    return td;
}

// Where the NCR is: the stage number (1 to STAGES.length)
function stageNumber(ncr) {
    const index = STAGES.indexOf(ncr.ncrStage);
    return index === -1 ? 1 : index + 1;
}

// One segment per stage: done up to the current stage, the current one striped (everything done when closed)
export function stageBar(ncr) {
    const number = stageNumber(ncr);
    const closed = ncr.ncrStatus === "Closed";
    const early = isClosedEarly(ncr);
    const list = el("ol", "progress-steps");
    const total = STAGES.length;
    list.setAttribute("aria-label", early ? `Closed at stage ${number} of ${total}` : closed ? `Closed, all ${total} stages done` : `Stage ${number} of ${total}`);

    STAGES.forEach((name, i) => {
        // Closed part-way: done before the stage it stopped at, nothing after it
        const state = closed && !early ? "done"
            : i + 1 < number ? "done"
            : i + 1 === number ? (early ? "done" : "current") : "upcoming";
        const item = el("li", "progress-steps__item" + (state === "upcoming" ? "" : ` is-${state}`));
        item.append(el("span", "sr-only", `Stage ${i + 1}, ${STAGE_LABEL[name]}, ${state}`));
        list.append(item);
    });
    return list;
}

// One chip with the displayStatus in words (never colour alone). A draft in the list is always
// the user's own (GET /api/ncrs?draft=all), so it also says "Your draft" or "Your Engineering draft".
export function statusChips(ncr) {
    const chips = [el("span", `chip chip--${STATUS_CHIP_COLOUR[ncr.displayStatus] ?? "grey"}`, ncr.displayStatus)];
    if (ncr.displayStatus === "Draft") chips.push(el("span", "cell-main__detail", "Your draft"));
    else if (ncr.ncrDraftSection === "engineering") chips.push(el("span", "cell-main__detail", "Your Engineering draft"));
    return chips;
}

// onDeleteDraft(ncr, button), when given, adds a Delete button to a draft's row
export function buildNcrRow(ncr, { onDeleteDraft } = {}) {
    const row = el("tr");
    // A draft opens on the edit page, where Quality carries on filling it in
    const detailsUrl = ncrUrl(ncr);

    const idCell = el("div", "cell-id");
    const link = el("a", "link-id", ncr.ncrNumber);
    link.href = detailsUrl;
    idCell.append(link);
    if (ncr.replacement) {
        const note = el("span", "cell-main__detail", "Replaced by ");
        const replacement = el("a", "link-id", ncr.replacement.ncrNumber);
        replacement.href = ncrDetailsUrl(ncr.replacement.Id);
        note.append(replacement);
        idCell.append(note);
    }
    row.append(cell("NCR no.", idCell));

    // supplier is null for a WIP NCR. A draft can have no supplier, item or defect yet.
    const noSupplier = ncr.ncrIsDraft && !isWip(ncr) ? "No supplier yet" : "WIP (Production Order)";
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

    // One Status cell: the chip, then the stage bar (a draft has not started the workflow, so no bar)
    const status = el("div", "cell-stage");
    const chips = el("div", "cell-chips");
    chips.append(...statusChips(ncr));
    status.append(chips);
    if (ncr.displayStatus !== "Draft") status.append(stageBar(ncr));
    row.append(cell("Status", status));

    row.append(cell("Created", el("div", "cell-date", formatDate(ncr.ncrQualityDate))));

    const actions = el("div", "cell-actions");
    const open = el("a", "cell-open");
    open.href = detailsUrl;
    open.append(ncr.ncrIsDraft || ncr.ncrDraftSection ? "Continue " : "Open ", el("span", null, "→"), el("span", "sr-only", ` ${ncrLabel(ncr)}`));
    open.children[0].setAttribute("aria-hidden", "true");
    actions.append(open);
    // Only the signed-in user's own drafts are in the list (GET /api/ncrs?draft=mine). A submitted or Closed NCR never gets the button.
    if (ncr.ncrIsDraft && onDeleteDraft) {
        // A trash icon, like the draft rows in the New NCR dialog; the label and tooltip say what it does
        const remove = button("", "icon-btn icon-btn--danger", () => onDeleteDraft(ncr, remove));
        remove.setAttribute("aria-label", `Delete draft ${ncrLabel(ncr)}`);
        remove.title = "Delete draft";
        remove.append(icon("trash"));
        actions.append(remove);
    }
    row.append(cell("", actions));

    return row;
}
