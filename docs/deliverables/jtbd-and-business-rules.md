**<h1>Jobs-to-be-done</h1>**

**As a Quality Inspector, <br>I want to reserve the next NCR number, <br>but opening the shared Excel log and hoping nobody took the same number makes it hard.**

<br>

**As a Quality Inspector, <br>I want to raise a new NCR, <br>but finding the blank form on the network drive and retyping the supplier name makes it hard.**

<br>

**As a Quality Inspector, <br>I want to find an old NCR, <br>but searching a spreadsheet and a Filed Forms drive makes it hard.**

<br>

As a Quality Inspector, <br>I want to ensure all my data is correctly entered, <br> but being able to edit the whole NCR, even the parts that aren't mine makes it hard.

<br>

As a Quality Inspector, <br>when I fill in my data, I have to write the Suppliers name, <br> but remebering the exact spelling of the Supplier name makes it hard. 

<br>



<h2>Engineering jobs-to-be-done (Prototype 2)</h2>

From the Week 8 slides, the current Engineering process is: Quality finishes
their section → the Engineer gets an email → reviews the NCR → investigates the
product → decides → fills in the Engineering portion → emails Purchasing.

**As an Engineer, <br>I want to know when an NCR is ready for me, <br>but waiting for an email and then finding the file in the Active folder makes it hard.**

<br>

**As an Engineer, <br>I want to see only the NCRs that are waiting on Engineering, <br>but the Excel log mixes every NCR at every stage together, so I have to read the whole list.**

<br>

**As an Engineer, <br>I want to record my disposition over more than one sitting while I investigate, <br>but the shared Excel file can be overwritten or locked by someone else while I have it open.**

<br>

**As an Engineer, <br>I want to hand the NCR to Purchasing as soon as I'm done, <br>but I have to reply-all to the original email and hope the Operations Manager sees it.**

<br>

**As an Engineer, <br>I want to be sure I filled in everything Purchasing needs, <br>but nothing stops me saving a Repair or Rework disposition with no work steps.**

<br>

**<h2>Business Rules</h2>**
• The server generates the NCR number in YYYY-NNN format and never reuses one (getNextNcrNumber in server/db/ncr-repo.js).<br>
• Quantity defective and received are whole numbers of at least 1, and defective can't be more than received (server/lib/validation.js).<br>
• A supplier is required for Supplier or Rec-Insp NCRs and must be empty for WIP (Production Order) (server/routes/ncrs.js).<br>
• Only two statuses exist: Active and Closed.<br>
• Every change records who did it and when (ncr_history, ncrUpdatedAt, ncrUpdatedByUserId).<br>
• The ISO document number OPS-00011 stays the same on every NCR.<br>
<br>**Engineering rules (Prototype 2)**<br>
• Engineering is only needed when Quality ticked *Engineering required*; otherwise the NCR goes from Quality straight to Operations (Purchasing) (server/lib/workflow.js).<br>
• The Engineering section can only be started once the Quality section is completed (stage is `Engineering`).<br>
• To complete the section, Disposition, Name of Engineer and Date are required (server/lib/validation.js).<br>
• Disposition steps are required when the disposition is Repair or Rework.<br>
• Updated Rev. Number is required when the drawing needs updating.<br>
• Only Engineering edits the Engineering section; Quality's fields are read-only to the engineer.<br>
• Completing the section moves the NCR to Operations (Purchasing) and notifies that group.<br>
• Saving a draft never moves the stage and never notifies anyone.<br>
• An NCR can be closed and replaced by a new linked NCR; a closed NCR cannot be edited.<br>
• From the Week 4 slides, also write down the rules we have not built yet: the PDF report, and how long records are kept (the client said archive every 5 years).<br>