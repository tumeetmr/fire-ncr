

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
- **Scenario: Inspector deletes their own draft**
    - Given the Quality Inspector has saved a draft NCR
    - When they choose Delete draft on the edit page or in the dashboard, and confirm
    - Then the draft and its attachments should be removed
    - And they should be on the dashboard with a message that the draft was deleted
    - And the draft should no longer be in their drafts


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


---

## Prototype 2 · Engineering

These are the tests the Engineering screens have to pass (Week 8 slides:
*Complete BDD test setup*). The testers in X2 use them as their scripts.

**JTBD 4: Knowing when an NCR is ready for Engineering**  
_As an Engineer, I want to know when an NCR is ready for me, but waiting for an email and then finding the file in the Active folder makes it hard._

**BDD acceptance criteria**

- **Scenario: Engineer is notified when Quality completes an NCR**
    - Given a Quality Inspector completes the Quality section with Engineering required = Yes
    - When an Engineer opens the app
    - Then the bell in the top bar should show one more unread notice
    - And the notice should name the NCR number and open that NCR when chosen
- **Scenario: No notice when Engineering is not required**
    - Given a Quality Inspector completes the Quality section with Engineering required = No
    - When an Engineer opens the app
    - Then no new notice should be shown to Engineering
    - And the NCR should be at the Operations stage
- **Scenario: Engineer sees only NCRs waiting on Engineering**
    - Given there are NCRs at every stage
    - When the Engineer chooses the "Awaiting Engineering" filter
    - Then only Active NCRs at the Engineering stage should be listed
- **Scenario: Engineer reviews fully complete NCRs**
    - When the Engineer chooses the "Complete" filter
    - Then only Closed NCRs should be listed

**JTBD 5: Completing the Engineering section**  
_As an Engineer, I want to record my disposition over more than one sitting while I investigate, but the shared Excel file can be overwritten or locked by someone else while I have it open._

**BDD acceptance criteria**

- **Scenario: Engineer saves a half-finished section**
    - Given an NCR is at the Engineering stage
    - When the Engineer fills in only the disposition and chooses Save draft
    - Then a "Draft saved" message should be shown
    - And the NCR should still be at the Engineering stage
    - And reopening the NCR should show the saved disposition
- **Scenario: Repair without work steps is refused (negative)**
    - Given the Engineer chose Repair or Rework
    - When they choose Complete with the disposition steps empty
    - Then an error should be shown next to Disposition steps
    - And the NCR should not move to the next stage
- **Scenario: Drawing update without a revision is refused (negative)**
    - Given the Engineer answered Yes to "Does the drawing require updating"
    - When they choose Complete with Updated Rev. Number empty
    - Then an error should be shown next to Updated Rev. Number
- **Scenario: Engineer cannot change the Quality section**
    - Given the Engineer is editing an NCR
    - Then every Quality field should be shown read-only

**JTBD 6: Handing the NCR to Purchasing**  
_As an Engineer, I want to hand the NCR to Purchasing as soon as I'm done, but I have to reply-all to the original email and hope the Operations Manager sees it._

**BDD acceptance criteria**

- **Scenario: Engineer completes the section and Purchasing is notified**
    - Given every required Engineering field is filled in
    - When the Engineer chooses Complete
    - Then a success message should say Purchasing was notified
    - And the NCR should be at the Operations stage
    - And the history should show "Section completed" from Engineering to Operations with the engineer's name and time
    - And the Operations (Purchasing) group should have a new notice
- **Scenario: Engineer closes an NCR and starts a new one**
    - Given an Active NCR
    - When the user chooses Close and start new NCR and confirms
    - Then the old NCR should be Closed and link to the new NCR
    - And the new NCR should be Active at the Quality stage with the item details copied
- **Scenario: Report shows both sections**
    - Given an NCR whose Engineering section is complete
    - When the user opens its report
    - Then the Quality and Engineering portions should be laid out like form OPS-00011
    - And printing should give a clean PDF with no app menus
