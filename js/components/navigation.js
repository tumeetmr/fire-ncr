// Nav icons come from the shared sprite. They inherit the link colour.
function icon(name) {
    return `<svg class="icon nav-icon" aria-hidden="true" focusable="false"><use href="/assets/icons/sprite.svg#icon-${name}"></use></svg>`;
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
