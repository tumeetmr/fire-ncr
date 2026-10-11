export function renderNavigation() {
    const currentPath = window.location.pathname;

    const app = document.createElement("div");
    app.className = "app";

    app.innerHTML = `
        <header class="app__topbar">
            <a href="/index.html">Fire-NCR</a>
        </header>

        <nav class="app__sidebar" aria-label="Main navigation">
            <a href="#main" class="skip-link">Skip to main content</a>
            <a href="/pages/dashboard.html">Dashboard</a>
            <a href="/pages/ncr-history.html">NCR list</a>
            <a href="/pages/ncr-create.html">New NCR</a>
            <a href="/pages/help.html">Help</a>
        </nav>

        <div class="app__content"></div>
    `;

    app.querySelectorAll(".app__sidebar a").forEach(link => {
        if (link.pathname === currentPath) {
            link.classList.add("is-active");
        }
    });

    const main = document.querySelector("#main");

    if (main) {
        app.querySelector(".app__content").appendChild(main);
    }

    document.body.prepend(app);
}
