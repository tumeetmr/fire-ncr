/* Fills the recent activity rail card (css/organisms/rail-card.css) from an
   NCR's history. Used on the details and edit pages. */
import { formatDateTime, formatUserName } from "../utils/formatters.js";

// Show the newest few history events in the rail's recent activity card
export function showRecentActivity(historyItems) {
    const list = document.querySelector("#rail-activity");
    const empty = document.querySelector("#rail-activity-empty");
    if (historyItems.length === 0) return;

    const newestFirst = [...historyItems].reverse().slice(0, 5);
    list.replaceChildren(...newestFirst.map((event) => {
        const item = document.createElement("li");

        const time = document.createElement("time");
        time.dateTime = event.hstTimestamp;
        time.textContent = formatDateTime(event.hstTimestamp);

        const text = document.createElement("span");
        text.textContent = `${event.hstAction || "Change recorded"} by ${formatUserName(event.user)}`;

        item.append(time, text);
        return item;
    }));
    list.hidden = false;
    empty.hidden = true;
}
