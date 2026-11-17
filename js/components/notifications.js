// Markup and styles: css/molecules/toast.css and css/molecules/notice.css
const SPRITE = "/assets/icons/sprite.svg";
const SVG_NS = "http://www.w3.org/2000/svg";

const toastContainer = (() => {
    let container = document.getElementById("toasts");

    if (!container) {
        container = document.createElement("div");
        container.id = "toasts";
        document.body.appendChild(container);
    }

    container.setAttribute("role", "status");
    container.setAttribute("aria-live", "polite");
    container.classList.add("toast-container");

    return container;
})();

function buildIcon(name, sizeClass, extraClass) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", `icon ${sizeClass} ${extraClass}`.trim());
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", `${SPRITE}#icon-${name}`);
    svg.append(use);
    return svg;
}

const isError = (type) => type === "error";

// Keep a success message for the next page, for when the page is about to reload or change
export function showToastNextPage(message) {
    try { sessionStorage.setItem("pending-toast", message); } catch { /* storage blocked: the message is lost */ }
}

// Show the message kept by showToastNextPage, once. Call when a page starts.
// Returns true when a message was shown (a page can then move focus to its heading).
export function showPendingToast() {
    try {
        const message = sessionStorage.getItem("pending-toast");
        if (!message) return false;
        sessionStorage.removeItem("pending-toast");
        showToast(message, "success");
        return true;
    } catch { /* storage blocked: no message */ }
    return false;
}

export function showToast(message, type) {
    const toast = document.createElement("div");
    toast.classList.add("toast", `toast--${type}`);
    // A failure interrupts the screen reader; a success waits its turn in
    // the polite container
    if (isError(type)) toast.setAttribute("role", "alert");

    // The title says what kind it is so colour is not the only clue
    const title = document.createElement("strong");
    title.className = "toast__title";
    title.textContent = isError(type) ? "Error" : "Success";

    const messageElement = document.createElement("span");
    messageElement.className = "toast__message";
    messageElement.append(title, message);

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "toast__close";
    closeButton.textContent = "×";
    closeButton.setAttribute("aria-label", "Close notification");

    toast.append(
        buildIcon(isError(type) ? "alert" : "check", "icon--md", "toast__icon"),
        messageElement,
        closeButton
    );
    toastContainer.appendChild(toast);

    const timeoutId = setTimeout(() => {
        toast.remove();
    }, 5000);

    closeButton.addEventListener("click", () => {
        clearTimeout(timeoutId);
        toast.remove();
    });
}

const NOTICE_TITLES = { info: "Note", success: "Done", warning: "Warning", error: "Error" };
const NOTICE_ICONS = { info: "info", success: "check", warning: "alert", error: "alert" };

export function showInlineAlert(container, message, type = "info") {
    const notice = document.createElement("div");
    notice.classList.add("notice", `notice--${type}`);
    notice.setAttribute("role", isError(type) ? "alert" : "status");

    const title = document.createElement("p");
    title.className = "notice__title";
    title.textContent = NOTICE_TITLES[type] ?? NOTICE_TITLES.info;

    const text = document.createElement("p");
    text.className = "notice__text";
    text.textContent = message;

    const body = document.createElement("div");
    body.className = "notice__body";
    body.append(title, text);

    notice.append(buildIcon(NOTICE_ICONS[type] ?? "info", "icon--md", "notice__icon"), body);
    container.appendChild(notice);

    return notice;
}

/* Inline save status next to a button. status is "Draft saved",
   "Save failed" or "Upload failed", with an optional detail such as "at 2:15 PM". Put the element in the page empty and hidden, then call
   this; an error is announced at once (role="alert"), a success politely. */
export const SAVE_STATUS = {
    DRAFT_SAVED: "Draft saved",
    SAVE_FAILED: "Save failed",
    UPLOAD_FAILED: "Upload failed"
};

const SAVE_STATUSES = {
    [SAVE_STATUS.DRAFT_SAVED]: { type: "success", icon: "check", role: "status" },
    [SAVE_STATUS.SAVE_FAILED]: { type: "error", icon: "alert", role: "alert" },
    [SAVE_STATUS.UPLOAD_FAILED]: { type: "error", icon: "alert", role: "alert" }
};

export function showSaveStatus(el, status, detail = "") {
    const config = SAVE_STATUSES[status];
    if (!config) throw new Error(`Unknown save status: ${status}`);

    el.className = `save-status save-status--${config.type}`;
    el.setAttribute("role", config.role);
    el.replaceChildren(buildIcon(config.icon, "icon--sm", ""), detail ? `${status} ${detail}` : status);
    el.hidden = false;
}
