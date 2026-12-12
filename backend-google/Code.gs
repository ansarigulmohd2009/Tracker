/**
 * Managed Wi-Fi Pipeline – Google Sheets backend (Apps Script web app).
 *
 * SETUP
 *  1. Import Backend_Template.xlsx into Google Sheets (File ▸ Import ▸ Upload). Keep the sheet names and the header row of every sheet.
 *  2. Extensions ▸ Apps Script ▸ paste this file ▸ Save.
 *  3. Project Settings ▸ Script properties ▸ add  API_TOKEN = <a long random password>.
 *  4. Deploy ▸ New deployment ▸ type "Web app" ▸ Execute as: Me ▸ Who has access: Anyone ▸ Deploy ▸ copy the /exec URL.
 *  5. In the app's config.js set backend:"google", google.webAppUrl:"<the /exec URL>". The app asks for the token when you sign in.
 *
 * The token is the only protection: anyone who has the URL AND the token can read and write the data. Treat it like a password.
 */
function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function iso_(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd"); }
function isBlank_(v) { return v === "" || v === null || v === undefined; }

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    const token = PropertiesService.getScriptProperties().getProperty("API_TOKEN");
    if (!token || req.token !== token) return out_({ error: "Unauthorized" });
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      if (req.action === "load") return out_(load_(ss, req.sheets));
      if (req.action === "upsert") return out_(upsert_(ss, req));
      if (req.action === "remove") return out_(remove_(ss, req));
      return out_({ error: "Unknown action" });
    } finally { lock.releaseLock(); }
  } catch (err) { return out_({ error: String(err) }); }
}
function doGet() { return out_({ ok: true, service: "Managed Wi-Fi Pipeline backend" }); }

function load_(ss, sheets) {
  const tables = {};
  Object.keys(sheets).forEach(function (k) {
    const sh = ss.getSheetByName(sheets[k]); if (!sh) throw new Error("Sheet not found: " + sheets[k]);
    const v = sh.getDataRange().getValues();
    const rows = v.slice(1).filter(function (r) { return r.some(function (c) { return !isBlank_(c); }); })
      .map(function (r) { return r.map(function (c) { return c instanceof Date ? iso_(c) : c; }); });
    tables[k] = { headers: v[0].map(String), rows: rows };
  });
  return { tables: tables };
}
function cellValue_(v) { return (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? new Date(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)) : v; }
function upsert_(ss, req) {
  const sh = ss.getSheetByName(req.sheet); if (!sh) throw new Error("Sheet not found: " + req.sheet);
  const lastCol = sh.getLastColumn(), headers = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const kc = headers.indexOf(req.keyHeader); if (kc < 0) throw new Error("Column not found: " + req.keyHeader);
  const lastRow = Math.max(sh.getLastRow(), 1);
  const data = lastRow > 1 ? sh.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  let idx = -1, blank = -1;
  data.forEach(function (r, i) { if (idx < 0 && String(r[kc]) === String(req.record[req.keyHeader])) idx = i; if (blank < 0 && isBlank_(r[kc])) blank = i; });
  const old = idx >= 0 ? data[idx] : null;
  const row = headers.map(function (h, i) { return (h in req.record) ? cellValue_(req.record[h]) : (old ? old[i] : ""); });
  const target = idx >= 0 ? idx + 2 : (blank >= 0 ? blank + 2 : lastRow + 1);
  const rng = sh.getRange(target, 1, 1, lastCol); rng.setValues([row]);
  row.forEach(function (v, i) { if (v instanceof Date) sh.getRange(target, i + 1).setNumberFormat("dd-mmm-yy"); });
  return { ok: true, row: target };
}
function remove_(ss, req) {
  const sh = ss.getSheetByName(req.sheet); const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const kc = headers.indexOf(req.keyHeader); if (kc < 0 || sh.getLastRow() < 2) return { ok: true };
  const keys = sh.getRange(2, kc + 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < keys.length; i++) if (String(keys[i][0]) === String(req.keyValue)) { sh.deleteRow(i + 2); break; }
  return { ok: true };
}
