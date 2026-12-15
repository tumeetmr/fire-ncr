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
   value under its label (css/atoms/kv.css, kv__row--stacked).
   closes: true (instead of a destination) is for Close-out, which closes the NCR. */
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

// Every sentence that differs between sending a section on and closing the NCR
function wording(section, destination, closes) {
    if (closes) {
        return {
            title: `Complete ${section} and close the NCR?`,
            warning: "Once closed, the NCR can no longer be edited.",
            tick: "I have checked this and the NCR is ready to close.",
            locked: "The button is locked until the box is ticked.",
            confirm: "Complete and close NCR"
        };
    }
    return {
        title: `Send ${section} to ${destination}?`,
        warning: `Once sent, the ${section} section can no longer be edited.`,
        tick: `I have checked this and it is ready to send to ${destination}.`,
        locked: "Send is locked until the box is ticked.",
        confirm: `Send to ${destination}`
    };
}

function buildTickBox(text) {
    const tick = el("input", "choice__input");
    tick.type = "checkbox";
    tick.setAttribute("autofocus", ""); // the one thing to do before sending
    const label = el("label", "choice");
    label.append(tick, text);
    return { label, tick };
}

export function confirmSend({ section, destination, closes = false, items, opener, message }) {
    return new Promise((resolve) => {
        let confirmed = false;
        const words = wording(section, destination, closes);
        const { dialog, panel, body } = buildModal(words.title, TITLE_ID);

        // message: an optional first sentence for a send with a side effect (a failed re-inspection opens a new NCR)
        const intro = el("p", "", `${message ? `${message} ` : ""}Check what you entered. ${words.warning}`);
        const { label, tick } = buildTickBox(words.tick);
        // A locked button always says why, and the reason is linked to it
        const locked = el("p", "hint", words.locked);
        locked.id = LOCKED_ID;
        body.append(intro, buildSummary(items), label, locked);

        const cancel = button("Cancel", "btn btn--secondary");
        cancel.setAttribute("data-modal-close", "");
        const send = button(words.confirm, "btn btn--primary", () => {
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
