/* One row of the suppliers and products table (C-044), built from a catalog
   item. Same cell types as the NCR log (css/molecules/table-cells.css).
   textContent only: names come from users.

   An item looks like:
   { kind: "Product", name: "Vibrating screen side plate", sap: "004512", usedWith: ["Acme Steel"], ncrCount: 2 }
   { kind: "Supplier", name: "Acme Steel", sap: "", usedWith: [], ncrCount: 5 } */

export const CATEGORIES = ["Product", "Supplier"];

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function cell(label, content) {
    const td = document.createElement("td");
    td.dataset.label = label;
    td.append(content);
    return td;
}

// Products and suppliers in one list. A product is "used with" the suppliers of
// the NCRs raised against it; a supplier has no such list.
export function buildCatalog(lookups, ncrs) {
    const suppliersByProduct = new Map();
    const countByProduct = new Map();
    const countBySupplier = new Map();

    for (const ncr of ncrs) {
        const productId = ncr.product?.Id;
        if (productId !== undefined) {
            countByProduct.set(productId, (countByProduct.get(productId) ?? 0) + 1);
            if (ncr.supplier) {
                if (!suppliersByProduct.has(productId)) suppliersByProduct.set(productId, new Map());
                suppliersByProduct.get(productId).set(ncr.supplier.Id, ncr.supplier.supName);
            }
        }
        if (ncr.supplier) countBySupplier.set(ncr.supplier.Id, (countBySupplier.get(ncr.supplier.Id) ?? 0) + 1);
    }

    const products = lookups.products.map(product => ({
        kind: "Product",
        id: product.Id,
        name: product.prodDescription,
        sap: product.prodSAPNumber,
        suppliers: [...(suppliersByProduct.get(product.Id) ?? new Map())].map(([id, name]) => ({ id, name })),
        ncrCount: countByProduct.get(product.Id) ?? 0
    }));
    const suppliers = lookups.suppliers.map(supplier => ({
        kind: "Supplier",
        id: supplier.Id,
        name: supplier.supName,
        sap: "",
        suppliers: [],
        ncrCount: countBySupplier.get(supplier.Id) ?? 0
    }));
    return [...products, ...suppliers];
}

export function buildCatalogRow(item) {
    const row = document.createElement("tr");

    const main = el("div", "cell-main");
    main.append(el("strong", "cell-main__title", item.name));
    if (item.sap) main.append(el("span", "cell-main__detail mono", `SAP ${item.sap}`));

    const category = el("div", "cell-chips");
    category.append(el("span", `chip ${item.kind === "Product" ? "chip--blue" : "chip--grey"}`, item.kind));

    const usedWith = el("div", "cell-text", item.suppliers.map(s => s.name).join(", ") || "—");

    row.append(
        cell("Name", main),
        cell("Category", category),
        cell("Used with", usedWith),
        cell("NCRs", el("div", "cell-text", String(item.ncrCount)))
    );
    return row;
}

// The supplier filter keeps a supplier, and the products its NCRs were raised on
export function matchesCatalog(item, { search, category, supplierId }) {
    if (category && item.kind !== category) return false;
    if (supplierId) {
        const keep = item.kind === "Supplier"
            ? String(item.id) === supplierId
            : item.suppliers.some(s => String(s.id) === supplierId);
        if (!keep) return false;
    }
    if (search) {
        const haystack = [item.name, item.sap, item.kind, ...item.suppliers.map(s => s.name)].join(" ").toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
    }
    return true;
}

// A cell that starts with = + - or @ would run as a formula in Excel, so put a ' in front
function csvCell(value) {
    let text = String(value ?? "");
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
}

// Downloads the given items as a CSV that opens in Excel (BOM so accents survive)
export function exportCatalogCsv(items) {
    const header = ["Category", "Name", "SAP number", "Used with", "NCRs"];
    const lines = items.map(item => [item.kind, item.name, item.sap, item.suppliers.map(s => s.name).join("; "), item.ncrCount]);

    const csv = [header, ...lines].map(line => line.map(csvCell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    link.download = `suppliers-products-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
}
