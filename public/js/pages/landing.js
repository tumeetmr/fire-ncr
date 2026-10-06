// Landing page behaviour: mobile menu, header shadow, and scroll reveals.

const root = document.documentElement;
root.classList.add("has-js");

const header = document.querySelector(".site-header");
const toggle = document.querySelector(".nav-toggle");
const menu = document.querySelector("#nav-menu");

function setMenuOpen(isOpen) {
  toggle.setAttribute("aria-expanded", String(isOpen));
  menu.classList.toggle("is-open", isOpen);
}

toggle.addEventListener("click", () => {
  setMenuOpen(toggle.getAttribute("aria-expanded") !== "true");
});

// Close the mobile menu after picking a link
menu.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    setMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setMenuOpen(false);
  }
});

function updateHeader() {
  header.classList.toggle("is-scrolled", window.scrollY > 8);
}

updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

// Fade sections in as they scroll into view. Siblings get a small stagger.
const revealItems = document.querySelectorAll(".reveal");

revealItems.forEach((item) => {
  const siblings = [...item.parentElement.children].filter((el) => el.classList.contains("reveal"));
  const index = siblings.indexOf(item);
  item.style.setProperty("--delay", `${Math.min(index, 6) * 70}ms`);
});

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
);

revealItems.forEach((item) => observer.observe(item));

document.querySelectorAll("[data-year]").forEach((el) => {
  el.textContent = new Date().getFullYear();
});
