import nodemailer from "nodemailer";
import { usersInGroup } from "../data/users.js";

// Credentials come from environment variables (see .env.example), never from the repo.
// If SMTP_HOST is not set, a throwaway Ethereal test inbox is used instead and the
// server log prints a link where you can read the email.
// They are read when an email is sent, so .env is already loaded by then.
const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const mailFrom = () => process.env.MAIL_FROM || "CrossFire NCR <ncr@crossfire.example>";

// The group that works on each stage. Close-out goes back to Quality.
const STAGE_GROUP = {
  Quality: "Quality",
  Engineering: "Engineering",
  Operations: "Operations",
  Procurement: "Procurement",
  "Quality Close-out": "Quality",
};

let transporterPromise = null;

function getTransporter(log) {
  if (!transporterPromise) {
    transporterPromise = createTransporter(log).catch((err) => {
      transporterPromise = null; // try again on the next email
      throw err;
    });
  }
  return transporterPromise;
}

async function createTransporter(log) {
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }

  const testAccount = await nodemailer.createTestAccount();
  log.info(`SMTP_HOST not set — sending email to Ethereal test inbox ${testAccount.user}`);
  return nodemailer.createTransport({
    host: testAccount.smtp.host,
    port: testAccount.smtp.port,
    secure: testAccount.smtp.secure,
    auth: { user: testAccount.user, pass: testAccount.pass },
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
  ));
}

export function ncrLink(ncr) {
  return `${appUrl()}/pages/ncr-details.html?id=${encodeURIComponent(ncr.Id)}`;
}

function buildMessage(ncr, stage) {
  const supplier = ncr.supplier?.supName || "N/A (WIP)";
  const item = ncr.product
    ? `${ncr.product.prodSAPNumber} — ${ncr.product.prodDescription}`
    : "Unknown item";
  const link = ncrLink(ncr);

  const text = [
    `NCR ${ncr.ncrNumber} is ready for ${stage}.`,
    "",
    `Supplier: ${supplier}`,
    `Item: ${item}`,
    "",
    `Open the NCR: ${link}`,
  ].join("\n");

  const html = `
    <p>NCR <strong>${escapeHtml(ncr.ncrNumber)}</strong> is ready for ${escapeHtml(stage)}.</p>
    <p>Supplier: ${escapeHtml(supplier)}<br>Item: ${escapeHtml(item)}</p>
    <p><a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 18px;background:#c8102e;color:#fff;text-decoration:none;border-radius:4px;">Open NCR ${escapeHtml(ncr.ncrNumber)}</a></p>
  `;

  return {
    subject: `NCR ${ncr.ncrNumber} is ready for ${stage}`,
    text,
    html,
  };
}

// Sends ONE email to everyone in the group that owns `stage`.
// Never throws: a failed email is logged but must not undo the submit.
export async function notifyNextGroup(ncr, stage, log) {
  const group = STAGE_GROUP[stage];
  const recipients = group ? usersInGroup(group).map((user) => user.usrEmail) : [];
  if (recipients.length === 0) {
    log.warn(`No users in the ${group ?? stage} group — no email sent for NCR ${ncr.ncrNumber}`);
    return { sent: false, recipients };
  }

  try {
    const transporter = await getTransporter(log);
    const info = await transporter.sendMail({
      from: mailFrom(),
      to: recipients,
      ...buildMessage(ncr, stage),
    });
    const preview = nodemailer.getTestMessageUrl(info);
    log.info(`Emailed ${group} about NCR ${ncr.ncrNumber}: ${recipients.join(", ")}${preview ? ` — preview: ${preview}` : ""}`);
    return { sent: true, recipients };
  } catch (err) {
    log.error(err, `Could not email ${group} about NCR ${ncr.ncrNumber}`);
    return { sent: false, recipients };
  }
}
