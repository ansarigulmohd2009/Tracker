# Managed Wi-Fi Pipeline – web app

A static HTML5 app (host it on **GitHub Pages**) with a spreadsheet as the database.
Everything you enter in the app is written to the backend workbook; every dashboard from the Excel build is recreated in the app and recalculated live from that data.

```
 Browser (GitHub Pages)  ──Microsoft sign-in──►  Microsoft Graph  ──►  Excel workbook on OneDrive / SharePoint   (recommended)
                         └────────────────────►  Apps Script web app ─►  Google Sheet                              (alternative)
```

## What's in the app
Leadership dashboard (Circle / PAM / Vertical filters) · Opportunities (add, edit, delete; Zonal Head auto-fills from the PAM) · Weekly Tracker ·
Weekly Dashboard (pick a month → Week 1…5, PAM-wise with Zonal Head) · Circle · PAM · Vertical · Stage Funnel · Aging heat maps · Top Strategic Deals ·
Monthly Forecast (editable monthly targets) · Win-Loss · Settings & Lists.  Same formulas as the Excel dashboards (ARC = MRC×12+OTC, TCV = MRC×months+OTC, weighted = TCV×probability, RAG by funnel age …).

## Folder
| Path | What it is |
|---|---|
| `index.html`, `js/`, `vendor/` | The app (Chart.js and MSAL are bundled – no CDN needed) |
| `config.js` | **The only file you edit** – chooses the backend and holds your IDs |
| `demo-data.js` | Fictional demo data (used when `backend: "demo"`) |
| `backend-google/Code.gs` | Apps Script for the Google Sheets option |
| `tools/` | Scripts used to build the backend workbook / verify the engine (optional) |

> The backend workbooks (`Backend_Template.xlsx`, `Backend_SAMPLE.xlsx`) contain your real PAM / Zonal Head names. **Do not upload them to the GitHub repo** – they live in OneDrive / Google Drive.

## Try it first (1 minute)
Open `index.html` through any web server (or after step 3 below) with `backend: "demo"` – sample data lives only in your browser (Reset demo clears it).

## Option A-free – Excel Online with a personal Microsoft account (no Azure subscription, no cost)
You do **not** need a company tenant or a paid Azure account. A free personal Microsoft account (outlook.com / hotmail / live) gives you OneDrive (5 GB) and Excel for the web, and app registrations are free.

1. **Backend file:** sign in at onedrive.live.com, upload `Backend_Template.xlsx` to the root of your OneDrive (keep the name, e.g. `WiFi_Backend.xlsx`).
2. **Check that your account supports it (2 minutes, recommended):** open https://developer.microsoft.com/graph/graph-explorer, sign in with the same account and run
   `GET https://graph.microsoft.com/v1.0/me/drive/root:/WiFi_Backend.xlsx:/workbook/tables`
   If it lists `tblOpp`, `tblWeekly`, … the Excel route works for you. If it errors, use Option B (Google Sheets) – it is also free.
3. **Register the app (free):** go to **https://entra.microsoft.com** (not a paid Azure sign-up – if a page asks for a credit card you are on the wrong page), sign in with the personal account ▸ *Identity ▸ Applications ▸ App registrations ▸ New registration*:
   * Supported account types: **Accounts in any organizational directory and personal Microsoft accounts**
   * Redirect URI: platform **Single-page application**, value = your GitHub Pages address, e.g. `https://<user>.github.io/<repo>/` (and `http://localhost:8000/` if you want to test locally)
   * Copy the **Application (client) ID**. No admin consent is needed – you approve the permissions yourself at first sign-in.
4. **config.js:**
   ```js
   backend: "excel",
   excel: { clientId: "<client id>", authority: "https://login.microsoftonline.com/common",
            filePath: "/WiFi_Backend.xlsx", scopes: ["User.Read", "Files.ReadWrite"] }
   ```
5. **GitHub Pages is free for public repositories** – the repo contains no data (only the app and anonymised demo data), so a public repo is fine. Never commit the `.xlsx` files.

If other people must enter data too, each needs a Microsoft account and edit access to the file (share it from OneDrive and use `shareUrl` instead of `filePath`).

## Option A – Microsoft Excel Online with a work / school (Microsoft 365) account
1. **Backend file.** Upload `Backend_Template.xlsx` to OneDrive / SharePoint (keep it `.xlsx`; do not rename the sheets, tables or headers). Fill / adjust the *PAM Mapping*, *Lists* and *Settings* sheets.
2. **Share link.** In OneDrive/SharePoint: *Share ▸ Copy link*, set it to people who should be able to **edit** (everyone who will enter data needs edit access; view-only people can open dashboards but cannot save). Copy the URL.
3. **Register the app** (free): Azure portal ▸ *Microsoft Entra ID ▸ App registrations ▸ New registration*.
   * Name: `Wi-Fi Pipeline`. Supported account types: *this organisational directory only* (or multi-tenant if you also use personal accounts).
   * Redirect URI: platform **Single-page application (SPA)**, value = your GitHub Pages address, e.g. `https://<user>.github.io/<repo>/` (exactly, with the trailing slash).
   * *API permissions ▸ Add ▸ Microsoft Graph ▸ Delegated*: `User.Read` and `Files.ReadWrite.All`. If your tenant requires it, click **Grant admin consent** (or ask your IT admin).
   * Copy the **Application (client) ID** and **Directory (tenant) ID**.
4. **Edit `config.js`:**
   ```js
   backend: "excel",
   excel: { clientId: "<client id>", authority: "https://login.microsoftonline.com/<tenant id>", shareUrl: "<the link from step 2>" }
   ```
5. **Publish:** create a GitHub repo, upload the folder contents (not the `.xlsx` files), *Settings ▸ Pages ▸ Deploy from branch ▸ main / root*. Open the Pages URL ▸ **Sign in**.

## Option B – Google Sheets (free, good for testing)
Step-by-step guide: **`GOOGLE_SETUP.md`** (import the workbook into Google Sheets, paste `backend-google/Code.gs`, set `API_TOKEN`, deploy as a web app), then set
`backend: "google"` and `google.webAppUrl` in `config.js`. The token is the only protection – anyone with URL + token can read and write, so prefer Option A for company data.

## Good to know
* **Security:** GitHub Pages is public but contains no data – data loads only after Microsoft sign-in, and only for people who can open the workbook. `clientId` / `tenantId` are not secrets.
* **Derived columns** (Zonal Head, Switch Count, ARC, TCV, Win/Loss Status, Closure Month, Order Closed Quarter, Current FY) are stored when you save, but the app always recalculates them – edit the *inputs*.
* **Editing in Excel directly** is fine (add rows to `tblOpp`, change PAM mapping …). Press **Refresh** in the app to reload. Concurrent edits are last-write-wins per row.
* **Weekly Dashboard weeks:** Week 1 = days 1–7, Week 2 = 8–14, Week 3 = 15–21, Week 4 = 22–28, Week 5 = 29–month end, by Funnel Generated Date (all statuses).
* **Funnel Age / RAG** count days since *Funnel Generated Date* (open deals); Won/Lost show *Closed*.
* Corporate tenants sometimes block user consent or SPA sign-in (Conditional Access). If sign-in fails with an admin-approval message, send step 3 to your IT admin.
* Rebuild the demo data / backend workbook from your own Excel build with `tools/export_demo.py` and `tools/make_backend.py`.
