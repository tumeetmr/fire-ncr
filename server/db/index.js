import { Pool, types } from "@neondatabase/serverless";

// == Connects to Neon (hosted Postgres). DATABASE_URL comes from .env locally and from Vercel in production
if (!process.env.DATABASE_URL) {
	throw new Error("DATABASE_URL is not set. Copy the Neon connection string into .env (see docs/setup.md).");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// == Postgres hands back Date objects; the API returns the same strings as before
const typeParsers = {
	[types.builtins.DATE]: (value) => value,                              // "2026-01-31"
	[types.builtins.TIMESTAMPTZ]: (value) => new Date(value).toISOString(), // "2026-01-31T09:00:00.000Z"
};
const typeConfig = { getTypeParser: (oid, format) => typeParsers[oid] ?? types.getTypeParser(oid, format) };

// == Postgres lowercases unquoted names (ncrNumber -> ncrnumber). This maps result keys back to the
// == camelCase names used in docs/data-model.md and docs/api-contract.md. Add a name here when a new
// == column or SQL alias has capital letters.
const CAMEL_NAMES = [
	"Id", "supName", "prodSAPNumber", "prodDescription",
	"usrFirstName", "usrLastName", "usrEmail", "usrActive", "usrPasswordHash", "usrMustChangePassword",
	"sesUserId", "sesTokenHash", "sesCreatedAt", "sesExpiresAt", "lgaEmail", "lgaAt", "grpName", "ugmUserId", "ugmGroupId",
	"isoDocumentNo", "isoTitle", "isoAuthor", "isoDocumentDate", "isoApprovedBy", "isoRevisionNo", "isoRevisionDate",
	"ncrNumber", "ncrIsoDocumentId", "ncrProcessType", "ncrSupplierId", "ncrProductId", "ncrPOProductionNo",
	"ncrSalesOrderNo", "ncrQuantityReceived", "ncrQuantityDefective", "ncrDefectDescription", "ncrItemMarked",
	"ncrEngineeringRequired", "ncrQualityUserId", "ncrQualityDate", "ncrStatus", "ncrIsDraft", "ncrArchivedDate",
	"ncrReplacementId", "ncrCancelReason", "ncrCreatedAt", "ncrCreatedByUserId", "ncrUpdatedAt", "ncrUpdatedByUserId",
	"engNCRId", "engDisposition", "engDispositionSteps", "engCustomerNotify", "engDrawingUpdate", "engOriginalRev",
	"engUpdatedRev", "engRevisionDate", "engEngineerUserId", "engDate",
	"purNCRId", "purDecision", "purCARRaised", "purCARNumber", "purFollowUpRequired", "purFollowUpType", "purFollowUpDate",
	"purReturnRequested", "purRMANumber", "purCarrierName", "purCarrierAccountNo", "purDisposeOnSite", "purReplacementDate",
	"purSapReturnDone", "purCreditExpected", "purBillSupplier", "purManagerUserId", "purDate",
	"cloNCRId", "cloReinspectAcceptable", "cloInspectorUserId", "cloInspectDate",
	"notNCRId", "notGroupId", "notType", "notMessage", "notCreatedByUserId", "notCreatedAt", "notReadAt",
	"hstNCRId", "hstUserId", "hstAction", "hstFromStage", "hstToStage", "hstFromStatus", "hstToStatus", "hstTimestamp",
	"emlNotificationId", "emlTo", "emlSubject", "emlStatus", "emlPreviewUrl", "emlError", "emlCreatedAt",
	"attNCRId", "attType", "attFileName", "attLocation", "attDescription", "attUploadedByUserId", "attUploadedDate",
	// aliases used in the repo queries
	"ncrId", "ncrStage", "ncrClosedAt", "supId", "prodId", "usrId", "repId", "repNumber", "replacedId", "replacedNumber", "userId",
	"ncrDraftSection", "ncrPurchasingComplete", "ncrCloseoutComplete", "managerId", "managerFirstName", "managerLastName",
	"inspectorId", "inspectorFirstName", "inspectorLastName",
];
const camelByLowercase = new Map(CAMEL_NAMES.map((name) => [name.toLowerCase(), name]));

function toCamelRow(row) {
	return Object.fromEntries(Object.entries(row).map(([key, value]) => [camelByLowercase.get(key) ?? key, value]));
}

async function run(executor, text, params) {
	const result = await executor.query({ text, values: params, types: typeConfig });
	// a text with several statements (schema.sql) gives one result per statement
	const last = Array.isArray(result) ? result.at(-1) : result;
	return last.rows.map(toCamelRow);
}

// == query("SELECT ... WHERE id = $1", [5]) -> array of rows (camelCase keys)
export function query(text, params = []) {
	return run(pool, text, params);
}

// == Runs several queries as one unit: all saved, or none if anything throws.
// == transaction(async (tx) => { await tx("INSERT ...", [..]); ... })
export async function transaction(work) {
	const client = await pool.connect();
	try {
		await client.query("BEGIN");
		const result = await work((text, params = []) => run(client, text, params));
		await client.query("COMMIT");
		return result;
	} catch (error) {
		await client.query("ROLLBACK").catch(() => {});
		throw error;
	} finally {
		client.release();
	}
}
