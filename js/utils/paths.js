// Every page address, kept in one place. Nothing here imports another module,
// so any file can import it (js/services/access.js included).

export const PAGES = {
    home: "/index.html",
    login: "/pages/login.html",
    register: "/pages/register.html",
    dashboard: "/pages/dashboard.html",
    suppliers: "/pages/suppliers.html",
    users: "/pages/users.html",
    setPassword: "/pages/set-password.html",
    help: "/pages/help.html",
    ncrEdit: "/pages/ncr-edit.html",
    ncrDetails: "/pages/ncr-details.html",
    ncrReport: "/pages/ncr-report.html"
};

// A page address with ?id= and any extra query values, e.g. ncrUrl(PAGES.ncrDetails, 5, { created: 1 })
function withId(page, id, extra = {}) {
    return `${page}?${new URLSearchParams({ id, ...extra })}`;
}

export const ncrDetailsUrl = (id, extra) => withId(PAGES.ncrDetails, id, extra);
export const ncrEditUrl = (id) => withId(PAGES.ncrEdit, id);
export const ncrReportUrl = (id) => withId(PAGES.ncrReport, id);

// A draft (an unsubmitted NCR, or an Engineering draft from ?draft=all) opens in the edit form,
// every other NCR on its details page
export const ncrUrl = (ncr) => (ncr.ncrIsDraft || ncr.ncrDraftSection ? ncrEditUrl(ncr.Id) : ncrDetailsUrl(ncr.Id));

// The id in this page's address, or null when it is missing or not a positive whole number
export function idFromUrl() {
    const id = new URLSearchParams(window.location.search).get("id");
    return /^[1-9]\d*$/.test(id ?? "") ? id : null;
}

// New NCR: the edit page with ?new makes an empty draft and opens it (js/pages/ncr-form.js)
export const NEW_NCR_URL = `${PAGES.ncrEdit}?new`;
export const isNewNcrUrl = (url) => url.pathname === PAGES.ncrEdit && url.searchParams.has("new");
