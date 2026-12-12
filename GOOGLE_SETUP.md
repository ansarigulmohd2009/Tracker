# Test setup with Google Sheets (free, ~10 minutes)

Use this to test the whole app before moving to Microsoft Excel. The Excel code is unchanged – you will only switch `config.js` later.

## 1. Create the Google Sheet (the database)
1. Go to **drive.google.com ▸ New ▸ File upload** and upload **`Backend_SAMPLE.xlsx`** (fictional deals, so every dashboard has data). Use `Backend_Template.xlsx` instead when you want an empty database.
2. Right-click the uploaded file ▸ **Open with ▸ Google Sheets**, then **File ▸ Save as Google Sheets** (this makes a real Google Sheet).
3. Check the tabs: `README`, `Opportunities`, `Weekly`, `PAM Mapping`, `Lists`, `Settings`. **Do not rename the tabs or the header row** – the app finds columns by header name.

## 2. Add the Apps Script (the API)
1. In the Sheet: **Extensions ▸ Apps Script**. Delete the sample code, paste the full contents of **`backend-google/Code.gs`**, press **Save**.
2. Left sidebar ▸ **Project Settings (gear) ▸ Script properties ▸ Add script property**: name `API_TOKEN`, value = a long random password (20+ characters). Save. *Keep it – the app asks for it.*
3. **Deploy ▸ New deployment ▸ ⚙ Select type ▸ Web app**:
   * Execute as: **Me**
   * Who has access: **Anyone**
   * **Deploy** ▸ **Authorize access** ▸ choose your Google account ▸ if you see "Google hasn't verified this app": **Advanced ▸ Go to (project name) ▸ Allow** (it is your own script).
4. Copy the **Web app URL** (ends in `/exec`). Paste it in a browser tab – you should see `{"ok":true,"service":"Managed Wi-Fi Pipeline backend"}`.

## 3. Point the app at it
Edit **`config.js`**:
```js
backend: "google",
google: { webAppUrl: "https://script.google.com/macros/s/XXXXXXXX/exec", token: "" }   // leave token empty – the app asks for it
```
Run the app locally (needs a web server, not a double-click): open a terminal in the app folder and run
```
python -m http.server 8000
```
then open **http://localhost:8000** ▸ **Sign in** ▸ enter your `API_TOKEN` ▸ the dashboards load from your Sheet. (Later you can host the same files on GitHub Pages.)

## 4. Test checklist
* Opportunities ▸ **+ New Opportunity** ▸ save ▸ a new row appears in the *Opportunities* tab (Zonal Head, ARC, TCV … filled in).
* Click an opportunity ▸ change MRC ▸ save ▸ the row in the Sheet changes. Delete ▸ the row disappears.
* Weekly Tracker ▸ add an update ▸ appears in the *Weekly* tab.
* Monthly Forecast ▸ type a target ▸ appears in *Settings* as `Target|YYYY-MM`.
* Edit the Sheet by hand (e.g. a PAM's Zonal Head in *PAM Mapping*) ▸ click **Refresh** in the app ▸ it shows the change.

## Troubleshooting
| Message | Fix |
|---|---|
| *Unauthorized – the access token is wrong* | Click **Change token** and enter the exact `API_TOKEN` value |
| *Could not reach the Google web app* / failed to fetch | URL must be the **/exec** one; deployment access must be **Anyone**; redeploy after editing the script (**Deploy ▸ Manage deployments ▸ ✎ ▸ Version: New version**) |
| *Sheet not found: …* | A tab was renamed – restore the original names |
| Dates look odd in the Sheet | Harmless – the app stores ISO dates (yyyy-mm-dd) and always reads them back correctly |

## Moving to Microsoft Excel for production
1. In the app: **Settings & Lists ▸ Download backup (JSON)**.
2. Build the production workbook from it: `python tools/make_backend.py wifi-pipeline-backup-….json Backend_Production.xlsx --keep-data` (or use the clean `Backend_Template.xlsx` to start empty). Upload it to OneDrive / SharePoint.
3. In `config.js` set `backend: "excel"` and fill the `excel` block (see README). Nothing else changes.

> Security: with Google, anyone who has the URL **and** the token can read and write the data – use it for testing only, and keep the token private.
