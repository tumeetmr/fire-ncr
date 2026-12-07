/* Check before you send. Every Send button on the NCR form opens this first:
   a modal (js/components/modal.js) listing what was filled in for the section,
   a tick box, and Send, which stays locked until the box is ticked.

   const sent = await confirmSend({
       section: "Quality",
       destination: "Engineering",
       items: [{ label: "Supplier Name", value: "Elexar Inc." }, { label: "Description of Defect", value: "…", long: true }],
       opener: sendButton
   });

   Resolves true when Send is pressed, false when the dialog is closed any
   other way (Cancel, the close button, Esc, the dark layer). long puts the
   value under its label (css/atoms/kv.css, kv__row--stacked). */
import { buildModal, openModal, closeModal } from "./modal.js";
import { el, button } from "../utils/dom.js";

const TITLE_ID = "send-confirm-title";
const LOCKED_ID = "send-confirm-locked";

function buildSummary(items) {
    const list = el("dl", "kv");
    list.setAttribute("aria-label", "What you are sending");
    for (const { label, value, long } of items) {
        const row = el("div", long ? "kv__row kv__row--stacked" : "kv__row");
        row.append(el("dt", "", label), el("dd", "", value));
        list.append(row);
    }
    return list;
}

function buildTickBox(destination) {
    const tick = el("input", "choice__input");
    tick.type = "checkbox";
    tick.setAttribute("autofocus", ""); // the one thing to do before sending
    const label = el("label", "choice");
    label.append(tick, `I have checked this and it is ready to send to ${destination}.`);
    return { label, tick };
}

export function confirmSend({ section, destination, items, opener, message }) {
    return new Promise((resolve) => {
        let confirmed = false;
        const { dialog, panel, body } = buildModal(`Send ${section} to ${destination}?`, TITLE_ID);

        const intro = el(
            "p",
            "",
            message
                ? `${message} Check what you entered. Once sent, the ${section} section can no longer be edited.`
                : `Check what you entered. Once sent, the ${section} section can no longer be edited.`
        );
        const { label, tick } = buildTickBox(destination);
        // A locked button always says why, and the reason is linked to it
        const locked = el("p", "hint", "Send is locked until the box is ticked.");
        locked.id = LOCKED_ID;
        body.append(intro, buildSummary(items), label, locked);

        const cancel = button("Cancel", "btn btn--secondary");
        cancel.setAttribute("data-modal-close", "");
        const send = button(`Send to ${destination}`, "btn btn--primary", () => {
            confirmed = true;
            closeModal();
        });

        const refresh = () => {
            send.disabled = !tick.checked;
            locked.hidden = tick.checked;
            if (send.disabled) send.setAttribute("aria-describedby", LOCKED_ID);
            else send.removeAttribute("aria-describedby");
        };
        tick.addEventListener("change", refresh);
        refresh();

        const footer = el("footer", "modal__foot");
        footer.append(cancel, send);
        panel.append(footer);

        dialog.addEventListener("close", () => resolve(confirmed), { once: true });
        document.body.append(dialog);
        openModal(dialog, { opener });
    });
}
