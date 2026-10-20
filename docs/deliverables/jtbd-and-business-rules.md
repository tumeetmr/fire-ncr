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



**<h2>Business Rules</h2>**
• The server generates the NCR number in YYYY-NNN format and never reuses one (getNextNcrNumber in server/db/ncr-repo.js).<br>
• Quantity defective and received are whole numbers of at least 1, and defective can't be more than received (server/lib/validation.js).<br>
• A supplier is required for Supplier or Rec-Insp NCRs and must be empty for WIP (Production Order) (server/routes/ncrs.js).<br>
• Only two statuses exist: Active and Closed.<br>
• Every change records who did it and when (ncr_history, ncrUpdatedAt, ncrUpdatedByUserId).<br>
• The ISO document number OPS-00011 stays the same on every NCR.<br>
• From the Week 4 slides, also write down the rules we have not built yet: the PDF report, and how long records are kept (the client said archive every 5 years).<br>