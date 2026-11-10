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
