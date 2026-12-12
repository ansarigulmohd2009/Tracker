/* Backend adapters: demo (browser storage) · Microsoft Excel Online (Graph API) · Google Sheets (Apps Script).
   Every adapter exposes:  init() · isReady() · signIn() · signOut() · load() · upsert(table, record) · remove(table, keyValue) */
(function (root) {
  "use strict";
  const T = root.SCHEMA.TABLES;
  const DAY = 864e5;
  const isoToSerial = s => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY) + 25569; };
  const serialToIso = n => new Date(Math.round((n - 25569) * DAY)).toISOString().slice(0, 10);

  // ---- record <-> {header: value}
  function toHeaders(tbl, rec, dateMode) {            // dateMode: "serial" (Excel) | "iso" (Google)
    const o = {};
    T[tbl].fields.forEach(([k, h, type]) => {
      let v = rec[k]; if (v == null || v === "") { o[h] = ""; return; }
      if (type === "date") o[h] = dateMode === "serial" ? isoToSerial(String(v)) : String(v).slice(0, 10);
      else if (type === "num" || type === "pct") o[h] = Number(v); else o[h] = v;
    });
    return o;
  }
  function fromHeaders(tbl, o) {
    const rec = {};
    T[tbl].fields.forEach(([k, h, type]) => {
      let v = o[h]; if (v == null || v === "") { rec[k] = ""; return; }
      if (type === "date") rec[k] = typeof v === "number" ? serialToIso(v) : (/^\d{4}-\d{2}-\d{2}/.test(String(v)) ? String(v).slice(0, 10) : "");
      else if (type === "num" || type === "pct") { const n = Number(v); rec[k] = isFinite(n) ? n : ""; }
      else rec[k] = String(v);
    });
    return rec;
  }
  const keyOf = (tbl, rec) => T[tbl].key ? rec[T[tbl].key] : null;

  // ================================================================ demo
  class DemoBackend {
    constructor(cfg) { this.name = "Demo (this browser only)"; this.k = "wifiDemoData_v1"; }
    async init() { if (!localStorage.getItem(this.k)) localStorage.setItem(this.k, JSON.stringify(this.seed())); }
    seed() {
      const src = JSON.parse(JSON.stringify(root.DEMO_DATA)); const shift = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(src.buildDate)) / DAY);
      const mv = s => { if (!s || !/^\d{4}-/.test(s)) return s; return new Date(Date.parse(s.slice(0, 10)) + shift * DAY).toISOString().slice(0, 10); };
      ["fgen", "pdate", "podate", "cmonth"].forEach(k => src.opps.forEach(o => { o[k] = mv(o[k]); }));
      src.weekly.forEach(w => { w.target = mv(w.target); });
      const wk = root.Engine.isoWeek(root.Engine.D.num(new Date().toISOString().slice(0, 10)));
      const wmax = Math.max(...src.weekly.map(w => w.week)); src.weekly.forEach(w => { w.week = w.week + (wk - wmax); });
      return src;
    }
    isReady() { return true; } async signIn() {} async signOut() { localStorage.removeItem(this.k); location.reload(); }
    async load() { return JSON.parse(localStorage.getItem(this.k)); }
    async upsert(tbl, rec) {
      const d = JSON.parse(localStorage.getItem(this.k)); const arr = d[tbl === "opp" ? "opps" : tbl], key = T[tbl].key;
      const i = arr.findIndex(r => r[key] === rec[key]); if (i >= 0) arr[i] = rec; else arr.push(rec);
      localStorage.setItem(this.k, JSON.stringify(d));
    }
    async remove(tbl, kv) { const d = JSON.parse(localStorage.getItem(this.k)); const n = tbl === "opp" ? "opps" : tbl; d[n] = d[n].filter(r => r[T[tbl].key] !== kv); localStorage.setItem(this.k, JSON.stringify(d)); }
  }

  // ================================================================ Microsoft Excel Online via Microsoft Graph
  class GraphBackend {
    constructor(cfg) {
      this.cfg = cfg.excel; this.name = "Microsoft Excel Online";
      this.scopes = this.cfg.scopes || ["User.Read", "Files.ReadWrite.All"];
      this.app = new root.msal.PublicClientApplication({ auth: { clientId: this.cfg.clientId, authority: this.cfg.authority || "https://login.microsoftonline.com/common",
        redirectUri: this.cfg.redirectUri || (location.origin + location.pathname) }, cache: { cacheLocation: "localStorage" } });
      this.loc = null;
    }
    async init() { const r = await this.app.handleRedirectPromise(); this.account = (r && r.account) || this.app.getAllAccounts()[0] || null; }
    isReady() { return !!this.account; }
    async signIn() { await this.app.loginRedirect({ scopes: this.scopes }); }
    async signOut() { await this.app.logoutRedirect({ account: this.account }); }
    async token() {
      try { return (await this.app.acquireTokenSilent({ scopes: this.scopes, account: this.account })).accessToken; }
      catch (e) { await this.app.acquireTokenRedirect({ scopes: this.scopes }); throw e; }
    }
    async graph(path, method = "GET", body) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const res = await fetch("https://graph.microsoft.com/v1.0" + path, { method, headers: { Authorization: "Bearer " + await this.token(), "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
        if (res.status === 429 || res.status === 503 || res.status === 409) { await new Promise(r => setTimeout(r, (Number(res.headers.get("Retry-After")) || 1 + attempt) * 1000)); continue; }
        if (!res.ok) { let m = res.statusText; try { m = (await res.json()).error.message; } catch (e) {} throw new Error("Graph " + res.status + ": " + m); }
        return res.status === 204 ? null : res.json();
      }
      throw new Error("Microsoft Graph is busy – please retry.");
    }
    async locate() {
      if (this.loc) return this.loc;
      let item;
      if (this.cfg.shareUrl) { const enc = "u!" + btoa(this.cfg.shareUrl).replace(/=+$/, "").replace(/\//g, "_").replace(/\+/g, "-"); item = await this.graph(`/shares/${enc}/driveItem?$select=id,parentReference`); }
      else item = await this.graph(`/me/drive/root:${encodeURI(this.cfg.filePath)}?$select=id,parentReference`);
      this.loc = `/drives/${item.parentReference.driveId}/items/${item.id}/workbook/tables`; return this.loc;
    }
    async readTable(tbl) {
      const base = await this.locate(); const r = await this.graph(`${base}/${T[tbl].table}/range?$select=values`);
      const v = r.values; return { headers: v[0].map(String), rows: v.slice(1) };
    }
    async load() {
      const out = {}; const map = { opp: "opps", weekly: "weekly", pam: "pam", lists: "lists", settings: "settings" };
      for (const tbl of Object.keys(map)) {
        const { headers, rows } = await this.readTable(tbl); const key = T[tbl].key;
        out[map[tbl]] = rows.map(r => { const o = {}; headers.forEach((h, i) => { o[h] = r[i]; }); return fromHeaders(tbl, o); })
          .filter(rec => key ? rec[key] !== "" : Object.values(rec).some(v => v !== ""));
      }
      return out;
    }
    async upsert(tbl, rec) {
      const base = await this.locate(); const { headers, rows } = await this.readTable(tbl); const key = T[tbl].key, kh = T[tbl].fields.find(f => f[0] === key)[1];
      const ki = headers.indexOf(kh); if (ki < 0) throw new Error(`Column "${kh}" not found in table ${T[tbl].table}`);
      const idx = rows.findIndex(r => String(r[ki]) === String(rec[key]));
      const vals = toHeaders(tbl, rec, "serial");
      const build = old => headers.map((h, i) => (h in vals) ? vals[h] : (old ? old[i] : ""));
      if (idx >= 0) return this.graph(`${base}/${T[tbl].table}/rows/itemAt(index=${idx})`, "PATCH", { values: [build(rows[idx])] });
      const blank = rows.findIndex(r => r[ki] === "" || r[ki] == null);
      if (blank >= 0) return this.graph(`${base}/${T[tbl].table}/rows/itemAt(index=${blank})`, "PATCH", { values: [build(null)] });
      return this.graph(`${base}/${T[tbl].table}/rows/add`, "POST", { index: null, values: [build(null)] });
    }
    async remove(tbl, kv) {
      const base = await this.locate(); const { headers, rows } = await this.readTable(tbl); const kh = T[tbl].fields.find(f => f[0] === T[tbl].key)[1];
      const idx = rows.findIndex(r => String(r[headers.indexOf(kh)]) === String(kv)); if (idx < 0) return;
      return this.graph(`${base}/${T[tbl].table}/rows/itemAt(index=${idx})`, "DELETE");
    }
  }

  // ================================================================ Google Sheets via Apps Script web app
  class GoogleBackend {
    constructor(cfg) { this.cfg = cfg.google; this.name = "Google Sheets"; this.pin = sessionStorage.getItem("wifiApiToken") || this.cfg.token || ""; }
    async init() {} isReady() { return !!this.pin; }
    async signIn() { const t = prompt("Enter the access token for the Google Sheets backend"); if (t) { sessionStorage.setItem("wifiApiToken", t); location.reload(); } }
    async signOut() { sessionStorage.removeItem("wifiApiToken"); location.reload(); }
    async call(payload) {
      let res; try { res = await fetch(this.cfg.webAppUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ token: this.pin }, payload)) }); }
      catch (e) { throw new Error("Could not reach the Google web app. Check google.webAppUrl in config.js and that the deployment access is set to 'Anyone'."); }
      let j; try { j = await res.json(); } catch (e) { throw new Error("The Google web app did not return data (is the URL the /exec address of a deployed web app?)."); }
      if (j.error) { if (j.error === "Unauthorized") { sessionStorage.removeItem("wifiApiToken"); throw new Error("Unauthorized – the access token is wrong. Use 'Change token' and enter the API_TOKEN you set in Apps Script."); } throw new Error(j.error); }
      return j;
    }
    async load() {
      const j = await this.call({ action: "load", sheets: Object.fromEntries(Object.keys(T).map(k => [k, T[k].sheet])) });
      const out = {}; const map = { opp: "opps", weekly: "weekly", pam: "pam", lists: "lists", settings: "settings" };
      for (const tbl of Object.keys(map)) {
        const { headers, rows } = j.tables[tbl]; const key = T[tbl].key;
        out[map[tbl]] = rows.map(r => { const o = {}; headers.forEach((h, i) => { o[h] = r[i]; }); return fromHeaders(tbl, o); })
          .filter(rec => key ? rec[key] !== "" : Object.values(rec).some(v => v !== ""));
      }
      return out;
    }
    async upsert(tbl, rec) { const kh = T[tbl].fields.find(f => f[0] === T[tbl].key)[1]; return this.call({ action: "upsert", sheet: T[tbl].sheet, keyHeader: kh, record: toHeaders(tbl, rec, "iso") }); }
    async remove(tbl, kv) { const kh = T[tbl].fields.find(f => f[0] === T[tbl].key)[1]; return this.call({ action: "remove", sheet: T[tbl].sheet, keyHeader: kh, keyValue: kv }); }
  }

  root.Backends = { create(cfg) { return cfg.backend === "excel" ? new GraphBackend(cfg) : cfg.backend === "google" ? new GoogleBackend(cfg) : new DemoBackend(cfg); },
    _test: { toHeaders, fromHeaders, isoToSerial, serialToIso } };
})(typeof window !== "undefined" ? window : globalThis);
