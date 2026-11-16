// Talks to the attachments API (docs/api-contract.md -> Attachments).
// Every function gives back { ok, data } or { ok: false, errors }, like api-client.js.
// The file upload is the one call that cannot use fetch: fetch cannot report upload progress.

import { get, post, del } from "./api-client.js";
import { isPublicPage, redirectToLogin } from "./access.js";

// The server's rules (server/routes/attachments.js). The browser checks them first so people hear sooner.
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const ACCEPTED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
];
export const ACCEPTED_LABEL = "JPEG, PNG, GIF, WebP, PDF, DOCX or XLSX";

const base = (ncrId) => `/api/ncrs/${encodeURIComponent(ncrId)}/attachments`;

export const listAttachments = (ncrId) => get(base(ncrId));

export const addVideoLink = (ncrId, attLocation) => post(base(ncrId), { attLocation });

export const removeAttachment = (ncrId, attachmentId) =>
    del(`${base(ncrId)}/${encodeURIComponent(attachmentId)}`);

// The address that sends the file as a download (a video link redirects to the link)
export const downloadUrl = (ncrId, attachmentId) =>
    `${base(ncrId)}/${encodeURIComponent(attachmentId)}/download`;

// Sends one file as the request body. Returns { promise, cancel }.
// The promise always resolves with { ok, data } or { ok: false, errors }; a cancel resolves with
// { ok: false, cancelled: true }.
export function startUpload(ncrId, file, onProgress) {
    const xhr = new XMLHttpRequest();
    const params = new URLSearchParams({ fileName: file.name });

    const promise = new Promise((resolve) => {
        xhr.open("POST", `${base(ncrId)}?${params}`);
        xhr.setRequestHeader("Content-Type", file.type);

        xhr.upload.addEventListener("progress", (event) => {
            if (event.lengthComputable) onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        });
        xhr.addEventListener("load", () => {
            if (xhr.status === 401 && !isPublicPage(window.location.pathname)) redirectToLogin();
            try {
                resolve(JSON.parse(xhr.responseText));
            } catch {
                resolve({ ok: false, errors: { server: "The server sent an answer we could not read" } });
            }
        });
        xhr.addEventListener("error", () => resolve({ ok: false, errors: { network: "Could not reach the server" } }));
        xhr.addEventListener("abort", () => resolve({ ok: false, cancelled: true }));

        xhr.send(file);
    });

    return { promise, cancel: () => xhr.abort() };
}

// What the attachments panel needs, tied to one NCR. The panel only knows this shape, so the
// UI kit page can give it a fake one (js/services/fake-upload-service.js) instead.
export function createNcrAttachmentService(ncrId) {
    return {
        maxBytes: MAX_FILE_BYTES,
        acceptedTypes: ACCEPTED_TYPES,
        acceptedLabel: ACCEPTED_LABEL,
        list: () => listAttachments(ncrId),
        upload: (file, onProgress) => startUpload(ncrId, file, onProgress),
        addLink: (url) => addVideoLink(ncrId, url),
        remove: (attachment) => removeAttachment(ncrId, attachment.Id),
        fileUrl: (attachment) => downloadUrl(ncrId, attachment.Id)
    };
}
