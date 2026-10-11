
# Prototype 1: Core Workflow & Data Entry

• The system must only use two statuses which are Active and Closed. (Client Q&A)
• A failed re-inspection must close the current NCR and open a new linked one. (NCR Form Page 1 & 2 / Client Q&A)
• Each department must only edit its own designated section. (NCR Form Page 1 / Client Q&A)
• The Purchase Order (PO) or Production Number field must accept manual entry. (NCR Form Page 1 / Client Q&A)
• The Sales Order Number field must accept manual entry. (NCR Form Page 1 / Client Q&A)
• The system must retain the static ISO Document Number OPS-00011 even when the NCR number changes. (NCR Form Page 1 & 2 / Client Q&A)
• The checkbox field to the left of the Operating Manager signature line must be removed. (NCR Form Page 1 / Client Q&A)

# Prototype 2: Routing, Roles, & Validations

• Users must be assigned to category user groups for Quality, Engineering, Operations, Procurement, and Administration. (Client Q&A)
• The system must allow a single user to hold multiple roles. (Client Q&A)
• Any user not explicitly assigned to a user group must have read-only access. (Client Q&A)
• The workflow routing must follow Section 1 (Quality Rep), Section 2 (Engineering), Section 3 (Purchasing/Operations), and back to Section 1 for closure. (NCR Form Page 1 / Client Q&A)
• Quality personnel must determine if engineering disposition is required via a system configuration step. (Client Q&A)
• Users must be forced to complete all mandatory fields before their section can be closed and routed. (Client Q&A)
• Forms with errors must be sent back to the previous user group for untracked corrections. (Client Q&A)
• The Procurement section must be expanded to include new fields for returns, onsite disposal, return dates, SAP tracking, credits, and supplier billing. (Client Q&A)

# Prototype 3: Advanced Reporting & Archiving

• The system must generate a full format PDF report mirroring the legacy printed document layout. (NCR Form Page 1 & 2 / Client Q&A)
• The system must generate a secondary condensed supplier PDF report. (Client Q&A)
• The user dashboard must provide direct access to view both PDF reports. (Client Q&A)
• The central database must serve as the system's integrated log. (Client Q&A)
• The dashboard log must track timestamps, status changes, and provide direct hyperlinks to each NCR. (Client Q&A)
• The system must allow users to export the tracking log directly into Excel. (Client Q&A)
• All data records must be compressed and archived every 5 years. (Client Q&A)