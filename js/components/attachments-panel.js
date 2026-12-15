// The Files tab: upload zone, filter chips and the list of attachments.
// It talks only to a "service" (js/services/attachment-service.js for a real NCR,
// createDemoAttachmentService() in fake-upload-service.js for the UI kit page).
//
// Each row in `items` is one of:
//   saved     state "complete"   - a row the server has (item.attachment is the server's object)
//   uploading state "uploading"  - a file on its way (item.file)
//   failed    state "failed"     - the upload was refused or broke; Retry or Remove
//   removing  state "removing"   - a DELETE is on its way

import { initUploadZone } from "./upload-zone.js";
import { iconHtml } from "../utils/icons.js";
import { attachmentName, formatDate, formatUserName } from "../utils/formatters.js";

const CATEGORY_BY_TYPE = { Picture: "images", Document: "documents", "Video Link": "videos" };

function categoryForFile(file) {
    return file.type.startsWith("image/") ? "images" : "documents";
}

// "file" -> the first message in an errors object, or a fallback
function firstError(result, fallback) {
    const messages = Object.values(result?.errors ?? {});
    return messages.length ? messages.join(" ") : fallback;
}

function savedItem(attachment, service) {
    const isLink = attachment.attType === "Video Link";
    return {
        key: `saved-${attachment.Id}`,
        attachment,
        name: attachmentName(attachment),
        href: service.fileUrl(attachment),
        category: CATEGORY_BY_TYPE[attachment.attType] ?? "documents",
        meta: [
            isLink ? "External video link" : attachment.attType,
            attachment.uploadedBy ? `Added by ${formatUserName(attachment.uploadedBy)}` : "",
            attachment.attUploadedDate ? formatDate(attachment.attUploadedDate) : ""
        ].filter(Boolean).join(" · "),
        state: "complete",
        progress: 100,
        error: ""
    };
}

function uploadItem(file) {
    return {
        key: `upload-${crypto.randomUUID()}`,
        file,
        name: file.name,
        category: categoryForFile(file),
        meta: "Uploading",
        state: "uploading",
        progress: 0,
        error: ""
    };
}

