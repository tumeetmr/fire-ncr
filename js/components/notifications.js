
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

export function showToast(message, type) {
    const toast = document.createElement("div");
    toast.classList.add("toast", type);

    const messageElement = document.createElement("span");
    messageElement.textContent = message;

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.classList.add("close-toast");
    closeButton.textContent = "\u00D7";
    closeButton.setAttribute("aria-label", "Close notification");

    toast.append(messageElement, closeButton);
    toastContainer.appendChild(toast);

    const timeoutId = setTimeout(() => {
        toast.remove();
    }, 5000);

    closeButton.addEventListener("click", () => {
        clearTimeout(timeoutId);
        toast.remove();
    });
}

export function showInlineAlert(container, message, type) {
    const alert = document.createElement("div");
    alert.classList.add("inline-alert", type);

    alert.setAttribute(
        "role",
        type === "error" ? "alert" : "status"
    );

    const messageElement = document.createElement("span");
    messageElement.textContent = message;

    alert.appendChild(messageElement);
    container.appendChild(alert);

    return alert;
}
