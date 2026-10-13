// Inline icons so the nav needs no icon library. They inherit the link colour.
const icons = {
    plus: `<path d="M12 5v14M5 12h14"/>`,
    dashboard: `<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>`,
    list: `<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>`,
    help: `<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>`
};

function icon(name) {
    return `<svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icons[name]}</svg>`;
}

export function renderNavigation() {
    const currentPath = window.location.pathname;

    const app = document.createElement("div");
    app.className = "app";

    app.innerHTML = `
        <header class="app__topbar">
            <a class="app__brand" href="/index.html">
                <span class="app__brand-mark">
                    <img src="/assets/images/crossfire-wordmark.png" alt="Crossfire" width="600" height="143">
                </span>
                <span class="app__brand-name">Fire-NCR</span>
                <span class="app__brand-tagline">Non-Conformance Reports</span>
            </a>
        </header>

        <nav class="app__sidebar" aria-label="Main navigation">
            <a class="app__sidebar-cta" href="/pages/ncr-create.html">${icon("plus")}New NCR</a>

            <a href="/pages/dashboard.html">${icon("dashboard")}Dashboard</a>
            <a href="/pages/ncr-history.html">${icon("list")}NCR list</a>

            <p class="app__sidebar-label">Support</p>
            <a href="/pages/help.html">${icon("help")}Help</a>

            <p class="app__sidebar-footer">OPS-00011 · Rev 013</p>
        </nav>

        <div class="app__content"></div>
    `;

    app.querySelectorAll(".app__sidebar a").forEach(link => {
        if (link.pathname === currentPath) {
            link.classList.add("is-active");
            link.setAttribute("aria-current", "page");
        }
    });

    const main = document.querySelector("#main");

    if (main) {
        app.querySelector(".app__content").appendChild(main);
    }

    document.body.prepend(app);

    // The skip link must be the very first thing in <body>, before the frame
    const skipLink = document.createElement("a");
    skipLink.href = "#main";
    skipLink.className = "skip-link";
    skipLink.textContent = "Skip to main content";
    document.body.prepend(skipLink);
}
