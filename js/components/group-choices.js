/* The tick boxes for a user's groups on the Users page: a multi-select choice
   group (css/molecules/choice-group.css) of checkboxes named "groups", one per
   name in GROUPS (js/services/access.js).

   const choices = buildGroupChoices({
       idPrefix: "edit-user",                          // keeps the ids unique on the page
       checked: ["Quality"],
       locked: { group: "Administrator", reason: "…" } // optional: this box cannot change, and says why
   });
   form.append(choices);
   initChoiceGroups(form);                             // js/components/choice-group.js, once it is in the page

   checkedGroups(form) -> ["Quality", …]  (a locked box still counts) */
import { el } from "../utils/dom.js";
import { GROUPS } from "../services/access.js";

export function buildGroupChoices({ idPrefix, checked = [], locked = null }) {
    const labelId = `${idPrefix}-groups-label`;
    const helpId = `${idPrefix}-groups-help`;
    const lockedId = `${idPrefix}-groups-locked`;

    const wrap = el("div", "choice-group is-optional");
    wrap.dataset.choiceGroup = "";
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-labelledby", labelId);
    wrap.setAttribute("aria-describedby", helpId);

    const title = el("span", "label", "Groups");
    title.id = labelId;
    title.append(el("span", "field-marker field-marker--optional", "Optional"));

    const options = el("div", "choice-group__options");
    for (const group of GROUPS) {
        const box = el("input", "choice__input");
        box.type = "checkbox";
        box.name = "groups";
        box.value = group;
        box.checked = checked.includes(group);
        if (locked?.group === group) {
            box.disabled = true;
            box.setAttribute("aria-describedby", lockedId);
        }
        const card = el("label", "choice choice--card");
        card.append(box, group);
        options.append(card);
    }

    const help = el("p", "hint", "Tick every group this person works in. No group means they can only look.");
    help.id = helpId;
    wrap.append(title, options, help);

    if (locked) {
        const reason = el("p", "hint", locked.reason);
        reason.id = lockedId;
        wrap.append(reason);
    }
    return wrap;
}

export function checkedGroups(form) {
    return [...form.querySelectorAll('input[name="groups"]:checked')].map((box) => box.value);
}
