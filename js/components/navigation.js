export function renderNavigation() {
  const currentPath = window.location.pathname;

  const navigation = document.createElement("div");
  navigation.innerHTML = `
    <a href="#main" class="skip-link">Skip to main content</a>

    <nav class="sidebar">
      <a href="/index.html">Dashboard</a>
      <a href="/pages/ncr-history.html">NCR list</a>
      <a href="/pages/ncr-create.html">New NCR</a>
      <a href="/pages/help.html">Help</a>
    </nav>
  `;

  navigation.querySelectorAll(".sidebar a").forEach(link => {
    if (link.pathname === currentPath) {
      link.classList.add("is-active");
    }
  });

  document.body.prepend(navigation);
}
