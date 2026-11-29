// Help centre (pages/help.html): search, the phone contents toggle, and marking
// the topic on screen in the contents list.
import { initSearch } from "../components/search.js";

const nav = document.querySelector(".help-nav");
const toggle = nav.querySelector(".help-nav__toggle");
const searchForm = nav.querySelector("[data-search]");
const searchInput = nav.querySelector("#help-search");
const empty = document.querySelector(".help-empty");
const cards = document.querySelector(".help-cards");
const sections = [...document.querySelectorAll("[data-help-section]")];
const articles = [...document.querySelectorAll("[data-help-article]")];
const navLinks = new Map([...nav.querySelectorAll('a[href^="#"]')].map((link) => [link.hash.slice(1), link]));

// == Phones: "Browse topics" opens and closes the list; choosing a topic closes it

function setNavOpen(open) {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
}

toggle.addEventListener("click", () => setNavOpen(!nav.classList.contains("is-open")));
nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setNavOpen(false);
});

// == Search: show only the articles that contain every word typed

const searchText = new Map(articles.map((article) => [article, article.textContent.toLowerCase()]));

function applySearch() {
    const words = searchInput.value.toLowerCase().split(/\s+/).filter(Boolean);
    const searching = words.length > 0;

    for (const article of articles) {
        const text = searchText.get(article);
        const match = words.every((word) => text.includes(word));
        article.hidden = !match;
        navLinks.get(article.id)?.closest("li").toggleAttribute("hidden", !match);
    }
    for (const section of sections) {
        section.hidden = !section.querySelector("[data-help-article]:not([hidden])");
    }
    // The group names in the contents follow their lists
    for (const group of nav.querySelectorAll(".help-nav__group")) {
        group.hidden = !group.nextElementSibling.querySelector("li:not([hidden])");
    }

    const found = articles.filter((article) => !article.hidden).length;
    cards.hidden = searching;
    empty.hidden = found > 0;
    empty.textContent = found ? "" : `Nothing matches "${searchInput.value.trim()}". Try another word, or contact the help desk at extension 4455.`;
    // On a phone, open the list so the matching topics show
    if (searching) setNavOpen(true);
}

initSearch(nav);
searchInput.addEventListener("input", applySearch);
searchForm.addEventListener("search", applySearch);

// == The article on screen is marked in the contents list

let current = null;
const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        current?.removeAttribute("aria-current");
        current = navLinks.get(entry.target.id) ?? null;
        current?.setAttribute("aria-current", "location");
    }
}, { rootMargin: "-20% 0px -70% 0px" });
articles.forEach((article) => observer.observe(article));
