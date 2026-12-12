"""Build the backend workbook (Excel tables the app reads/writes).
usage: make_backend.py data.json out.xlsx [--keep-data]
  data.json = the file from the app's Settings ▸ Download backup (JSON); without --keep-data only lists / PAM mapping / settings are kept."""
import os, json, subprocess, sys, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.utils import get_column_letter as CL
src, out = sys.argv[1], sys.argv[2]; sample = "--sample" in sys.argv or "--keep-data" in sys.argv
data = json.load(open(src))
schema = json.loads(subprocess.check_output(["node", "-e", "console.log(JSON.stringify(require(process.argv[1])))", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "schema.js")], text=True))["TABLES"]
if not sample:
    data["opps"] = []; data["weekly"] = []; data["settings"] = [s for s in data["settings"] if not s["key"].startswith("Target|")]
wb = Workbook(); ws0 = wb.active; ws0.title = "README"
txt = ["Managed Wi-Fi Pipeline – backend workbook", "",
       "This workbook is the database behind the web app. The app reads and writes the tables below – do not rename the sheets, the tables or the header cells.",
       "  Opportunities (tblOpp)  ·  Weekly (tblWeekly)  ·  PAM Mapping (tblPAM)  ·  Lists (tblLists)  ·  Settings (tblSettings)",
       "", "• Enter and edit opportunities in the web app. Columns marked (auto) in the app are recalculated every time – the values stored here are for reporting convenience.",
       "• PAM Mapping: one row per PAM with Zonal Head and Category. Add or change rows here and the app picks them up on the next refresh.",
       "• Lists: dropdown values. The 'Stage' rows also carry the default Probability. Settings: FYStartMonth, RAGGreen, RAGAmber and monthly targets (Target|YYYY-MM, in ₹ Lakhs).",
       "• You may add your own extra columns to the right of any table; the app preserves them.",
       "• Dates are stored as real Excel dates. Amounts are in ₹ (rupees)."] + (["", "THIS COPY CONTAINS FICTIONAL SAMPLE DATA – use the clean template for real work."] if sample else [])
for i, t in enumerate(txt, 1):
    ws0.cell(i, 1, t).font = Font(name="Arial", size=14 if i == 1 else 10, bold=(i == 1))
ws0.column_dimensions["A"].width = 150
def sheet(tbl, recs):
    sc = schema[tbl]; ws = wb.create_sheet(sc["sheet"]); f = sc["fields"]
    for j, (k, h, ty, *_r) in enumerate(f, 1):
        c = ws.cell(1, j, h); c.font = Font(name="Arial", bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="0B2A4A"); c.alignment = Alignment(wrap_text=True, vertical="center")
        ws.column_dimensions[CL(j)].width = 14 if ty != "text" else (34 if k in ("name", "desc", "rem", "prog", "next", "riskd") else 18)
    ws.row_dimensions[1].height = 32
    n = max(len(recs), 1)
    for i in range(n):
        r = recs[i] if i < len(recs) else {}
        for j, (k, h, ty, *_r) in enumerate(f, 1):
            v = r.get(k, ""); c = ws.cell(i + 2, j)
            if v == "" or v is None: continue
            if ty == "date": c.value = dt.datetime.strptime(v[:10], "%Y-%m-%d"); c.number_format = "dd-mmm-yy"
            elif ty == "pct": c.value = float(v); c.number_format = "0%"
            elif ty == "num": c.value = float(v) if float(v) % 1 else int(float(v)); c.number_format = "#,##0" if k in ("mrc", "otc", "arc", "tcv") else "General"
            else: c.value = v
    t = Table(displayName=sc["table"], ref=f"A1:{CL(len(f))}{n + 1}"); t.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True); ws.add_table(t)
    ws.freeze_panes = "B2"
sheet("opp", data["opps"]); sheet("weekly", data["weekly"]); sheet("pam", data["pam"])
sheet("lists", data["lists"]); sheet("settings", data["settings"])
wb.save(out); print("saved", out, len(data["opps"]), "opps")
