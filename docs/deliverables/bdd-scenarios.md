
### Lean UX Canvas

**JTBD 1: Starting a new NCR**  
_As a QA rep, I want to start a new NCR, but finding the blank master document on the network drive makes it hard._

- **Scenario: QA rep starts a new NCR**
    - Given the QA rep is logged in and on the home page
    - When they click “New NCR”
    - Then a blank NCR form should be shown, ready to fill in
- **Scenario: Form cannot be opened (negative)**
    - Given the QA rep is logged in
    - When they click “New NCR” and the form cannot be loaded
    - Then a clear message should explain the problem
    - And the QA rep should be able to try again and/or receive a backup copy


**JTBD 2: Getting the correct NCR number**  
_As a QA rep, I want each NCR to get the correct number, but entering the log number by hand makes it hard to keep numbers unique and in order._

- **Scenario: NCR number is assigned automatically**
    - Given the QA rep has opened a new NCR
    - When the form is displayed
    - Then the next unused NCR number should already be filled in
    - And the QA rep should not be able to edit it
- **Scenario: Two NCRs are started at the same time (edge case)**
    - Given two QA reps have each opened a new NCR
    - When both of them save
    - Then each NCR should end up with a different number


**JTBD 3: Passing a finished NCR to engineering**  
_As a QA rep, I want to pass a finished NCR to engineering, but saving it under the right name and folder, then emailing it manually, makes it hard._

- **Scenario: NCR is sent to engineering**
    - Given the QA rep has filled in all required fields on the NCR
    - When they click “Submit to Engineering”
    - Then the NCR should be saved with its proper name
    - And the engineer should be notified that it is ready for review
- **Scenario: Required information is missing (negative)**
    - Given the QA rep has left a required field empty
    - When they click “Submit to Engineering”
    - Then the NCR should not be sent
    - And the empty field should be pointed out to the QA rep
    - 