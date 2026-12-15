// Emails (P3-7). One transport for the whole server, one sendEmail that never throws, and one
// branded template (Crossfire navy and blue, the same tokens as css/variables.css) for every email.
//
//   sendEmail({ to, subject, text, html, notificationId })  redirect, send, write email_log; never throws
//   noticeEmail(notice, user)                               { subject, text, html } for one notice and one person
//   accountEmail(user)                                      { subject, text, html } for a new account
//
// Env (docs/setup.md -> Email): GMAIL_USER and GMAIL_APP_PASSWORD send through the team Gmail account;
// without them every email goes to a throwaway Ethereal inbox (the preview link is in email_log).
// EMAIL_REDIRECT_TO sends every email to that one inbox instead. APP_URL is the start of every link.

import fs from "node:fs/promises";
import nodemailer from "nodemailer";
import { insertEmailLog } from "../db/email-log-repo.js";

// == The page addresses an email links to: the same paths as js/utils/paths.js PAGES
const PATHS = {
    ncrEdit: "/pages/ncr-edit.html",
    ncrDetails: "/pages/ncr-details.html",
    login: "/pages/login.html",
    logo: "/assets/images/crossfire-wordmark.png",
};

// == Brand colours (css/variables.css). Email clients ignore CSS variables, so they are written out here.
const C = {
    navy: "#173451",
    navyDeep: "#0E2338",
    blue: "#5897C9",
    blueStrong: "#1F5F99",
    blueOnNavy: "#A9CBE8",
    soft: "#E8F1F9",
    ink: "#142435",
    muted: "#5B6B7C",
    line: "#E2E8EF",
    page: "#F4F6F8",
    white: "#FFFFFF",
    amberSoft: "#FEF3C7",
    amber: "#B45309",
};

// == The coloured tag in the header, by notice.tag: the stage colours of the app (--stage-*)
const TAGS = {
    Quality: { bg: "#4F81BD", fg: C.white },
    Engineering: { bg: "#9BBB59", fg: C.navyDeep },
    Purchasing: { bg: "#F79646", fg: C.navyDeep },
    "Close-out": { bg: C.blue, fg: C.navyDeep },
    Closed: { bg: "#2E7D32", fg: C.white },
    "Re-inspection failed": { bg: "#C62828", fg: C.white },
    "New account": { bg: C.blue, fg: C.navyDeep },
};

