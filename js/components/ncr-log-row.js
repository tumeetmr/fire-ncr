/* One row of the NCR log table (css/molecules/table-cells.css), built from an
   NCR summary as GET /api/ncrs returns it. Used by the dashboard and by the
   fake rows on pages/ui-kit.html. textContent only: supplier names and defect
   text come from users. */
import { formatDate, stageLabel } from "../utils/formatters.js";

export const STAGE_ORDER = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];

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
    const list = el("ol", "progress-steps");
    list.setAttribute("aria-label", closed ? "Closed, all 5 stages done" : `Stage ${number} of 5`);

    STAGE_ORDER.forEach((name, i) => {
        const state = closed || i + 1 < number ? "done" : i + 1 === number ? "current" : "upcoming";
        const item = el("li", "progress-steps__item" + (state === "upcoming" ? "" : ` is-${state}`));
        item.append(el("span", "sr-only", `Stage ${i + 1}, ${stageLabel(name)}, ${state}`));
        list.append(item);
    });
    return list;
}

// "Your turn" when the NCR waits on the current user's stage, otherwise who has it
export function statusChips(ncr, myStage) {
    if (ncr.ncrStatus === "Closed") return [el("span", "chip chip--green", "Closed")];

    const chips = [];
    if (ncr.ncrStage === "Quality Close-out") chips.push(el("span", "chip chip--amber", "Awaiting sign-off"));
    if (ncr.ncrStage === myStage) chips.push(el("span", "chip chip--blue", "Your turn"));
    else if (!chips.length) chips.push(el("span", "chip chip--grey", `With ${stageLabel(ncr.ncrStage)}`));
    return chips;
}

export function buildNcrRow(ncr, { myStage } = {}) {
    const row = document.createElement("tr");
    const detailsUrl = `/pages/ncr-details.html?id=${ncr.Id}`;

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

    // supplier is null for a WIP NCR
    const main = el("div", "cell-main");
    main.append(
        el("strong", "cell-main__title", ncr.supplier?.supName ?? "WIP (Production Order)"),
        el("span", "cell-main__detail", `${ncr.product.prodDescription} · SAP ${ncr.product.prodSAPNumber}`)
    );
    row.append(cell("Supplier / item", main));

    const defect = el("div", "cell-text");
    defect.append(`${ncr.ncrQuantityDefective} of ${ncr.ncrQuantityReceived}`, document.createElement("br"), ncr.ncrDefectDescription);
    row.append(cell("Defect", defect));

    const stage = el("div", "cell-stage");
    stage.append(stageBar(ncr), el("span", "cell-stage__label", stageInfo(ncr).label));
    row.append(cell("Stage", stage));

    const chips = el("div", "cell-chips");
    chips.append(...statusChips(ncr, myStage));
    row.append(cell("Status", chips));

    row.append(cell("Created", el("div", "cell-date", formatDate(ncr.ncrQualityDate))));

    const actions = el("div", "cell-actions");
    const open = el("a", "cell-open");
    open.href = detailsUrl;
    open.append("Open ", el("span", null, "→"), el("span", "sr-only", ` NCR ${ncr.ncrNumber}`));
    open.children[0].setAttribute("aria-hidden", "true");
    actions.append(open);
    row.append(cell("", actions));

    return row;
}
