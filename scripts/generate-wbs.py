
import json
import re
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.formatting.rule import FormulaRule

ROOT = Path(__file__).resolve().parents[1]
TASKS = ROOT / "tasks.json"
PULL_REQUESTS = ROOT / "pull-requests.json"
OUTPUT = ROOT / "docs" / "wbs.xlsx"

# Convert GitHub usernames into team members' actual names
OWNER_NAMES = {
    "tumeetmr": "Tumenbayar",
    "ncirone": "Nathan",
    "nomkwk": "Nomuun",
    "kingjt17": "Jack",
    "kforeman-engineer": "Kayden"
}


def get_person_name(login):
    if not login:
        return ""

    return OWNER_NAMES.get(login.lower(), login)


# Read all GitHub issues
with TASKS.open("r", encoding="utf-8") as f:
    tasks = json.load(f)

# Read all merged pull requests
with PULL_REQUESTS.open("r", encoding="utf-8") as f:
    pull_requests = json.load(f)


# Match closing references in pull request descriptions
closing_pattern = re.compile(
    r"(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?)\s+"
    r"(?:[\w.-]+/[\w.-]+)?#(\d+)",
    re.IGNORECASE
)

# Connect issue numbers to their merged pull requests
completed_issues = {}

# Sort by merge date so the latest matching PR is kept
pull_requests.sort(key=lambda pr: pr.get("mergedAt") or "")

for pr in pull_requests:
    description = pr.get("body") or ""
    matches = closing_pattern.findall(description)

    author = pr.get("author") or {}
    developer = get_person_name(author.get("login"))

    for issue_number in matches:
        completed_issues[int(issue_number)] = {
            "developer": developer,
            "pr_number": pr.get("number"),
            "pr_url": pr.get("url")
        }


# Build WBS rows
rows = []

for task in tasks:
    title = task.get("title", "")

    match = re.match(r"^\[([^\]]+)\]\s*(.*)$", title)
    code = match.group(1) if match else ""
    name = match.group(2) if match else title

    # Get assigned team members
    assignees = task.get("assignees") or []

    owner = ", ".join(
        get_person_name(a.get("login"))
        for a in assignees
    ) or "Unassigned"

    # Get sprint information
    milestone = task.get("milestone") or {}
    sprint = milestone.get("title") or "No sprint assigned"

    # Get issue status
    status = (task.get("state") or "").upper()

    # Find the merged PR that completed this issue
    completion = completed_issues.get(task.get("number"), {})

    developer = completion.get("developer", "")
    pr_number = completion.get("pr_number", "")
    pr_url = completion.get("pr_url", "")

    rows.append([
        code,
        name,
        owner,
        sprint,
        status,
        developer,
        pr_number,
        pr_url
    ])


# Create Excel workbook
wb = Workbook()
ws = wb.active
ws.title = "WBS"

headers = [
    "Task Code",
    "Task Name",
    "Owner",
    "Sprint Due",
    "Status",
    "Developer",
    "Pull Request"
]

ws.append(headers)

for row in rows:
    ws.append(row[:7])

# Workbook styling
navy = "173451"
border_color = "D1D5DB"

header_fill = PatternFill("solid", fgColor=navy)
header_font = Font(color="FFFFFF", bold=True)
thin = Side(style="thin", color=border_color)

for cell in ws[1]:
    cell.fill = header_fill
    cell.font = header_font
    cell.alignment = Alignment(
        horizontal="center",
        vertical="center"
    )

for row in ws.iter_rows(min_row=2):
    for cell in row:
        cell.alignment = Alignment(
            vertical="top",
            wrap_text=True
        )
        cell.border = Border(bottom=thin)

# Add clickable pull request links
for row_number, row in enumerate(rows, start=2):
    pr_url = row[7]

    if pr_url:
        cell = ws.cell(row=row_number, column=7)
        cell.hyperlink = pr_url
        cell.value = f"#{row[6]}"
        cell.style = "Hyperlink"

# Set column widths
widths = {
    "A": 15,
    "B": 48,
    "C": 24,
    "D": 38,
    "E": 16,
    "F": 24,
    "G": 18
}

for col, width in widths.items():
    ws.column_dimensions[col].width = width

ws.row_dimensions[1].height = 26

for i in range(2, ws.max_row + 1):
    ws.row_dimensions[i].height = 34

# Worksheet settings
ws.freeze_panes = "A2"
ws.sheet_view.showGridLines = False
ws.auto_filter.ref = ws.dimensions

# Create Excel table
table = Table(
    displayName="NCRWorkBreakdown",
    ref=f"A1:G{ws.max_row}"
)

table.tableStyleInfo = TableStyleInfo(
    name="TableStyleMedium2",
    showRowStripes=True
)

ws.add_table(table)

# Highlight closed issues
ws.conditional_formatting.add(
    f"E2:E{ws.max_row}",
    FormulaRule(
        formula=['E2="CLOSED"'],
        fill=PatternFill("solid", fgColor="E8F5E9")
    )
)

# Highlight open issues
ws.conditional_formatting.add(
    f"E2:E{ws.max_row}",
    FormulaRule(
        formula=['E2="OPEN"'],
        fill=PatternFill("solid", fgColor="FFF8C5")
    )
)

# Add Notes worksheet
notes = wb.create_sheet("Notes")

notes["A1"] = "Fire-NCR Work Breakdown Structure"
notes["A1"].font = Font(size=16, bold=True)

notes["A3"] = "Purpose"
notes["B3"] = (
    "Tracks GitHub issues, ownership, sprint assignment, "
    "status, developer, and completing pull request."
)

notes["A4"] = "Automatic updates"
notes["B4"] = (
    "Regenerated by the GitHub Action when an issue is opened, "
    "closed, reopened, edited, assigned, unassigned, or moved "
    "between milestones."
)

notes["A5"] = "Issue source"
notes["B5"] = "GitHub issues generated with gh issue list --state all."

notes["A6"] = "Pull request source"
notes["B6"] = (
    "Merged pull requests generated with gh pr list --state merged. "
    "Closing references in PR descriptions are matched to issue numbers."
)

notes["A7"] = "WBS columns"
notes["B7"] = (
    "Task Code, Task Name, Owner, Sprint Due, Status, "
    "Developer, Pull Request"
)

notes["A8"] = "Developer tracking"
notes["B8"] = (
    "Developer is based on the author of the merged pull request. "
    "Issues without a matching PR description are left blank."
)

notes.column_dimensions["A"].width = 24
notes.column_dimensions["B"].width = 110

for row in range(3, 9):
    notes[f"B{row}"].alignment = Alignment(wrap_text=True, vertical="top")

notes.sheet_view.showGridLines = False

# Save the workbook
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
wb.save(OUTPUT)

print(
    f"Wrote {OUTPUT} with {len(rows)} issues "
    f"and {len(completed_issues)} issue references from merged PRs."
)
