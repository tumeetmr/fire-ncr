import { query } from "./index.js";
import { STAGE_SQL } from "./ncr-repo.js";


// == Access Methods for the dashboard numbers (GET /api/stats)
// == All counting happens in SQL. Archived NCRs are never counted

const STAGES = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];

// == Gets how many NCRs are Active, Closed and Cancelled. A Cancelled NCR is stored as Closed with a
// == cancel reason (B23), and is counted only as Cancelled so the three numbers add up to the total
export async function countByStatus() {
    const sql = `SELECT CASE WHEN ncrCancelReason IS NOT NULL THEN 'Cancelled' ELSE ncrStatus END AS status,
                        COUNT(*)::int AS count
                 FROM ncr
                 WHERE ncrArchivedDate IS NULL AND ncrIsDraft = 0
                 GROUP BY status`;
    const counts = { Active: 0, Closed: 0, Cancelled: 0 };
    for (const row of await query(sql)) counts[row.status] = row.count;
    return counts;
}

// == Gets how many active NCRs sit in each stage. Every stage is included, even at 0
export async function countActiveByStage() {
    const sql = `SELECT ${STAGE_SQL} AS stage, COUNT(*)::int AS count
                 FROM ncr
                 WHERE ncr.ncrStatus = 'Active' AND ncr.ncrArchivedDate IS NULL AND ncr.ncrIsDraft = 0
                 GROUP BY stage`;
    const byStage = Object.fromEntries(STAGES.map((stage) => [stage, 0]));
    for (const row of await query(sql)) {
        if (row.stage in byStage) byStage[row.stage] = row.count;
    }
    return byStage;
}

// == Gets the average days from created to closed, closed NCRs only (a Cancelled NCR was never finished, so it is left out).
// == The closed date is the hstTimestamp of the history row that moved it to Closed.
// == AVG of no rows is NULL in SQL, which becomes null here (never 0 or NaN)
export async function averageTurnaroundDays() {
    const sql = `SELECT ROUND(AVG(EXTRACT(EPOCH FROM (closed.closedAt - ncr.ncrCreatedAt)) / 86400)::numeric, 1)::float8 AS days
                 FROM ncr
                 JOIN (SELECT hstNCRId, MAX(hstTimestamp) AS closedAt
                       FROM ncr_history
                       WHERE hstToStatus = 'Closed'
                       GROUP BY hstNCRId) AS closed ON closed.hstNCRId = ncr.Id
                 WHERE ncr.ncrStatus = 'Closed' AND ncr.ncrCancelReason IS NULL
                   AND ncr.ncrArchivedDate IS NULL AND ncr.ncrIsDraft = 0`;
    return (await query(sql))[0].days;
}
