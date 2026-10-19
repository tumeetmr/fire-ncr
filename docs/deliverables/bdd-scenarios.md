

### Lean UX Canvas

**JTBD 1: Reserving the next NCR number**  
_As a Quality Inspector, I want to reserve the next NCR number, but opening the shared Excel log and hoping nobody took the same number makes it hard._

**Assumptions**
- Multiple inspectors frequently try to grab a number at the same moment.
- Race conditions in Excel cause duplicate numbers and clerical errors.
- Inspectors waste at least 5-10 minutes a day checking and validating numbers.

**Business rule**
- **NCR number format:** must follow the corporate standard sequencing format, `YYYY-XXX` (for example, `2026-001`).

**Solution idea**
- We believe that **an automated, centralized sequential numbering system** will help.

**BDD acceptance criteria**

- **Scenario: Inspector reserves the next NCR number**
    - Given the Quality Inspector is logged in
    - When they reserve the next NCR number
    - Then the next unused number should be reserved for them
    - And the number should follow the `YYYY-XXX` format (for example, `2026-001`)
    - And the Quality Inspector should not be able to edit it
- **Scenario: Two inspectors reserve a number at the same time (edge case)**
    - Given two Quality Inspectors are logged in
    - When both of them reserve a number at the same moment
    - Then each of them should receive a different number
    - And no number should be given out twice


**JTBD 2: Raising a new NCR**  
_As a Quality Inspector, I want to raise a new NCR, but finding the blank form on the network drive and retyping the supplier name makes it hard._

**Assumptions**
- Typo-ridden or outdated blank templates are frequently pulled from network folders.
- Re-entering supplier names by hand fragments data (for example, "Supplier Inc" vs "Supplier LLC").
- Automating supplier lookup will cut form-creation time in half.

**Business rule**
- **Only two statuses:** a newly raised NCR must start as `Active`, and the only other allowed status is `Closed`.

**Solution idea**
- We believe that **a digital form with a dynamic, pre-filled supplier lookup** will help.

**BDD acceptance criteria**

- **Scenario: Inspector raises a new NCR**
    - Given the Quality Inspector is logged in
    - When they choose “New NCR”
    - Then a blank digital NCR form should open
    - And its status should be set to Active
- **Scenario: Supplier is picked from the supplier list**
    - Given the Quality Inspector is filling in a new NCR
    - When they start typing a supplier name
    - Then matching suppliers from the supplier list should be suggested
    - And choosing one should fill in the supplier without retyping it
- **Scenario: In-house (WIP) item has no supplier (edge case)**
    - Given the Quality Inspector is raising an NCR for an in-house (WIP) item
    - When they leave the supplier empty
    - Then the NCR should still be accepted
- **Scenario: Status is not Active or Closed (negative)**
    - Given an NCR exists
    - When someone tries to set its status to anything other than Active or Closed
    - Then the change should be refused
    - And the NCR should keep its current status


**JTBD 3: Finding an old NCR**  
_As a Quality Inspector, I want to find an old NCR, but searching a spreadsheet and a Filed Forms drive makes it hard._

**Assumptions**
- Important quality history is missed during audits because records are buried.
- File names on the “Filed Forms” drive are inconsistent and frequently broken.
- A global search bar will significantly lower audit-preparation stress for inspectors.

**Business rule**
- **5-year retention:** all completed and archived digital NCR documents must stay securely stored and searchable for at least 5 years.

**Solution idea**
- We believe that **a unified search that covers both NCR details and form fields in one place** will help.

**BDD acceptance criteria**

- **Scenario: Inspector finds an NCR by searching**
    - Given the Quality Inspector is on the search page
    - When they search by NCR number, supplier name or text from the form
    - Then the matching NCRs should be listed
    - And each result should open the full NCR
- **Scenario: An NCR from up to 5 years ago is still found (retention)**
    - Given an NCR was completed and archived up to 5 years ago
    - When the Quality Inspector searches for it
    - Then it should still be found
    - And its form should open normally
- **Scenario: Nothing matches (negative)**
    - Given no NCR matches what was entered
    - When the Quality Inspector searches
    - Then a “no results” message should be shown
    - And they should be able to change the search
