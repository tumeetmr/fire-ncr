export function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d)) return "—";
    return d.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
}

// == Formates User name
export const formatUserName = (u) =>
  u ? `${u.usrFirstName} ${u.usrLastName}` : "—";


// == Defines NCR Stages
const STAGES = {
  quality: "Quality", engineering: "Engineering",
  operations: "Operations", procurement: "Procurement",
  closure: "Quality Close-out"
};

// == Exports a StageLebel to be used based on K given if avaliable
export const stageLabel = (k) => STAGES[k] ?? k;

// == Defines Processes
const PROCESS = {
  supplier: "Supplier or Rec-Insp",
  wip: "WIP (Production Order)"
};

// == Exports Process label same as Sateglabel gets Process if avaliable
export const processTypeLabel = (k) => PROCESS[k] ?? k;