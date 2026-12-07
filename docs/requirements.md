# Prototype 3 (current)

From `CrossfirePrototype3_Pres4.pdf` and `Rubric-P3Final.pdf` (Week 12). The plan, the owners and
the clean-code rules are in the pinned issue #514 (P3-0). **Decision:** one Purchasing section
(section 3 of the paper form) replaces the Operations and Procurement stages.
On screen it is always "Purchasing"; in code the stage is `Operations` and the section key is
`purchasing` (see `NCRPurchasing` in [data-model.md](data-model.md)).

**Changed 2026-12-07 (#535 P3-12):** Purchasing no longer closes the NCR. Completing Purchasing hands
it to a fourth section, **Close-out**, where Quality re-inspects, signs off and closes it; a failed
re-inspection closes it and opens a new NCR for Quality. On the paper form the re-inspector is a
Quality inspector, and closing an NCR is Quality's decision. In code the stage is `Quality Close-out`,
the section key `closeout`, the table `ncr_closeout` (see `NCRCloseout` in [data-model.md](data-model.md)).
**Still to check with the teacher/client:** the brief says Purchasing "closes the NCR"; if that is
kept, say in the demo why Quality does the closing.

| The teacher asks for | Issue |
|---|---|
| Data model complete and corrected, whole application, normalized, audit columns | #515 P3-1, #519 P3-5 |
| Corrections from Prototype 1 and 2 feedback | #523 P3-9 |
| Purchasing is told when Quality and Engineering finish an NCR | #517 P3-3 (in the app), #521 P3-7 (email) |
| Purchasing sees only NCRs with Quality + Engineering complete, or fully complete NCRs | #517 P3-3 |
| Purchasing can start, save, edit and complete their portion | #515 P3-1 (server), #516 P3-2 (screen) |
| Purchasing marks their portion complete and closes the NCR | #515 P3-1, #516 P3-2; the close moved to Quality's Close-out in #535 P3-12 |
| Close the NCR and tell Quality a new one must be started | #535 P3-12 (was #515 P3-1, #516 P3-2, #517 P3-3) |
| Finished report with all portions | #518 P3-4 |
| User accounts and system roles | #520 P3-6 |
| Email when a user's attention is needed | #521 P3-7 |
| Login shown in the demo | #520 P3-6, #522 P3-8 |
| 10+ sample NCRs in different states (rubric) | #519 P3-5 |
| Accessibility: ARIA, keyboard, WCAG (rubric) | #523 P3-9 (and every issue's checklist) |
| One new design document: sequence diagram | #524 P3-10 |
| WBS, individual task list, feedback notes within 24 hours | #524 P3-10 |
| Presentation: 3 JTBD pain points, demo start to finish | #524 P3-10 |
| Nice-to-haves | Only after all of the above are merged. |

---

# What each prototype is marked on (instructor brief)

From `CrossfirePrototype2_Pres3.pdf` (Week 9). The client requirements further
down are grouped by topic, **not** by the prototype they are marked in. Use this
section to decide what goes in which prototype.

| Prototype | Marked on |
|---|---|
| 1 | Data model for NCR capture; app design, process and the Quality Rep section. |
| 2 | Fixes from Prototype 1 feedback; the Engineering section; the beginning of the PDF report (Quality + Engineering). **Our team also adds login and register** (see *Team addition* below). |
| 3 | The Purchasing section; system roles (assigning people to groups, role checks on every screen); email notifications; then nice-to-haves. |

## Prototype 2 targets

- **Data model** shows every field, table and relationship for the *entire
  application*, normalized, with audit columns (created, created by, edited by,
  active / closed). See [data-model.md](data-model.md).
- **Prototype 1 corrections** from the feedback we were given.
- **An engineer can:**
  1. Be notified that a Quality Inspector has created and completed an NCR.
  2. Select and review only NCRs whose Quality section is complete, or NCRs that
     are fully complete.
  3. Start, save, edit and complete the Engineering section of an existing NCR.
  4. Mark the section complete and notify Purchasing (stage `Operations`).
  5. Close an NCR and start a new one if necessary.
  6. See the beginning of a report with the Quality and Engineering portions.
- **Team addition, not in the brief: login and register.** A person can
  register, sign in and sign out, and the app uses the signed-in user instead of
  the demo "Viewing as" picker. A new user has no group (read-only). Assigning
  groups and full role checks stay in Prototype 3. See *Authentication* in
  [api-contract.md](api-contract.md).
- **One design document** we have not handed in before. Already handed in:
  Lean UX canvas, experience map, BDD. For Prototype 2 we hand in the **product
  backlog with the impact / effort matrix** (the Week 8 slides ask for both).
- **WBS** with work assigned to each person, emailed to the instructors.

## Which issue covers each target

| Target | Issues |
|---|---|
| Data model for the whole application | #414 (ERD), #415 (notification table), #416 (sample data) |
| Prototype 1 corrections | #411 (backlog; it opens one `[FB<n>]` issue per fix) |
| 1. Engineer is notified | #417, #418, #419, #420 |
| 2. Only Quality-complete or fully complete NCRs | #421 |
| 3. Start, save, edit, complete Engineering | #422, #423, #424 |
| 4. Complete and notify Purchasing | #418, #423 |
| 5. Close an NCR and start a new one | #429, #430 |
| 6. Report with Quality and Engineering | #425, #428 (and #379 UI15) |
| Team addition: login and register | #438 |
| Design document (product backlog + matrix) | #411 |
| Ideation, JTBD, business rules, Lean UX, BDD | #412, #413 |
| WBS | #427 |
| Testing, accessibility, efficient design | #431, #432, #433 |
| Decks and hand-in | #426, #434, #435 |

## Prototype 2 grading

**Faculty progress review (10%):** submit the data model; show the app design
and menu; show the engineer notification, create and edit screens (at least);
show the basic report format.

**Client presentation (20%):** explain how engineers reach and complete NCRs;
demo a simulated engineering process end to end; show the improved design,
menu, Quality section, the full Engineering process and the two report
sections filled in.

---

# Client requirements by topic


# Topic: Core workflow & data entry

Mostly Prototype 1 (Quality section).

• The system must only use two statuses which are Active and Closed. (Client Q&A)
• Only an Administrator may cancel an NCR. A cancelled NCR is stored as Closed with a required reason and is shown as "Cancelled", so the two-status rule above still holds. (Instructor progress feedback 2026-11-15, decided in #449 D18 question 7 option B, built in #478)
• A failed re-inspection must close the current NCR and open a new linked one. (NCR Form Page 1 & 2 / Client Q&A)
• Each department must only edit its own designated section. (NCR Form Page 1 / Client Q&A)
• The Purchase Order (PO) or Production Number field must accept manual entry. (NCR Form Page 1 / Client Q&A)
• The Sales Order Number field must accept manual entry. (NCR Form Page 1 / Client Q&A)
• The system must retain the static ISO Document Number OPS-00011 even when the NCR number changes. (NCR Form Page 1 & 2 / Client Q&A)
• The checkbox field to the left of the Operating Manager signature line must be removed. (NCR Form Page 1 / Client Q&A)

# Topic: Routing, roles & validations

Routing and validation of the Engineering section are Prototype 2. User groups,
roles and the expanded Procurement (Purchasing) fields are Prototype 3.

• Users must be assigned to category user groups for Quality, Engineering, Operations, Procurement, and Administration. (Client Q&A)
• The system must allow a single user to hold multiple roles. (Client Q&A)
• Any user not explicitly assigned to a user group must have read-only access. (Client Q&A)
• The workflow routing must follow Section 1 (Quality Rep), Section 2 (Engineering), Section 3 (Purchasing/Operations), and back to Section 1 for closure. (NCR Form Page 1 / Client Q&A)
• Quality personnel must determine if engineering disposition is required via a system configuration step. (Client Q&A)
• Users must be forced to complete all mandatory fields before their section can be closed and routed. (Client Q&A)
• Forms with errors must be sent back to the previous user group for untracked corrections. (Client Q&A)
• The Procurement section must be expanded to include new fields for returns, onsite disposal, return dates, SAP tracking, credits, and supplier billing. (Client Q&A)

# Topic: Reporting, logging & archiving

The first version of the report (Quality and Engineering sections) is
Prototype 2. The full report, supplier report, Excel export and archiving are
later work, after the Prototype 3 items in the table at the top (Purchasing,
accounts and roles, email) are done.

• The system must generate a full format PDF report mirroring the legacy printed document layout. (NCR Form Page 1 & 2 / Client Q&A)
• The system must generate a secondary condensed supplier PDF report. (Client Q&A)
• The user dashboard must provide direct access to view both PDF reports. (Client Q&A)
• The central database must serve as the system's integrated log. (Client Q&A)
• The dashboard log must track timestamps, status changes, and provide direct hyperlinks to each NCR. (Client Q&A)
• The system must allow users to export the tracking log directly into Excel. (Client Q&A)
• All data records must be compressed and archived every 5 years. (Client Q&A)