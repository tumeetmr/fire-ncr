const VIDEO_URL = /^https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/|vimeo\.com\/)\S+$/i;

export function initUploadZone(root, { onFiles, onVideoLink }) {
    const input = root.querySelector(".upload-zone__input");
    const linkForm = root.querySelector(".upload-zone__link-form");
    const linkInput = root.querySelector(".upload-zone__link-input");
    const error = root.querySelector(".upload-zone__error");

    const showError = message => {
        error.textContent = message;
        error.hidden = !message;
    };

    input.addEventListener("change", () => {
        showError("");
        onFiles([...input.files]);
        input.value = "";
    });

    for (const eventName of ["dragenter", "dragover"]) {
        root.addEventListener(eventName, event => {
            event.preventDefault();
            root.classList.add("is-drag-over");
        });
    }
    for (const eventName of ["dragleave", "drop"]) {
        root.addEventListener(eventName, event => {
            event.preventDefault();
            root.classList.remove("is-drag-over");
        });
    }
    root.addEventListener("drop", event => {
        showError("");
        onFiles([...event.dataTransfer.files]);
    });

    linkForm.addEventListener("submit", event => {
        event.preventDefault();
        const url = linkInput.value.trim();
        if (!VIDEO_URL.test(url)) {
            linkInput.setAttribute("aria-invalid", "true");
            showError("Enter a valid YouTube or Vimeo video link.");
            return;
        }
        linkInput.removeAttribute("aria-invalid");
        showError("");
        onVideoLink(url);
        linkForm.reset();
    });
}
