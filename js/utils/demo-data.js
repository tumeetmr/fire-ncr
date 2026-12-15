// Demo and validation examples for the presentation. Only loaded when demo mode is on
// (isDemoMode() in js/services/auth-service.js), by js/components/demo-tools.js.
// The users are the seeded ones (server/db/seed.js) with the development password (docs/how-we-work.md).
// The good Quality data is the demo NCR in docs/data-model.md -> Sample data.
//
// Picker fields hold a name, never an Id: a supplier name, a SAP number or a user's email.
// demo-tools.js looks the Id up in GET /api/lookups.
import { isoDay } from "./formatters.js";
import { PROCESS_TYPES, PURCHASING_DECISIONS } from "./workflow.js";

export const DEMO_PASSWORD = "admin123";

export const DEMO_USERS = [
    { label: "Quality", email: "quality@firencr.com" },
    { label: "Engineering", email: "engineering@firencr.com" },
    { label: "Purchasing", email: "operations@firencr.com" },
    { label: "Admin", email: "tumee@firencr.com" }
];

// "YYYY-MM-DD" in local time, days from today
function dayFromToday(days = 0) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return isoDay(date);
}

export const DEMO_SECTIONS = {
    quality: {
        good: {
            ncrProcessType: PROCESS_TYPES.supplier,
            ncrSupplierId: "Elexar Inc.",
            ncrPOProductionNo: "PO-45110",
            ncrSalesOrderNo: "SO-10390",
            ncrProductId: "009105",
            ncrQuantityReceived: 40,
            ncrQuantityDefective: 4,
            ncrDefectDescription: "Four brackets have the mounting holes drilled 3 mm off centre.",
            ncrItemMarked: true,
            ncrEngineeringRequired: true,
            ncrQualityUserId: "quality@firencr.com",
            ncrQualityDate: dayFromToday()
        },
        // Mistakes: more defective than received, no Sales Order No.
        bad: {
            ncrProcessType: PROCESS_TYPES.supplier,
            ncrSupplierId: "Elexar Inc.",
            ncrPOProductionNo: "PO-45110",
            ncrSalesOrderNo: "",
            ncrProductId: "009105",
            ncrQuantityReceived: 40,
            ncrQuantityDefective: 50,
            ncrDefectDescription: "Four brackets have the mounting holes drilled 3 mm off centre.",
            ncrItemMarked: true,
            ncrEngineeringRequired: true,
            ncrQualityUserId: "quality@firencr.com",
            ncrQualityDate: dayFromToday()
        }
    },
    engineering: {
        good: {
            engEngineerUserId: "engineering@firencr.com",
            engDate: dayFromToday(),
            engDisposition: "Rework",
            engDispositionSteps: "1. Plug the four off-centre holes with weld and grind flush.\n2. Re-drill to drawing position using the drill jig.\n3. Send to Quality for dimensional re-inspection.",
            engCustomerNotify: false,
            engDrawingUpdate: false,
            engOriginalRev: "Rev B"
        },
        // Mistakes: Repair with no steps, drawing update with no updated revision
        bad: {
            engEngineerUserId: "engineering@firencr.com",
            engDate: dayFromToday(),
            engDisposition: "Repair",
            engDispositionSteps: "",
            engCustomerNotify: false,
            engDrawingUpdate: true,
            engOriginalRev: "Rev B",
            engUpdatedRev: ""
        }
    },
    purchasing: {
        good: {
            purDecision: PURCHASING_DECISIONS[0], // Return to Supplier
            purCARRaised: true,
            purCARNumber: "CAR-0142",
            purFollowUpRequired: false,
            purReturnRequested: true,
            purRMANumber: "RMA-5521",
            purCarrierName: "Purolator",
            purCarrierAccountNo: "448120",
            purDisposeOnSite: false,
            purReplacementDate: dayFromToday(14),
            purSapReturnDone: true,
            purCreditExpected: true,
            purBillSupplier: false,
            purManagerUserId: "operations@firencr.com",
            purDate: dayFromToday()
        },
        // Mistakes: CAR raised with no CAR No., items going back with no RMA No. or carrier
        bad: {
            purDecision: PURCHASING_DECISIONS[0],
            purCARRaised: true,
            purCARNumber: "",
            purFollowUpRequired: false,
            purReturnRequested: true,
            purRMANumber: "",
            purCarrierName: "",
            purCarrierAccountNo: "",
            purManagerUserId: "operations@firencr.com",
            purDate: dayFromToday()
        }
    },
    closeout: {
        good: {
            cloReinspectAcceptable: true,
            cloInspectorUserId: "quality@firencr.com",
            cloInspectDate: dayFromToday()
        },
        // Mistakes: no re-inspection answer and no date
        bad: {
            cloInspectorUserId: "quality@firencr.com",
            cloInspectDate: ""
        }
    }
};
