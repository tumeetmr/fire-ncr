/* A QR code as an SVG, so it stays sharp on paper. The encoding is done by the qrcode-generator
   library (MIT, v2.0.4), kept in js/vendor/ because the site has no build step. */
import { qrcode } from "../vendor/qrcode-generator.js";

const SVG_NS = "http://www.w3.org/2000/svg";
// The white border a scanner needs around the code, in squares
const QUIET_ZONE = 4;

// url must be ASCII (new URL(...).href is). label is read out by screen readers.
export function qrCode(url, label) {
    const code = qrcode(0, "M"); // 0: the smallest size that fits the text
    code.addData(url);
    code.make();

    const count = code.getModuleCount();
    const size = count + QUIET_ZONE * 2;
    let squares = "";
    for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
            if (code.isDark(row, col)) squares += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
        }
    }

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", label);
    svg.setAttribute("shape-rendering", "crispEdges");
    const background = document.createElementNS(SVG_NS, "rect");
    background.setAttribute("width", size);
    background.setAttribute("height", size);
    background.setAttribute("fill", "#fff");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", squares);
    path.setAttribute("fill", "#000");
    svg.append(background, path);
    return svg;
}
