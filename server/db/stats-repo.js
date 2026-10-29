import { db } from "./index.js";
import { STAGE_SQL } from "./ncr-repo.js";


// == Access Methods for the dashboard numbers (GET /api/stats)
// == All counting happens in SQL. Archived NCRs are never counted

const STAGES = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];

// == Gets how many NCRs are Active and how many are Closed
export function countByStatus() {
    const sql = `SELECT ncrStatus, COUNT(*) AS count
                 FROM ncr
                 WHERE ncrArchivedDate IS NULL
                 GROUP BY ncrStatus`;
    const counts = { Active: 0, Closed: 0 };
    for (const row of db.prepare(sql).all()) counts[row.ncrStatus] = row.count;
    return counts;
}

// == Gets how many active NCRs sit in each stage. Every stage is included, even at 0
export function countActiveByStage() {
    const sql = `SELECT ${STAGE_SQL} AS stage, COUNT(*) AS count
                 FROM ncr
                 WHERE ncr.ncrStatus = 'Active' AND ncr.ncrArchivedDate IS NULL
                 GROUP BY stage`;
    const byStage = Object.fromEntries(STAGES.map((stage) => [stage, 0]));
    for (const row of db.prepare(sql).all()) {
        if (row.stage in byStage) byStage[row.stage] = row.count;
    }
    return byStage;
}

// == Gets the average days from created to closed, closed NCRs only.
// == The closed date is the hstTimestamp of the history row that moved it to Closed.
// == AVG of no rows is NULL in SQL, which becomes null here (never 0 or NaN)
export function averageTurnaroundDays() {
    const sql = `SELECT ROUND(AVG(julianday(closed.closedAt) - julianday(ncr.ncrCreatedAt)), 1) AS days
                 FROM ncr
                 JOIN (SELECT hstNCRId, MAX(hstTimestamp) AS closedAt
                       FROM ncr_history
                       WHERE hstToStatus = 'Closed'
                       GROUP BY hstNCRId) AS closed ON closed.hstNCRId = ncr.Id
                 WHERE ncr.ncrStatus = 'Closed' AND ncr.ncrArchivedDate IS NULL`;
    return db.prepare(sql).get().days;
}
