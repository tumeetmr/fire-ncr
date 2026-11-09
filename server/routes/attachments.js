// Attachment routes: pictures and documents on an NCR, stored in Vercel Blob.
// Field names follow docs/data-model.md and shapes follow docs/api-contract.md.
//
// The browser sends the file itself as the request body (not a form), with the file's type as
// Content-Type and the original name in ?fileName=. Everything is checked here again, because a
// request does not have to come from our page: the size, and the type from the file's first bytes
// (the Content-Type and the file name's extension are only what the sender claims).

import { randomUUID } from "node:crypto";
import { put, del } from "@vercel/blob";
import { ok, fail } from "../lib/respond.js";
import { transaction } from "../db/index.js";
import { getNcrById } from "../db/ncr-repo.js";
import { listAttachmentsForNCR, getAttachment, insertAttachment, deleteAttachment } from "../db/attachment-repo.js";
import { appendHistory, ACTIONS } from "../lib/audit.js";
import { maxLength } from "../lib/validation.js";

// Vercel refuses a function request body over 4.5 MB, so the limit stays under it
export const MAX_BYTES = 4 * 1024 * 1024;

// The only types accepted. signatures: the bytes the file must begin with (also: more bytes at offset `at`).
// No SVG or HTML: those can run scripts when the Blob URL is opened.
const FILE_TYPES = [
  { mime: "image/jpeg", ext: "jpg", attType: "Picture", signatures: [{ bytes: [0xff, 0xd8, 0xff] }] },
  { mime: "image/png", ext: "png", attType: "Picture", signatures: [{ bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }] },
  { mime: "image/gif", ext: "gif", attType: "Picture", signatures: [{ bytes: [...Buffer.from("GIF87a")] }, { bytes: [...Buffer.from("GIF89a")] }] },
  { mime: "image/webp", ext: "webp", attType: "Picture", signatures: [{ bytes: [...Buffer.from("RIFF")], also: { at: 8, bytes: [...Buffer.from("WEBP")] } }] },
  { mime: "application/pdf", ext: "pdf", attType: "Document", signatures: [{ bytes: [...Buffer.from("%PDF-")] }] },
];
const ALLOWED_LIST = "JPEG, PNG, GIF, WebP or PDF";

function startsWith(buffer, bytes, at = 0) {
  return buffer.length >= at + bytes.length && bytes.every((byte, i) => buffer[at + i] === byte);
}

// The type the file really is, from its first bytes, or null
function sniffType(buffer) {
  return FILE_TYPES.find((type) => type.signatures.some(({ bytes, also }) =>
    startsWith(buffer, bytes) && (!also || startsWith(buffer, also.bytes, also.at)))) ?? null;
}

// "image/jpeg; charset=x" -> "image/jpeg"
function mediaType(header) {
  return String(header ?? "").split(";")[0].trim().toLowerCase();
}

// The original name, for showing only. Control characters are dropped; blank means none.
function cleanFileName(value) {
  const name = String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return name || null;
}

function notFound(reply, id) {
  return reply.code(404).send(fail({ _form: `NCR ${id} was not found` }));
}

// Sets who changed the NCR last, like saving a section does
function touchNcr(run, ncrId, userId) {
  return run("UPDATE ncr SET ncrUpdatedAt = $1, ncrUpdatedByUserId = $2 WHERE Id = $3",
    [new Date().toISOString(), userId, Number(ncrId)]);
}

