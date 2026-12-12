"""Export the SAMPLE workbook's inputs to JSON (used for the in-app demo and for engine verification)."""
import os, json, subprocess, datetime as dt, sys
from openpyxl import load_workbook
src = sys.argv[1]; out = sys.argv[2]
schema = json.loads(subprocess.check_output(["node", "-e", "console.log(JSON.stringify(require(process.argv[1])))", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "schema.js")], text=True))["TABLES"]
wb = load_workbook(src, data_only=True)
def iso(v):
    if isinstance(v, (dt.datetime, dt.date)): return v.strftime("%Y-%m-%d")
    return v
def read(ws, hdr_row, first_row, last_row, fields, key_idx=0):
    hdr = {c.value: i for i, c in enumerate(ws[hdr_row]) if c.value}
    rows = []
    for r in ws.iter_rows(min_row=first_row, max_row=last_row):
        if not r[hdr[fields[key_idx][1]]].value: continue
        rows.append({k: (iso(r[hdr[h]].value) if h in hdr and r[hdr[h]].value is not None else "") for k, h, *_ in fields})
    return rows
opps = read(wb["Opportunity Master"], 5, 6, 505, schema["opp"]["fields"])
weekly = read(wb["Weekly Progress Tracker"], 5, 6, 305, [["opp", "Opp ID"]] + [(k, h) for k, h, *_ in schema["weekly"]["fields"] if k not in ("eid", "opp")], 0)
for i, w in enumerate(weekly): w["eid"] = "W-%04d" % (i + 1)
# lists
L = wb["Lists and Settings"]
hdr = {c.value: c.column for c in L[20] if c.value}
def col(name, start=22):
    c = hdr[name]; out = []
    r = start
    while L.cell(r, c).value not in (None, ""):
        out.append(L.cell(r, c).value); r += 1
    return out
lists = []
for lk, h in [("Circle","Circle"),("Vertical","Vertical"),("Segment","Customer Segment"),("Source","Opportunity Source"),("Competitor","Competitor"),
              ("WType","Managed Wi-Fi Type"),("Complexity","Solution Complexity"),("Bid","Bid Type"),("OEM","OEM"),("LossReason","Loss Reason"),("Level","Risk / Confidence Level"),("ZonalHead","Zonal Head")]:
    for v in col(h): lists.append({"list": lk, "value": v, "prob": ""})
for s, p in zip(col("Stage"), col("Default Probability %")): lists.append({"list": "Stage", "value": s, "prob": p})
pam = [{"pam": a, "zh": b, "cat": c} for a, b, c in zip(col("PAM"), col("Zonal Head (for each PAM)"), col("Category (for each PAM)"))]
fc = wb["Monthly Closure Forecast"]
settings = [{"key": "FYStartMonth", "value": 4}, {"key": "RAGGreen", "value": 14}, {"key": "RAGAmber", "value": 30}]
fy_start = fc["E5"].value
for k in range(12):
    r = 10 + k; m = fc.cell(r, 14).value
    settings.append({"key": "Target|" + m.strftime("%Y-%m"), "value": fc.cell(r, 12).value})
asof = wb["Lists and Settings"]["B5"].value
data = {"buildDate": iso(asof), "opps": opps, "weekly": weekly, "pam": pam, "lists": lists, "settings": settings}
json.dump(data, open(out, "w"), ensure_ascii=False)
print(len(opps), len(weekly), len(pam), len(lists), data["buildDate"])
