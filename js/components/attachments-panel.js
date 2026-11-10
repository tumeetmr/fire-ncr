import { initUploadZone } from "./upload-zone.js";
import { startFakeUpload } from "../services/fake-upload-service.js";
import { iconHtml } from "../utils/icons.js";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "video/mp4"];

function categoryFor(file) {
    if (file.type.startsWith("image/")) return "images";
    if (file.type.startsWith("video/")) return "videos";
    return "documents";
}

function formatSize(bytes) {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function createFileItem(file) {
    return {
        id: crypto.randomUUID(),
        file,
        name: file.name,
        size: file.size,
        type: file.type,
        category: categoryFor(file),
        state: "uploading",
        progress: 0,
        error: ""
    };
}

function createLinkItem(url) {
    return {
        id: crypto.randomUUID(),
        name: new URL(url).hostname.replace(/^www\./, ""),
        url,
        size: null,
        type: "video/link",
        category: "videos",
        state: "complete",
        progress: 100,
        error: ""
    };
}

export function initAttachmentsPanel(root) {
    const list = root.querySelector(".attachments-panel__list");
    const count = root.querySelector(".attachments-panel__count");
    const notice = root.querySelector(".attachments-panel__notice");
    let activeFilter = "all";
    const items = [];
    const uploads = new Map();

    function render() {
        list.replaceChildren();
        const visible = items.filter(item => activeFilter === "all" || item.category === activeFilter);
        count.textContent = `${items.length} attachment${items.length === 1 ? "" : "s"}`;
        if (!visible.length) {
            const empty = document.createElement("p");
            empty.className = "attachments-panel__empty";
            empty.textContent = items.length ? "No files match this filter." : "No files attached yet.";
            list.append(empty);
            return;
        }
        visible.forEach(item => list.append(renderItem(item)));
    }

    function renderItem(item) {
        const row = document.createElement("article");
        row.className = `file-row file-row--${item.state === "complete" ? "complete" : item.state}`;
        const thumbnail = document.createElement("div");
        thumbnail.className = "file-row__thumbnail";
        thumbnail.innerHTML = iconHtml(item.category === "images" ? "image" : item.category === "videos" ? "video" : "file");
        const content = document.createElement("div");
        content.className = "file-row__content";
        const name = document.createElement(item.url ? "a" : "span");
        name.className = "file-row__name";
        name.textContent = item.name;
        if (item.url) {
            name.href = item.url;
            name.target = "_blank";
            name.rel = "noreferrer";
        }
        const meta = document.createElement("div");
        meta.className = "file-row__meta";
        meta.textContent = item.size === null ? "External video link" : `${item.type || "File"} · ${formatSize(item.size)}`;
        content.append(name, meta);
        if (item.state === "uploading") {
            const upload = document.createElement("div");
            upload.className = "file-row__upload";
            upload.innerHTML = `<progress class="progress" max="100" value="${item.progress}">${item.progress}%</progress><span class="file-row__progress-label">${item.progress}% uploaded</span>`;
            content.append(upload);
        }
        if (item.error) {
            const error = document.createElement("p");
            error.className = "file-row__error";
            error.textContent = item.error;
            content.append(error);
        }
        const stage = document.createElement("div");
        stage.className = "file-row__stage";
        stage.innerHTML = `<span class="chip chip--${item.state === "failed" ? "red" : item.state === "uploading" ? "amber" : "green"}">${item.state === "failed" ? "Failed" : item.state === "uploading" ? "Uploading" : "Ready"}</span>`;
        const actions = document.createElement("div");
        actions.className = "file-row__actions";
        if (item.state === "uploading") actions.append(actionButton("Cancel", "btn--ghost", () => cancel(item)));
        if (item.state === "failed") {
            actions.append(actionButton("Retry", "btn--secondary", () => beginUpload(item)));
            actions.append(actionButton("Remove", "btn--danger", () => remove(item)));
        }
        if (item.state === "complete" && !item.url) actions.append(actionButton("Remove", "btn--ghost", () => remove(item)));
        row.append(thumbnail, content, stage, actions);
        return row;
    }

    function actionButton(label, variant, handler) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `btn ${variant}`;
        button.textContent = label;
        button.addEventListener("click", handler);
        return button;
    }

    function beginUpload(item) {
        item.state = "uploading";
        item.error = "";
        item.progress = 0;
        const upload = startFakeUpload(item.file, progress => {
            item.progress = progress;
            render();
        });
        uploads.set(item.id, upload);
        render();
        upload.promise.then(() => {
            uploads.delete(item.id);
            item.state = "complete";
            item.progress = 100;
            render();
        }).catch(error => {
            uploads.delete(item.id);
            if (error.code === "CANCELLED") return;
            item.state = "failed";
            item.error = "Upload failed. Try again.";
            render();
        });
    }

    function cancel(item) {
        uploads.get(item.id)?.cancel();
        remove(item);
    }

    function remove(item) {
        uploads.get(item.id)?.cancel();
        uploads.delete(item.id);
        const index = items.indexOf(item);
        if (index >= 0) items.splice(index, 1);
        render();
    }

    function addFiles(files) {
        notice.hidden = true;
        for (const file of files) {
            if (!ACCEPTED_TYPES.includes(file.type)) {
                notice.textContent = `${file.name}: file type is not supported.`;
                notice.hidden = false;
                continue;
            }
            if (file.size > MAX_FILE_SIZE) {
                notice.textContent = `${file.name}: files must be 25 MB or smaller.`;
                notice.hidden = false;
                continue;
            }
            const item = createFileItem(file);
            items.unshift(item);
            beginUpload(item);
        }
        render();
    }

    root.querySelectorAll(".attachments-panel__filter").forEach(button => {
        button.addEventListener("click", () => {
            root.querySelectorAll(".attachments-panel__filter").forEach(other => other.setAttribute("aria-pressed", String(other === button)));
            activeFilter = button.dataset.filter;
            render();
        });
    });
    initUploadZone(root.querySelector(".upload-zone"), {
        onFiles: addFiles,
        onVideoLink(url) {
            items.unshift(createLinkItem(url));
            render();
        }
    });
    render();
}
