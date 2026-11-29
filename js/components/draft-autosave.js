// Draft autosave for the NCR form (C-056).
//
// Drafts are always kept in localStorage. When saveRemote is given (an existing
// NCR) the draft is also sent to the server's draft save, so it follows the NCR
// to other browsers. A new NCR has no id yet, so it stays on this device.
//
//   const autosave = setupAutosave({ form, id, collect, onStatus, saveRemote });
//   autosave.saveNow();   // the Save draft button
//   autosave.cancel();    // drop a save that is waiting (before a real save starts)
//   autosave.clear();     // after a real save, so the old draft is not restored

import { SAVE_STATUS } from "./notifications.js";

const DELAY_MS = 1500;

// Fired on document with detail { count } when the number of server drafts the
// signed-in user has becomes known or changes. The navigation shows its
// "draft saved" cue from it.
export const DRAFTS_CHANGED = "drafts-changed";
const keyFor = (id) => `fire-ncr:draft:${id ?? "new"}`;

// Returns { savedAt, data } or null. Storage can be blocked or hold bad JSON.
export function readDraft(id) {
    try {
        const draft = JSON.parse(localStorage.getItem(keyFor(id)));
        return draft?.savedAt && draft.data ? draft : null;
    } catch {
        return null;
    }
}

export function clearDraft(id) {
    try {
        localStorage.removeItem(keyFor(id));
    } catch {
        // Nothing stored, so nothing to clear
    }
}

/* Saves collect() a moment after the user stops typing. onStatus is called
   with (SAVE_STATUS.DRAFT_SAVED, iso) or (SAVE_STATUS.SAVE_FAILED, null, keptLocally).
   keptLocally is true when the server copy failed but this browser kept one.
   saveRemote(data) is optional and resolves to { ok }.
   watch is the element whose edits schedule a save (default: the form).
   storageId is the localStorage key (default: id).
   clearLocalOnRemote drops the local copy once the server copy is saved. */
export function setupAutosave({ form, id, collect, onStatus, saveRemote, watch = form, storageId = id, clearLocalOnRemote = false }) {
    let timer = null;

    async function saveNow() {
        clearTimeout(timer);
        timer = null;
        const savedAt = new Date().toISOString();
        const data = collect();
        let stored = true;
        try {
            localStorage.setItem(keyFor(storageId), JSON.stringify({ savedAt, data }));
        } catch {
            stored = false;
        }

        let sent = false;
        if (saveRemote) {
            try {
                sent = Boolean((await saveRemote(data))?.ok);
            } catch {
                sent = false;
            }
        }

        // The server now holds this draft, so the local copy would only be offered again as stale
        if (sent && clearLocalOnRemote) clearDraft(storageId);

        // With a server copy wanted, only a server copy counts as saved
        const saved = saveRemote ? sent : stored;
        if (saved) onStatus(SAVE_STATUS.DRAFT_SAVED, savedAt);
        else onStatus(SAVE_STATUS.SAVE_FAILED, null, stored);
    }

    function schedule() {
        clearTimeout(timer);
        timer = setTimeout(saveNow, DELAY_MS);
    }

    // input for typing, change for radios and the hidden value of a picker
    watch.addEventListener("input", schedule);
    watch.addEventListener("change", schedule);

    function cancel() {
        clearTimeout(timer);
        timer = null;
    }

    return {
        saveNow,
        cancel,
        clear() {
            cancel();
            clearDraft(storageId);
        }
    };
}