export default async function attachmentRoutes(app) {
  // Any file body arrives as a Buffer (only in this plugin; JSON still uses the parser in server/app.js).
  // bodyLimit stops reading as soon as the body is too big, before it is all in memory.
  app.addContentTypeParser("*", { parseAs: "buffer", bodyLimit: MAX_BYTES }, (request, body, done) => done(null, body));

  // Fastify's own refusals (body too big, no body) come back in our shape instead of as a 500
  app.setErrorHandler((error, request, reply) => {
    if (error.code === "FST_ERR_CTP_BODY_TOO_LARGE") {
      return reply.code(400).send(fail({ file: `The file must be ${MAX_BYTES / 1024 / 1024} MB or smaller` }));
    }
    if (error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(400).send(fail({ file: "Send the file as the request body" }));
    }
    request.log.error(error);
    return reply.code(500).send(fail({ server: "Something went wrong" }));
  });

  app.get("/api/ncrs/:id/attachments", async (request, reply) => {
    const { id } = request.params;
    if (!(await getNcrById(id))) return notFound(reply, id);
    return ok(await listAttachmentsForNCR(id));
  });

  app.post("/api/ncrs/:id/attachments", async (request, reply) => {
    const { id } = request.params;
    const ncr = await getNcrById(id);
    if (!ncr) return notFound(reply, id);
    if (ncr.ncrStatus === "Closed") {
      return reply.code(400).send(fail({ _form: "This NCR is Closed, so its attachments cannot be changed" }));
    }

    const body = request.body;
    const fileName = cleanFileName(request.query.fileName);
    const description = String(request.query.attDescription ?? "").trim() || null;

    const errors = {};
    if (!Buffer.isBuffer(body) || body.length === 0) {
      errors.file = "Choose a file to upload";
    } else if (body.length > MAX_BYTES) {
      errors.file = `The file must be ${MAX_BYTES / 1024 / 1024} MB or smaller`;
    }
    const type = errors.file ? null : sniffType(body);
    if (!errors.file && !type) {
      errors.file = `The file must be ${ALLOWED_LIST}`;
    } else if (type && mediaType(request.headers["content-type"]) !== type.mime) {
      errors.file = `The file is ${type.ext.toUpperCase()}, but was sent as ${mediaType(request.headers["content-type"]) || "no type"}`;
    }
    if (!maxLength(fileName, 255)) errors.fileName = "File name must be 255 characters or fewer";
    if (!maxLength(description, 255)) errors.attDescription = "Description must be 255 characters or fewer";
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    // The path is made up here and never uses the user's file name (which could hold "../",
    // clash with another file, or say something we would not want in a URL)
    const blob = await put(`ncr-${ncr.Id}/${randomUUID()}.${type.ext}`, body, {
      access: "public",
      contentType: type.mime,
      addRandomSuffix: false,
    });

    let attachmentId;
    try {
      // The row and its history row are saved together, or not at all
      attachmentId = await transaction(async (run) => {
        const newId = await insertAttachment({
          attNCRId: ncr.Id,
          attType: type.attType,
          attFileName: fileName,
          attLocation: blob.url,
          attDescription: description,
          attUploadedByUserId: request.currentUser.Id,
        }, run);
        await appendHistory({ ncrId: ncr.Id, userId: request.currentUser.Id, action: ACTIONS.attachmentAdded }, run);
        await touchNcr(run, ncr.Id, request.currentUser.Id);
        return newId;
      });
    } catch (error) {
      // Nothing points at the file, so it is removed again
      await del(blob.url).catch((delError) => request.log.error(delError));
      throw error;
    }

    return reply.code(201).send(ok(await getAttachment(ncr.Id, attachmentId)));
  });

  app.delete("/api/ncrs/:id/attachments/:attachmentId", async (request, reply) => {
    const { id, attachmentId } = request.params;
    const ncr = await getNcrById(id);
    if (!ncr) return notFound(reply, id);
    if (ncr.ncrStatus === "Closed") {
      return reply.code(400).send(fail({ _form: "This NCR is Closed, so its attachments cannot be changed" }));
    }
    const attachment = await getAttachment(ncr.Id, attachmentId);
    if (!attachment) return reply.code(404).send(fail({ _form: `Attachment ${attachmentId} was not found on NCR ${id}` }));

    await transaction(async (run) => {
      await deleteAttachment(attachment.Id, run);
      await appendHistory({ ncrId: ncr.Id, userId: request.currentUser.Id, action: ACTIONS.attachmentRemoved }, run);
      await touchNcr(run, ncr.Id, request.currentUser.Id);
    });

    // The row is gone, so the file is too. If Blob fails, the file is only left unused (logged).
    if (attachment.attType !== "Video Link") {
      await del(attachment.attLocation).catch((error) => request.log.error(error));
    }

    return ok(attachment);
  });
}