const FONT = `'IBM Plex Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;
const MONO = `'IBM Plex Mono', Consolas, Menlo, monospace`;
const LOGO_CID = "crossfire-logo@fire-ncr";

// == The start of every link: APP_URL, else the Vercel deployment, else the local server
export function appUrl() {
    const url = process.env.APP_URL
        || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
    return url.replace(/\/+$/, "");
}

export const ncrLink = (id, page = "ncrEdit") => `${appUrl()}${PATHS[page]}?${new URLSearchParams({ id })}`;

// == The request waits for its emails, so a mail server that does not answer must not hold it for long
// == (Nodemailer's own limits are minutes). SEND_LIMIT covers the whole send, making the Ethereal inbox too.
const TIMEOUTS = { connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000 };
const SEND_LIMIT = 10000;

function withinLimit(promise) {
    let timer;
    const limit = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`The mail server did not answer within ${SEND_LIMIT / 1000} seconds`)), SEND_LIMIT);
    });
    return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

// == The seeded people's addresses are not real: never send real email there
const SAMPLE_DOMAIN = "@firencr.com";

// == Transport: made once and reused. Gmail when the team account is set up, otherwise Ethereal.
let transportPromise = null;

async function makeTransport() {
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
        return {
            from: `"Fire-NCR" <${process.env.GMAIL_USER}>`,
            transport: nodemailer.createTransport({
                service: "gmail",
                ...TIMEOUTS,
                auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
            }),
        };
    }
    const test = await nodemailer.createTestAccount();
    console.log(`Email: no Gmail account set, sending to the Ethereal inbox ${test.user}`);
    return {
        from: `"Fire-NCR" <${test.user}>`,
        transport: nodemailer.createTransport({
            host: "smtp.ethereal.email", port: 587, auth: { user: test.user, pass: test.pass }, ...TIMEOUTS,
        }),
    };
}

function getTransport() {
    // A failed start (no network for Ethereal) is tried again with the next email
    transportPromise ??= makeTransport().catch((error) => {
        transportPromise = null;
        throw error;
    });
    return transportPromise;
}

// == The logo goes inside the email (cid), so it shows even when APP_URL is localhost.
// == If the file cannot be read (a server bundle without assets/), the email links to the site's copy.
let logoPromise = null;
function getLogo() {
    logoPromise ??= fs.readFile(new URL(`../..${PATHS.logo}`, import.meta.url)).catch(() => null);
    return logoPromise;
}

// == Hands one email to the mail server. Throws when it cannot
async function deliver({ to, subject, text, html }) {
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD && to.toLowerCase().endsWith(SAMPLE_DOMAIN)) {
        throw new Error(`Not sent: ${SAMPLE_DOMAIN} addresses are not real. Set EMAIL_REDIRECT_TO`);
    }
    const [{ transport, from }, logo] = await Promise.all([getTransport(), getLogo()]);
    return transport.sendMail({
        from,
        to,
        subject,
        text,
        // html is a function of the logo's address, so the template does not care where it comes from
        html: html(logo ? `cid:${LOGO_CID}` : `${appUrl()}${PATHS.logo}`),
        attachments: logo
            ? [{ filename: "crossfire.png", content: logo, cid: LOGO_CID, contentDisposition: "inline" }]
            : [],
    });
}

// == Sends one email and writes it to email_log. Never throws: a failed email must not undo a save.
// == Returns { ok, previewUrl, error }.
export async function sendEmail({ to, subject, text, html, notificationId = null }) {
    const redirectTo = process.env.EMAIL_REDIRECT_TO?.trim();
    const log = { emlNotificationId: notificationId, emlTo: to, emlSubject: subject };
    let result;

    try {
        const info = await withinLimit(deliver({ to: redirectTo || to, subject, text, html }));
        const previewUrl = nodemailer.getTestMessageUrl(info) || null;
        if (previewUrl) console.log(`Email to ${to}: ${previewUrl}`);
        result = { ok: true, previewUrl, error: null };
        Object.assign(log, { emlStatus: "sent", emlPreviewUrl: previewUrl });
    } catch (error) {
        console.error(`Email to ${to} failed (${subject}):`, error);
        result = { ok: false, previewUrl: null, error: error.message };
        Object.assign(log, { emlStatus: "failed", emlError: error.message });
    }

    try {
        await insertEmailLog(log);
    } catch (error) {
        console.error("Could not write email_log:", error);
    }
    return result;
}

// =====================================================================================
// The template. Email clients need tables and inline styles; anything else is dropped.
// =====================================================================================

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ESCAPES[ch]);

function factRows(facts) {
    return facts.map(([label, value], index) => `
        <tr>
          <td style="padding:${index ? "10px" : "0"} 0 0;font-family:${FONT};font-size:11px;line-height:16px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${C.muted};width:150px;vertical-align:top;">${esc(label)}</td>
          <td style="padding:${index ? "10px" : "0"} 0 0;font-family:${FONT};font-size:14px;line-height:20px;font-weight:600;color:${C.ink};vertical-align:top;">${esc(value)}</td>
        </tr>`).join("");
}

// Everything every email has: logo, navy header with the tag, greeting, facts, the button and the footer
function layout({ preheader, eyebrow, headline, tag, greeting, lead, facts = [], button, linkNote, reason, redirect }) {
    const tagColours = TAGS[tag] ?? TAGS["Close-out"];
    return (logoSrc) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(headline)}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  @media (max-width: 620px) {
    .card { width: 100% !important; }
    .pad { padding-left: 20px !important; padding-right: 20px !important; }
    .headline { font-size: 22px !important; line-height: 28px !important; }
  }
  a.btn:hover { background-color: ${C.navy} !important; border-color: ${C.navy} !important; }
</style>
</head>
<body style="margin:0;padding:0;background-color:${C.page};-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page};">${esc(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background-color:${C.page};">
    <tr>
      <td align="center" style="padding:32px 12px;">
        <table role="presentation" class="card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
${redirect ? `
          <tr>
            <td class="pad" style="padding:10px 16px;background-color:${C.amberSoft};border:1px solid #F5D98B;border-radius:6px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.amber};">
              <strong>Demo copy.</strong> This email was meant for ${esc(redirect)}.
            </td>
          </tr>
          <tr><td style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>` : ""}
          <tr>
            <td style="background-color:${C.white};border:1px solid ${C.line};border-radius:10px;overflow:hidden;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">

                <!-- Logo -->
                <tr>
                  <td class="pad" style="padding:22px 32px;background-color:${C.white};border-radius:10px 10px 0 0;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="left" style="vertical-align:middle;">
                          <img src="${logoSrc}" width="150" height="36" alt="Crossfire" style="display:block;border:0;outline:none;width:150px;height:auto;max-width:150px;">
                        </td>
                        <td align="right" style="vertical-align:middle;font-family:${FONT};font-size:11px;line-height:16px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.muted};">
                          Fire-NCR
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Navy header -->
                <tr>
                  <td class="pad" bgcolor="${C.navy}" style="padding:28px 32px 26px;background-color:${C.navy};background-image:linear-gradient(135deg, ${C.navy} 0%, ${C.navyDeep} 100%);border-bottom:4px solid ${C.blue};">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="font-family:${MONO};font-size:12px;line-height:16px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:${C.blueOnNavy};padding-bottom:10px;">${esc(eyebrow)}</td>
                      </tr>
                    </table>
                    <h1 class="headline" style="margin:0 0 16px;font-family:${FONT};font-size:24px;line-height:31px;font-weight:700;color:${C.white};">${esc(headline)}</h1>
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td bgcolor="${tagColours.bg}" style="padding:5px 12px;background-color:${tagColours.bg};border-radius:999px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;color:${tagColours.fg};">${esc(tag)}</td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Message -->
                <tr>
                  <td class="pad" style="padding:30px 32px 8px;font-family:${FONT};color:${C.ink};">
                    <p style="margin:0 0 12px;font-size:16px;line-height:24px;font-weight:600;">${esc(greeting)}</p>
                    ${lead.map((line) => `<p style="margin:0 0 12px;font-size:15px;line-height:23px;color:${C.ink};">${esc(line)}</p>`).join("")}
                  </td>
                </tr>
${facts.length ? `
                <!-- Facts -->
                <tr>
                  <td class="pad" style="padding:8px 32px 4px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.soft}" style="background-color:${C.soft};border-left:4px solid ${C.blueStrong};border-radius:6px;">
                      <tr>
                        <td style="padding:18px 20px;">
                          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${factRows(facts)}
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>` : ""}

                <!-- Button -->
                <tr>
                  <td class="pad" style="padding:26px 32px 8px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td bgcolor="${C.blueStrong}" style="border-radius:6px;background-color:${C.blueStrong};">
                          <a class="btn" href="${esc(button.url)}" target="_blank" style="display:inline-block;padding:13px 26px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:700;color:${C.white};text-decoration:none;border-radius:6px;border:1px solid ${C.blueStrong};">${esc(button.label)}&nbsp;&nbsp;&rarr;</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td class="pad" style="padding:10px 32px 30px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted};">
                    ${esc(linkNote ?? "Button not working? Copy this link into your browser:")}<br>
                    <a href="${esc(button.url)}" target="_blank" style="color:${C.blueStrong};text-decoration:underline;word-break:break-all;">${esc(button.url)}</a>
                  </td>
                </tr>

                <!-- Footer in the card -->
                <tr>
                  <td class="pad" bgcolor="${C.page}" style="padding:18px 32px;background-color:${C.page};border-top:1px solid ${C.line};border-radius:0 0 10px 10px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted};">
                    ${esc(reason)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Below the card -->
          <tr>
            <td align="center" style="padding:20px 16px 0;font-family:${FONT};font-size:11px;line-height:17px;color:${C.muted};">
              <strong style="color:${C.navy};">Fire-NCR</strong> &middot; Non-conformance reports for Crossfire<br>
              This message was sent automatically. Replies are not read.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// == The plain-text copy, for clients that do not show HTML (and for spam filters)
function plainText({ greeting, lead, linkLabel, url, reason, redirect }) {
    const demoNote = redirect ? [`Demo copy. This email was meant for ${redirect}.`, ""] : [];
    return [...demoNote, greeting, "", ...lead, "", `${linkLabel}: ${url}`, "", reason, "", "-- ", "Fire-NCR, non-conformance reports for Crossfire"].join("\n");
}

const firstName = (user) => user.usrFirstName || "there";
const fullName = (user) => [user.usrFirstName, user.usrLastName].filter(Boolean).join(" ");
const redirectNote = (user) => (process.env.EMAIL_REDIRECT_TO?.trim() ? `${fullName(user)} <${user.usrEmail}>` : null);

// == "Elexar Inc., 4 of 40 Crusher jaw mounting bracket": what the NCR is about, from what is filled in
function ncrSummary(ncr) {
    const parts = [];
    if (ncr.supName) parts.push(ncr.supName);
    const qty = ncr.ncrQuantityDefective != null && ncr.ncrQuantityReceived != null
        ? `${ncr.ncrQuantityDefective} of ${ncr.ncrQuantityReceived}` : null;
    const item = [qty, ncr.prodDescription].filter(Boolean).join(" ");
    if (item) parts.push(item);
    return parts.join(", ");
}

// == One email for one notice and one person. notice comes from notifyGroup (server/lib/notify.js),
// == with notice.ncr filled in by sendNoticeEmails: { Id, ncrNumber, supName, prodDescription,
// == ncrQuantityDefective, ncrQuantityReceived } and notice.sentBy (a user, or null).
// == Every notice uses this one template; the wording comes from the notice itself.
export function noticeEmail(notice, user) {
    const ncr = notice.ncr;
    const number = `NCR ${ncr.ncrNumber}`;
    const summary = ncrSummary(ncr);
    // "NCR 2026-012 is ready for Purchasing" -> "NCR 2026-012 (Elexar Inc., 4 of 40 ...) is ready for Purchasing."
    const sentence = `${summary ? notice.title.replace(number, () => `${number} (${summary})`) : notice.title}.`;
    const lead = notice.detail ? [sentence, `${notice.detail}.`] : [sentence];

    const linkId = notice.linkNcrId ?? ncr.Id;
    // A closed NCR has nothing left to fill in, so it opens on its details page
    const url = ncrLink(linkId, notice.type === "Closed" && !notice.linkNcrId ? "ncrDetails" : "ncrEdit");
    const reason = `You get this email because you are in the ${notice.group} group.`;
    const greeting = `Hi ${firstName(user)},`;

    const facts = [["NCR", ncr.ncrNumber]];
    if (ncr.supName) facts.push(["Supplier", ncr.supName]);
    if (ncr.prodDescription) facts.push(["Item", ncr.prodDescription]);
    if (ncr.ncrQuantityDefective != null && ncr.ncrQuantityReceived != null) {
        facts.push(["Defective", `${ncr.ncrQuantityDefective} of ${ncr.ncrQuantityReceived}`]);
    }
    if (notice.detail) {
        const [label, ...rest] = notice.detail.split(": ");
        facts.push(rest.length ? [label, rest.join(": ")] : ["Note", notice.detail]);
    }
    if (notice.sentBy) facts.push(["Sent by", fullName(notice.sentBy)]);

    const buttonLabel = notice.linkNcrId ? `Start NCR ${notice.title.split("Start NCR ")[1] ?? ""}`.trim() : `Open ${number}`;

    return {
        subject: notice.title,
        text: plainText({ greeting, lead, linkLabel: buttonLabel, url, reason, redirect: redirectNote(user) }),
        html: layout({
            preheader: lead.join(" "),
            eyebrow: `${number} · ${notice.type}`,
            headline: notice.title,
            tag: notice.tag,
            greeting,
            lead,
            facts,
            button: { label: buttonLabel, url },
            reason,
            redirect: redirectNote(user),
        }),
    };
}

// == The email to someone an Administrator just added (#520). The temporary password is never
// == emailed: the Administrator gives it to them.
export function accountEmail(user) {
    const url = `${appUrl()}${PATHS.login}`;
    const greeting = `Hi ${firstName(user)},`;
    const lead = [
        "An Administrator has made you a Fire-NCR account.",
        "Sign in with this email address and the temporary password your Administrator gives you. You will choose your own password the first time you sign in.",
    ];
    const groups = user.groups?.length ? user.groups.join(", ") : "No group yet (read-only)";
    const reason = `You get this email because a Fire-NCR account was made for ${user.usrEmail}. If you did not expect it, tell your Administrator.`;

    return {
        subject: "Your Fire-NCR account",
        text: plainText({ greeting, lead, linkLabel: "Sign in", url, reason, redirect: redirectNote(user) }),
        html: layout({
            preheader: "Your Fire-NCR account is ready. Sign in with the temporary password from your Administrator.",
            eyebrow: "Welcome",
            headline: "Your Fire-NCR account is ready",
            tag: "New account",
            greeting,
            lead,
            facts: [["Name", fullName(user)], ["Email", user.usrEmail], ["Groups", groups]],
            button: { label: "Sign in to Fire-NCR", url },
            reason,
            redirect: redirectNote(user),
        }),
    };
}