export function initAttachmentsPanel(root, { service, readOnly = false } = {}) {
    const list = root.querySelector(".attachments-panel__list");
    const count = root.querySelector(".attachments-panel__count");
    const notice = root.querySelector(".attachments-panel__notice");
    const zone = root.querySelector(".upload-zone");
    const hint = root.querySelector(".upload-zone__hint");
    const fileInput = root.querySelector(".upload-zone__input");

    let activeFilter = "all";
    let items = [];
    let loadState = "loading";   // loading | ready | error
    let loadError = "";
    let isReadOnly = readOnly;
    const uploads = new Map();   // item.key -> { cancel }

    // What the page says about the rules comes from the service, so the text cannot drift from the check
    hint.textContent = `${service.acceptedLabel} · up to ${Math.round(service.maxBytes / 1024 / 1024)} MB`;
    fileInput.accept = service.acceptedTypes.join(",");

    function showNotice(message) {
        notice.textContent = message;
        notice.hidden = !message;
    }

    function applyReadOnly() {
        zone.hidden = isReadOnly;
        if (isReadOnly) showNotice("This NCR is Closed, so its attachments cannot be changed.");
        else if (notice.textContent.startsWith("This NCR is Closed")) showNotice("");
    }

    function render() {
        list.replaceChildren();
        const saved = items.filter(item => item.state !== "uploading" && item.state !== "failed").length;
        count.textContent = loadState === "ready" ? `${saved} file${saved === 1 ? "" : "s"}` : "";
        // The page can use these elsewhere too (the details page: the number on the Files tab, the report's QR codes)
        root.dispatchEvent(new CustomEvent("attachmentscount", {
            bubbles: true,
            detail: {
                count: loadState === "ready" ? saved : null,
                // Oldest first, as the server sends them
                attachments: items.filter(item => item.attachment).map(item => item.attachment).reverse()
            }
        }));

        if (loadState === "loading") return list.append(message("Loading attachments…"));
        if (loadState === "error") return list.append(errorMessage());

        const visible = items.filter(item => activeFilter === "all" || item.category === activeFilter);
        if (!visible.length) {
            return list.append(message(items.length ? "No files match this filter." : "No files attached yet."));
        }
        visible.forEach(item => list.append(renderItem(item)));
    }

    function message(text) {
        const empty = document.createElement("p");
        empty.className = "attachments-panel__empty";
        empty.textContent = text;
        return empty;
    }

    function errorMessage() {
        const wrap = message(loadError);
        wrap.setAttribute("role", "alert");
        wrap.append(" ", actionButton("Try again", "btn--secondary", load));
        return wrap;
    }

    function renderItem(item) {
        const row = document.createElement("article");
        row.className = `file-row file-row--${item.state === "complete" || item.state === "removing" ? "complete" : item.state}`;

        const thumbnail = document.createElement("div");
        thumbnail.className = "file-row__thumbnail";
        thumbnail.innerHTML = iconHtml(item.category === "images" ? "image" : item.category === "videos" ? "video" : "file");

        const content = document.createElement("div");
        content.className = "file-row__content";
        const name = document.createElement(item.href && item.state !== "removing" ? "a" : "span");
        name.className = "file-row__name";
        name.textContent = item.name;
        if (name.tagName === "A") {
            name.href = item.href;
            // A video link leaves our site; a file is a download from our own address
            if (item.category === "videos") {
                name.target = "_blank";
                name.rel = "noreferrer noopener";
            }
        }
        const meta = document.createElement("div");
        meta.className = "file-row__meta";
        meta.textContent = item.state === "removing" ? "Removing…" : item.meta;
        content.append(name, meta);

        if (item.attachment?.attDescription) {
            const description = document.createElement("div");
            description.className = "file-row__meta";
            description.textContent = item.attachment.attDescription;
            content.append(description);
        }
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

        const chip = { failed: ["red", "Failed"], uploading: ["amber", "Uploading"], removing: ["amber", "Removing"], complete: ["green", "Ready"] }[item.state];
        const stage = document.createElement("div");
        stage.className = "file-row__stage";
        stage.innerHTML = `<span class="chip chip--${chip[0]}">${chip[1]}</span>`;

        const actions = document.createElement("div");
        actions.className = "file-row__actions";
        if (item.state === "uploading") actions.append(actionButton("Cancel", "btn--ghost", () => cancel(item)));
        if (item.state === "failed") {
            actions.append(actionButton("Retry", "btn--secondary", () => beginUpload(item)));
            actions.append(actionButton("Remove", "btn--danger", () => discard(item)));
        }
        if (item.state === "complete" && !isReadOnly) {
            actions.append(actionButton("Remove", "btn--ghost", () => removeSaved(item)));
        }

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

    // ---- Loading the list ----

    async function load() {
        loadState = "loading";
        render();
        const result = await service.list();
        if (!result.ok) {
            loadState = "error";
            loadError = firstError(result, "The attachments could not be loaded.");
            render();
            return;
        }
        // The server sends oldest first; newest first reads better. Keep anything still on its way.
        const inFlight = items.filter(item => item.state === "uploading" || item.state === "failed");
        items = [...inFlight, ...result.data.map(attachment => savedItem(attachment, service)).reverse()];
        loadState = "ready";
        render();
    }

    // ---- Uploading a file ----

    function beginUpload(item) {
        item.state = "uploading";
        item.error = "";
        item.progress = 0;
        item.meta = "Uploading";
        const upload = service.upload(item.file, progress => {
            item.progress = progress;
            render();
        });
        uploads.set(item.key, upload);
        render();

        upload.promise.then(result => {
            uploads.delete(item.key);
            if (result.cancelled) return;
            if (!result.ok) {
                item.state = "failed";
                item.error = firstError(result, "Upload failed. Try again.");
                render();
                return;
            }
            // Swap the temporary row for the one the server made
            const index = items.indexOf(item);
            if (index >= 0) items[index] = savedItem(result.data, service);
            render();
        });
    }

    function cancel(item) {
        uploads.get(item.key)?.cancel();
        uploads.delete(item.key);
        discard(item);
    }

    // Drops a row that never reached the server
    function discard(item) {
        items = items.filter(other => other !== item);
        render();
    }

    function addFiles(files) {
        showNotice("");
        const problems = [];
        for (const file of files) {
            if (!service.acceptedTypes.includes(file.type)) {
                problems.push(`${file.name}: the file must be ${service.acceptedLabel}.`);
            } else if (file.size === 0) {
                problems.push(`${file.name}: the file is empty.`);
            } else if (file.size > service.maxBytes) {
                problems.push(`${file.name}: files must be ${Math.round(service.maxBytes / 1024 / 1024)} MB or smaller.`);
            } else {
                const item = uploadItem(file);
                items.unshift(item);
                beginUpload(item);
            }
        }
        if (problems.length) showNotice(problems.join(" "));
        render();
    }

    // ---- Adding a video link ----

    // Gives { error } back to the upload zone, which keeps the typed link when there is one
    async function addLink(url) {
        const result = await service.addLink(url);
        if (!result.ok) return { error: firstError(result, "The link could not be added.") };
        items.unshift(savedItem(result.data, service));
        loadState = "ready";
        render();
        return {};
    }

    // ---- Removing a saved attachment ----

    async function removeSaved(item) {
        showNotice("");
        item.state = "removing";
        render();
        const result = await service.remove(item.attachment);
        if (!result.ok) {
            item.state = "complete";
            showNotice(firstError(result, "The attachment could not be removed."));
            render();
            return;
        }
        items = items.filter(other => other !== item);
        render();
    }

    // ---- Wiring ----

    root.querySelectorAll(".attachments-panel__filter").forEach(button => {
        button.addEventListener("click", () => {
            root.querySelectorAll(".attachments-panel__filter").forEach(other => other.setAttribute("aria-pressed", String(other === button)));
            activeFilter = button.dataset.filter;
            render();
        });
    });
    initUploadZone(zone, { onFiles: addFiles, onVideoLink: addLink });

    applyReadOnly();
    load();

    return {
        // The details page calls this once it knows the NCR's status
        setReadOnly(value) {
            isReadOnly = Boolean(value);
            applyReadOnly();
            render();
        }
    };
}
