const UPLOAD_TIME = 2400;

export function startFakeUpload(file, onProgress) {
    let elapsed = 0;
    const shouldFail = file.name.toLowerCase().includes("fail");
    let timer;
    let rejectUpload;

    const promise = new Promise((resolve, reject) => {
        rejectUpload = reject;
        timer = setInterval(() => {
            elapsed += 100;
            const progress = Math.min(100, Math.round((elapsed / UPLOAD_TIME) * 100));
            onProgress(progress);
            if (shouldFail && progress >= 60) {
                clearInterval(timer);
                rejectUpload(new Error("Fake upload failed"));
                return;
            }
            if (progress === 100) {
                clearInterval(timer);
                resolve({ id: crypto.randomUUID(), file });
            }
        }, 100);
    });

    return {
        promise,
        cancel() {
            clearInterval(timer);
            const error = new Error("Upload cancelled");
            error.code = "CANCELLED";
            rejectUpload(error);
        }
    };
}

// A stand-in for the real attachments service (js/services/attachment-service.js), used by the
// UI kit page, which has no NCR. Same shape; nothing is saved anywhere.
export function createDemoAttachmentService() {
    let nextId = 1;
    const make = (fields) => ({
        Id: nextId++,
        attFileName: null,
        attLocation: null,
        attDescription: null,
        uploadedBy: { usrFirstName: "Demo", usrLastName: "User" },
        attUploadedDate: new Date().toISOString(),
        ...fields
    });
    const typeFor = (file) => file.type.startsWith("image/") ? "Picture" : "Document";

    return {
        maxBytes: 25 * 1024 * 1024,
        acceptedTypes: ["application/pdf", "image/jpeg", "image/png", "image/webp", "video/mp4"],
        acceptedLabel: "PDF, JPG, PNG, WEBP or MP4",
        list: async () => ({ ok: true, data: [] }),
        upload(file, onProgress) {
            const upload = startFakeUpload(file, onProgress);
            return {
                promise: upload.promise
                    .then(() => ({ ok: true, data: make({ attType: typeFor(file), attFileName: file.name, attLocation: URL.createObjectURL(file) }) }))
                    .catch((error) => error.code === "CANCELLED"
                        ? { ok: false, cancelled: true }
                        : { ok: false, errors: { file: "Upload failed. Try again." } }),
                cancel: upload.cancel
            };
        },
        addLink: async (url) => ({ ok: true, data: make({ attType: "Video Link", attLocation: url }) }),
        remove: async () => ({ ok: true }),
        fileUrl: (attachment) => attachment.attLocation
    };
}
