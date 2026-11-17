/* Tabs behaviour (see css/molecules/tabs.css for the markup). Mark each tabs
   block with data-tabs and call initTabs() once. Only the selected tab is in
   the Tab order (roving tabindex); arrow keys move between tabs.

   Fires "tabchange" on the block with event.detail.tab (the new tab). */

function initTabsBlock(block) {
    const tabs = [...block.querySelectorAll(':scope > .tabs__list > [role="tab"]')];

    function select(tab, { focus = false } = {}) {
        for (const other of tabs) {
            const active = other === tab;
            other.setAttribute("aria-selected", String(active));
            other.tabIndex = active ? 0 : -1;
            document.getElementById(other.getAttribute("aria-controls")).hidden = !active;
        }
        if (focus) tab.focus();
        block.dispatchEvent(new CustomEvent("tabchange", { detail: { tab } }));
    }

    for (const tab of tabs) {
        tab.addEventListener("click", () => select(tab));
    }

    block.querySelector('[role="tablist"]').addEventListener("keydown", event => {
        const current = tabs.indexOf(document.activeElement);
        if (current === -1) return;

        let next;
        if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
        else if (event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        else return;

        event.preventDefault();
        select(tabs[next], { focus: true });
    });
}

export function initTabs(root = document) {
    for (const block of root.querySelectorAll("[data-tabs]")) {
        if (block.dataset.tabsReady) continue;
        block.dataset.tabsReady = "";
        initTabsBlock(block);
    }
}
