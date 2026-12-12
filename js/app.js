(function () {
"use strict";
const E = Engine, D = E.D, T = SCHEMA.TABLES, CFG = APP_CONFIG;
const $ = (s, r = document) => r.querySelector(s);
const pad = n => String(n).padStart(2, "0");
const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
let backend, raw, ctx, rows, page = "leadership", charts = {};
const S = { lead: { circle: "All", pam: "All", vert: "All" }, wd: { month: null, zh: "All", metric: 0 }, opp: { q: "", status: "All", pam: "All", stage: "All" }, fc: { fy: null } };

// ------------------------------------------------------------------ formatting
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const IN = "en-IN";
const n0 = v => Math.round(v).toLocaleString(IN), n1 = v => v.toLocaleString(IN, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const Lk = v => n1(v / 1e5), Cr = v => (v / 1e7).toLocaleString(IN, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const Pc = v => (v * 100).toFixed(1) + "%";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtD = iso => { if (!iso) return ""; const [y, m, d] = iso.split("-"); return d + "-" + MON[m - 1] + "-" + y.slice(2); };
const chip = t => t ? `<span class="chip ${esc(t)}">${esc(t)}</span>` : "";
const KIND = { L: v => v ? Lk(v) : "–", n: v => v ? n0(v) : "–", p: v => v ? Pc(v) : "–", t: v => esc(v), c: v => esc(v), chip: v => chip(v), R: v => v, RC: v => v, d: v => fmtD(v), m: v => v == null ? "" : D.label(v) };
const ALIGN = { L: "n", n: "n", p: "n", t: "", c: "c", chip: "c", R: "", RC: "c", d: "c", m: "c" };
function table(cols, data, o = {}) {
  const head = "<tr>" + cols.map(c => `<th>${c[0]}</th>`).join("") + "</tr>";
  const cell = (c, r, i) => `<td class="${ALIGN[c[2]]}">${KIND[c[2]](c[1](r, i))}</td>`;
  const body = data.map((r, i) => `<tr class="${(o.click ? "click " : "") + (o.dim && o.dim(r) ? "dim" : "")}" ${o.click ? `data-k="${esc(o.click(r))}"` : ""}>${cols.map(c => cell(c, r, i)).join("")}</tr>`).join("");
  const foot = o.total ? `<tr class="tot">${cols.map(c => cell(c, o.total, -1)).join("")}</tr>` : "";
  return `<div class="tw" ${o.id ? `id="${o.id}"` : ""} ${o.h ? `style="max-height:${o.h}px"` : ""}><table><thead>${head}</thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table></div>`;
}
const cards = (items, cls = "") => `<div class="cards ${cls}">` + items.map(i => `<div class="card ${i[3] || ""}"><div class="l">${i[0]}</div><div class="v">${i[1]}</div><div class="s">${i[2] || "&nbsp;"}</div></div>`).join("") + "</div>";
const panel = (title, id, tall) => `<div class="panel"><h3>${title}</h3><div class="chart ${tall ? "tall" : ""}"><canvas id="${id}"></canvas></div></div>`;
const sel = (key, opts, val, label) => `<label>${label}<select data-s="${key}">${opts.map(o => { const v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(t)}</option>`; }).join("")}</select></label>`;
const heat = (v, max, rgb = "232,80,91") => v > 0 && max > 0 ? `background:rgba(${rgb},${(0.12 + 0.75 * v / max).toFixed(2)})` : "";

// ------------------------------------------------------------------ charts
const PAL = ["#1F5FA8", "#12A4A4", "#F28C28", "#0B2A4A", "#7FA8D9", "#9AD0CB", "#F2B01E", "#6B7A90", "#D64545", "#2E9E5B", "#8E6BBF", "#C97B84", "#4F8A8B", "#B5A642", "#A3B4C8", "#E07A5F"];
Chart.defaults.font.family = "Arial"; Chart.defaults.font.size = 11; Chart.defaults.color = "#44546A";
Chart.register({ id: "vl", afterDatasetsDraw(ch, a, opt) {
  if (!opt || !opt.on) return; const c = ch.ctx; c.save(); c.font = "10px Arial"; c.fillStyle = "#1F2937"; const h = ch.options.indexAxis === "y";
  ch.data.datasets.forEach((ds, i) => { if (ds.type === "line" || ds.noLabel) return; ch.getDatasetMeta(i).data.forEach((b, j) => { const v = ds.data[j]; if (v == null || v === 0 || Array.isArray(v)) return;
    c.textAlign = h ? "left" : "center"; c.textBaseline = h ? "middle" : "bottom"; c.fillText(opt.fmt ? opt.fmt(v) : v, h ? b.x + 4 : b.x, h ? b.y : b.y - 3); }); }); c.restore(); } });
function mk(id, cfg) {
  const el = document.getElementById(id); if (!el) return; if (charts[id]) charts[id].destroy();
  cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: false }, cfg.options || {});
  cfg.options.plugins = Object.assign({ legend: { position: "bottom", labels: { boxWidth: 12 } } }, cfg.options.plugins || {});
  charts[id] = new Chart(el, cfg);
}
const numFmt = v => Number(v).toLocaleString(IN, { maximumFractionDigits: 1 });
function bar(id, labels, sets, o = {}) {
  mk(id, { type: "bar", data: { labels, datasets: sets.map((s, i) => Object.assign({ backgroundColor: PAL[i], borderRadius: 2, yAxisID: s.y2 ? "y2" : "y" }, s)) },
    options: { indexAxis: o.h ? "y" : "x", layout: { padding: { right: o.h ? 34 : 6, top: 14 } }, plugins: { legend: { display: sets.length > 1 }, vl: { on: o.labels !== false, fmt: o.fmt || numFmt } },
      scales: Object.assign({ x: { grid: { display: !!o.h }, ticks: { maxRotation: 60 } }, y: { beginAtZero: true, ticks: o.tick ? { callback: o.tick } : {} } }, sets.some(s => s.y2) ? { y2: { position: "right", beginAtZero: true, grid: { display: false } } } : {}) } });
}
const lineSet = (label, data, color, y2) => ({ type: "line", label, data, borderColor: color, backgroundColor: color, tension: 0, pointRadius: 3, y2, order: 0, noLabel: true });
function funnel(id, labels, vals, color = PAL[0]) {
  const mx = Math.max(1, ...vals);
  mk(id, { type: "bar", data: { labels, datasets: [{ data: vals.map(v => [-v / 2, v / 2]), backgroundColor: color, noLabel: true }] },
    options: { indexAxis: "y", categoryPercentage: 0.95, barPercentage: 0.98, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => numFmt(vals[c.dataIndex]) } } },
      scales: { x: { display: false, min: -mx / 2 * 1.05, max: mx / 2 * 1.05 }, y: { grid: { display: false } } } } });
}
function doughnut(id, labels, vals, colors) { mk(id, { type: "doughnut", data: { labels, datasets: [{ data: vals, backgroundColor: colors, borderColor: "#fff" }] }, options: { cutout: "55%", plugins: { legend: { position: "right" } } } }); }

// ------------------------------------------------------------------ data
function recompute() { ctx = E.buildCtx(raw, todayStr()); rows = E.deriveAll(raw.opps, ctx); }
async function reload() { raw = await backend.load(); ["opps", "weekly", "pam", "lists", "settings"].forEach(k => { raw[k] = raw[k] || []; }); recompute(); }
function toast(msg, err) { const t = $("#toast"); t.textContent = msg; t.className = err ? "err" : ""; t.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.display = "none"; }, err ? 7000 : 2500); }
const list = k => k === "YN" ? ["Y", "N"] : k === "pams" ? ctx.pams : (ctx.lists[k] || []);
const targets = () => { const o = {}; raw.settings.forEach(s => { if (String(s.key).startsWith("Target|")) o[String(s.key).slice(7)] = s.value; }); return o; };

// ------------------------------------------------------------------ pages
const PAGES = [["grp", "OVERVIEW"], ["leadership", "Leadership"], ["grp", "DATA ENTRY"], ["opps", "Opportunities"], ["weekly", "Weekly Tracker"],
  ["grp", "DASHBOARDS"], ["wdash", "Weekly Dashboard"], ["circle", "Circle"], ["pam", "PAM"], ["vertical", "Vertical"], ["stage", "Stage Funnel"], ["aging", "Aging"],
  ["top", "Top Strategic Deals"], ["forecast", "Monthly Forecast"], ["winloss", "Win-Loss"], ["grp", "SETUP"], ["settings", "Settings & Lists"]];
const TITLES = { leadership: "Leadership Dashboard", opps: "Opportunities", weekly: "Weekly Progress Tracker", wdash: "Weekly Dashboard – New Funnel Creation", circle: "Circle Dashboard", pam: "PAM Dashboard",
  vertical: "Vertical Dashboard", stage: "Stage Funnel Dashboard", aging: "Opportunity Aging Dashboard", top: "Top Strategic Deals", forecast: "Monthly Closure Forecast", winloss: "Win-Loss Analysis", settings: "Settings & Lists" };
const head = (extra = "") => `<div class="top"><h2>${TITLES[page]}</h2><span class="meta">Amounts in ₹ Lakhs unless stated · as of ${fmtD(todayStr())} · ${ctx.curFY}</span><span class="sp"></span>${extra}</div>`;

function pLead() {
  const f = S.lead, k = E.leadership(rows, ctx, f);
  const bar_ = `<div class="bar">${sel("lead.circle", ["All", ...ctx.lists.Circle || []], f.circle, "Circle")}${sel("lead.pam", ["All", ...ctx.pams], f.pam, "PAM")}${sel("lead.vert", ["All", ...ctx.lists.Vertical || []], f.vert, "Vertical")}<span class="note">Filters drive the cards and charts (not the Top Deals table).</span></div>`;
  const cs = [
    ["Total Funnel", "₹ " + Cr(k.funnel) + " Cr", k.open + " open opportunities · TCV"], ["Total MRC", "₹ " + Lk(k.mrc) + " L", "Monthly recurring · open funnel", "t"],
    ["Total ARC", "₹ " + Cr(k.arc) + " Cr", "Annual = MRC × 12 + OTC", "t"], ["Total OTC", "₹ " + Lk(k.otc) + " L", "One-time charges · open funnel", "t"],
    ["Total TCV", "₹ " + Cr(k.totalTcv) + " Cr", "incl. Won ₹ " + Cr(k.wonTcv) + " Cr"], ["Weighted Funnel", "₹ " + Cr(k.wtd) + " Cr", "Probability-adjusted TCV", "o"],
    ["Current Quarter Forecast", "₹ " + Cr(k.curQ) + " Cr", ctx.curQLabel + " · weighted", "o"], ["Next Quarter Forecast", "₹ " + Cr(k.nextQ) + " Cr", ctx.nextQLabel + " · weighted", "o"],
    ["Open Opportunities", k.open, "Avg TCV ₹ " + Lk(k.avgDeal) + " L"], ["Won Opportunities", k.won, "Won TCV ₹ " + Cr(k.wonTcv) + " Cr", "g"],
    ["Red Opportunities", k.red, "Over " + ctx.amber + " days since funnel generated", "r"], ["Amber Opportunities", k.amber, (ctx.green + 1) + "–" + ctx.amber + " days since funnel generated", "a"],
    ["Green Opportunities", k.green, "Up to " + ctx.green + " days since funnel generated", "g"], ["Win Rate", Pc(k.winRate), k.won + " won / " + k.lost + " lost", "g"], ["Average Deal Size", "₹ " + Lk(k.avgDeal) + " L", "Open TCV ÷ open opportunities"]];
  const top = E.topDeals(rows, 10);
  const html = head() + bar_ + cards(cs) + `<div class="grid">${panel("Circle Funnel – Open TCV vs Weighted (₹ L)", "c1", 1)}${panel("PAM Funnel – Top 10 by TCV (₹ L)", "c2", 1)}${panel("Stage Funnel – Opportunities Reached Stage", "c3")}${panel("Forecast Trend – Next 12 Months (₹ L)", "c4")}${panel("Opportunity Aging – Days Since Funnel Generated (₹ L)", "c5")}${panel("RAG Status – Open Opportunities", "c6")}</div>`
    + `<div class="sec-t">TOP 10 STRATEGIC DEALS (unfiltered)</div>` + topTable(top);
  return { html, draw() {
    const cc = k.circle.slice().sort((a, b) => b.tcv - a.tcv || 0); bar("c1", cc.map(x => x.key), [{ label: "Funnel TCV", data: cc.map(x => x.tcv / 1e5) }, { label: "Weighted", data: cc.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }], { h: 1 });
    const pp = E.topN(k.pam, "tcv", 10); bar("c2", pp.map(x => x.key), [{ label: "Funnel TCV", data: pp.map(x => x.tcv / 1e5) }, { label: "Weighted", data: pp.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }], { h: 1 });
    const st = k.stage.rows.slice(0, ctx.stages.indexOf("Won") + 1); funnel("c3", st.map(x => `${x.key} (${x.reached})`), st.map(x => x.reached));
    bar("c4", k.trend.map(x => x.label), [{ label: "Weighted", data: k.trend.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }, { label: "TCV", data: k.trend.map(x => x.tcv / 1e5) }], { labels: false });
    bar("c5", k.aging.rows.map(x => x.key), [{ label: "TCV", data: k.aging.rows.map(x => x.tcv / 1e5) }, { label: "Weighted", data: k.aging.rows.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }]);
    doughnut("c6", ["Green", "Amber", "Red"], [k.green, k.amber, k.red], ["#2E9E5B", "#F2B01E", "#D64545"]);
  } };
}
function topTable(top) {
  return table([["Rank", (r, i) => i + 1, "c"], ["Opp ID", r => r.id, "c"], ["Account Name", r => r.acct, "t"], ["Circle", r => r.circle, "t"], ["PAM", r => r.pam, "t"], ["MRC", r => r.mrc, "L"], ["OTC", r => r.otc, "L"], ["TCV", r => r.tcv, "L"],
    ["Prob.", r => r.prob, "p"], ["Weighted", r => r.wtd, "L"], ["Expected Closure", r => r.cmonthStr, "d"], ["Current Stage", r => r.stage, "t"], ["Risk (RAG)", r => r.rag, "chip"]], top);
}

function pCircle() {
  const t = E.circleTable(rows, ctx), tot = Object.assign({ key: "TOTAL" }, t.total);
  const html = head() + cards([["Funnel MRC", Lk(tot.mrc)], ["Funnel ARC", Lk(tot.arc)], ["Funnel OTC", Lk(tot.otc)], ["Funnel TCV", Lk(tot.tcv)], ["Weighted Funnel", Lk(tot.wtd), "", "o"], ["Open", tot.open], ["Won", tot.won, "", "g"], ["Lost", tot.lost, "", "r"],
    ["Win Rate", Pc(tot.winRate), "", "g"], ["Avg Deal Size", Lk(tot.avgDeal)], ["Avg MRC", Lk(tot.avgMrc)]], "c6")
    + table([["Circle", r => r.key, "t"], ["Open Opps", r => r.open, "n"], ["Won", r => r.won, "n"], ["Lost", r => r.lost, "n"], ["Funnel MRC", r => r.mrc, "L"], ["Funnel ARC", r => r.arc, "L"], ["Funnel OTC", r => r.otc, "L"], ["Funnel TCV", r => r.tcv, "L"],
      ["Weighted Funnel", r => r.wtd, "L"], ["Win Rate %", r => r.winRate, "p"], ["Avg Deal Size", r => r.avgDeal, "L"], ["Avg MRC", r => r.avgMrc, "L"], ["FY Forecast (Weighted)", r => r.fyForecast, "L"], ["Rank", r => r.rank, "c"]], t.rows, { total: tot })
    + `<div class="grid">${panel("Funnel by Circle – Open TCV (₹ L)", "a1", 1)}${panel("MRC by Circle (₹ L / month)", "a2", 1)}${panel("Weighted Revenue by Circle (₹ L)", "a3", 1)}${panel("Top 5 Circles – Weighted Funnel (₹ L)", "a4")}${panel("Forecast by Circle – Current FY Weighted (₹ L)", "a5")}${panel("Win Rate by Circle", "a6")}</div>`;
  return { html, draw() { const L = t.rows.map(x => x.key);
    bar("a1", L, [{ label: "TCV", data: t.rows.map(x => x.tcv / 1e5) }], { h: 1 }); bar("a2", L, [{ label: "MRC", data: t.rows.map(x => x.mrc / 1e5), backgroundColor: PAL[1] }], { h: 1 });
    bar("a3", L, [{ label: "Weighted", data: t.rows.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }], { h: 1 });
    bar("a4", t.top5.map(x => x.key), [{ label: "Weighted", data: t.top5.map(x => x.wtd / 1e5), backgroundColor: PAL[3] }], { h: 1 });
    bar("a5", L, [{ label: "FY Forecast", data: t.rows.map(x => x.fyForecast / 1e5) }]); bar("a6", L, [{ label: "Win rate", data: t.rows.map(x => x.winRate * 100), backgroundColor: PAL[9] }], { fmt: v => v.toFixed(0) + "%" }); } };
}
function pPam() {
  const t = E.pamTable(rows, ctx), tot = Object.assign({ key: "TOTAL", zh: "" }, t.total);
  const rank = (title, arr, f, kind) => `<div><div class="sec-t">${title}</div>` + table([["PAM", r => r.key, "t"], [f[0], r => r[f[1]], kind]], arr, { h: 330 }) + "</div>";
  const html = head() + cards([["Total Opportunities", tot.total], ["Open Opportunities", tot.open], ["MRC", Lk(tot.mrc)], ["ARC", Lk(tot.arc)], ["TCV", Lk(tot.tcv)], ["Weighted Funnel", Lk(tot.wtd), "", "o"], ["Won", tot.won, "", "g"], ["Lost", tot.lost, "", "r"], ["Win Rate", Pc(tot.winRate), "", "g"], ["Avg Sales Cycle (days)", n0(tot.avgCycle)]], "c6")
    + table([["PAM", r => r.key, "t"], ["Zonal Head", r => r.zh, "t"], ["Total Opps", r => r.total, "n"], ["Open", r => r.open, "n"], ["MRC (Open)", r => r.mrc, "L"], ["ARC (Open)", r => r.arc, "L"], ["TCV (Open)", r => r.tcv, "L"], ["Weighted", r => r.wtd, "L"],
      ["Won", r => r.won, "n"], ["Lost", r => r.lost, "n"], ["Win Rate %", r => r.winRate, "p"], ["Avg Sales Cycle (Days, Won)", r => r.avgCycle, "n"], ["Won TCV", r => r.wonTcv, "L"]], t.rows, { total: tot })
    + `<div class="grid">${rank("Top 10 – Funnel (TCV)", t.topTcv, ["TCV (₹ L)", "tcv"], "L")}${rank("Top 10 – Weighted Funnel", t.topWtd, ["Weighted (₹ L)", "wtd"], "L")}${rank("Top Performers – Won TCV", t.topPerf, ["Won TCV (₹ L)", "wonTcv"], "L")}${rank("Lowest Conversion", t.lowConv, ["Win Rate", "winRate"], "p")}</div>`
    + `<div class="grid">${panel("Top 10 PAMs – Funnel TCV (₹ L)", "p1", 1)}${panel("Top 10 PAMs – Weighted Funnel (₹ L)", "p2", 1)}${panel("Top Performers – Won TCV (₹ L)", "p3")}${panel("Lowest Conversion – Win Rate %", "p4")}</div>`;
  return { html, draw() {
    bar("p1", t.topTcv.map(x => x.key), [{ label: "TCV", data: t.topTcv.map(x => x.tcv / 1e5) }], { h: 1 }); bar("p2", t.topWtd.map(x => x.key), [{ label: "Weighted", data: t.topWtd.map(x => x.wtd / 1e5), backgroundColor: PAL[1] }], { h: 1 });
    bar("p3", t.topPerf.map(x => x.key), [{ label: "Won TCV", data: t.topPerf.map(x => x.wonTcv / 1e5), backgroundColor: PAL[9] }], { h: 1 });
    bar("p4", t.lowConv.map(x => x.key), [{ label: "Win rate", data: t.lowConv.map(x => x.winRate * 100), backgroundColor: PAL[8] }], { h: 1, fmt: v => v.toFixed(0) + "%" }); } };
}
function pVertical() {
  const t = E.verticalTable(rows, ctx), tot = Object.assign({ key: "TOTAL" }, t.total, { share: 1 });
  const html = head() + cards([["Opportunity Count (Open)", tot.open], ["Pipeline Value – TCV", Lk(tot.tcv)], ["Forecast Revenue – Weighted", Lk(tot.wtd), "", "o"], ["Win Rate", Pc(tot.winRate), "", "g"], ["Average Deal Size", Lk(tot.avgDeal)]])
    + table([["Vertical", r => r.key, "t"], ["Opportunity Count (Open)", r => r.open, "n"], ["Won", r => r.won, "n"], ["Lost", r => r.lost, "n"], ["Pipeline Value (TCV)", r => r.tcv, "L"], ["Forecast Revenue (Weighted)", r => r.wtd, "L"], ["Win Rate %", r => r.winRate, "p"], ["Avg Deal Size", r => r.avgDeal, "L"], ["Funnel MRC", r => r.mrc, "L"], ["% of Pipeline", r => r.share, "p"]], t.rows, { total: tot })
    + `<div class="grid">${panel("Revenue by Vertical – Pipeline vs Weighted (₹ L)", "v1", 1)}${panel("Opportunities by Vertical (Open)", "v2", 1)}${panel("Win Rate by Vertical", "v3", 1)}${panel("Pipeline Share by Vertical", "v4", 1)}</div>`;
  return { html, draw() { const L = t.rows.map(x => x.key);
    bar("v1", L, [{ label: "Pipeline TCV", data: t.rows.map(x => x.tcv / 1e5) }, { label: "Weighted", data: t.rows.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }], { labels: false });
    bar("v2", L, [{ label: "Open", data: t.rows.map(x => x.open), backgroundColor: PAL[1] }], { h: 1 }); bar("v3", L, [{ label: "Win rate", data: t.rows.map(x => x.winRate * 100), backgroundColor: PAL[9] }], { fmt: v => v.toFixed(0) + "%" });
    doughnut("v4", L, t.rows.map(x => x.tcv), PAL); } };
}
function pStage() {
  const t = E.stageTable(rows, ctx), wi = ctx.stages.indexOf("Won"), open = t.rows.slice(0, wi);
  const html = head() + cards([["Total Opportunities", t.total], ["Open Opportunities", open.reduce((s, x) => s + x.count, 0)], ["Won", t.rows[wi].count, "", "g"], ["Lost", (t.rows[wi + 1] || {}).count || 0, "", "r"], ["End-to-end Win Yield", Pc(t.rows[wi].conv), "", "g"]], "")
    + table([["Stage", r => r.key, "t"], ["Opportunity Count", r => r.count, "n"], ["MRC", r => r.mrc, "L"], ["TCV", r => r.tcv, "L"], ["Weighted Revenue", r => r.wtd, "L"], ["Reached Stage (cumulative)", r => r.reached == null ? "" : r.reached, "n"],
      ["Conversion %", r => r.conv, "p"], ["Drop-off %", r => r.drop || 0, "p"], ["Default Probability", r => r.prob, "p"]], t.rows)
    + `<div class="note">Conversion % = share of opportunities that reached the stage and progressed to the next one (Won row = end-to-end yield; Lost row = share of all opportunities lost). 'Reached' counts opportunities currently at this stage or beyond (excluding Lost).</div>`
    + `<div class="grid">${panel("Opportunity Funnel – Reached Stage (count)", "s1", 1)}${panel("Weighted Revenue by Stage (₹ L)", "s2", 1)}${panel("Stage-to-Stage Conversion %", "s3")}${panel("MRC and TCV by Stage (₹ L)", "s4")}</div>`;
  return { html, draw() {
    const fr = t.rows.slice(0, wi + 1); funnel("s1", fr.map(x => `${x.key} (${x.reached})`), fr.map(x => x.reached));
    bar("s2", open.map(x => x.key), [{ label: "Weighted", data: open.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }]); bar("s3", open.map(x => x.key), [{ label: "Conversion", data: open.map(x => x.conv * 100), backgroundColor: PAL[9] }], { fmt: v => v.toFixed(0) + "%" });
    bar("s4", open.map(x => x.key), [{ label: "MRC", data: open.map(x => x.mrc / 1e5), backgroundColor: PAL[1] }, { label: "TCV", data: open.map(x => x.tcv / 1e5) }], { labels: false }); } };
}
function pAging() {
  const t = E.agingTable(rows, ctx), tot = Object.assign({ key: "TOTAL", share: 1 }, t.total), old = t.rows.slice(2);
  const hm = (title, data, fmt) => { const mx = Math.max(0, ...data.flatMap(r => r.cells)); return `<div><div class="sec-t">${title}</div><div class="tw"><table><thead><tr><th></th>${t.rows.map(b => `<th>${b.key}</th>`).join("")}<th>Total</th></tr></thead><tbody>`
    + data.map(r => `<tr><td><b>${esc(r.key)}</b></td>${r.cells.map(c => `<td class="heat" style="${heat(c, mx)}">${c ? fmt(c) : "–"}</td>`).join("")}<td class="c"><b>${fmt(r.cells.reduce((a, b) => a + b, 0))}</b></td></tr>`).join("") + "</tbody></table></div></div>"; };
  const html = head() + cards([["Open Opportunities", tot.count], ["Funnel TCV", Lk(tot.tcv)], ["Weighted", Lk(tot.wtd), "", "o"], ["Aged > 30 Days (Count)", old.reduce((s, x) => s + x.count, 0), "", "a"], ["Aged > 30 Days (% of TCV)", Pc(old.reduce((s, x) => s + x.share, 0)), "", "a"], ["Aged > 90 Days (Count)", t.rows[4].count, "", "r"]], "c6")
    + `<div class="note">Age = days since Funnel Generated Date (open opportunities only).</div>`
    + table([["Age Bucket", r => r.key, "t"], ["From (days)", r => r.lo, "c"], ["To (days)", r => r.hi > 1e6 ? "∞" : r.hi, "c"], ["Count", r => r.count, "n"], ["MRC", r => r.mrc, "L"], ["Weighted Revenue", r => r.wtd, "L"], ["TCV", r => r.tcv, "L"], ["% of Total Funnel", r => r.share, "p"]], t.rows, { total: tot })
    + `<div class="grid">${hm("Heat map – opportunity count by stage × age", t.stageHeat, v => n0(v))}${hm("Heat map – weighted funnel (₹ L) by circle × age", t.circleHeat.map(r => ({ key: r.key, cells: r.cells.map(c => c / 1e5) })), v => n1(v))}</div>`
    + `<div class="grid">${panel("Opportunities by Age Bucket (count)", "g1")}${panel("Funnel Value by Age Bucket (₹ L)", "g2")}</div>`;
  return { html, draw() { bar("g1", t.rows.map(x => x.key), [{ label: "Count", data: t.rows.map(x => x.count) }]); bar("g2", t.rows.map(x => x.key), [{ label: "TCV", data: t.rows.map(x => x.tcv / 1e5), backgroundColor: PAL[1] }, { label: "Weighted", data: t.rows.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }], { labels: false }); } };
}
function pTop() {
  const top = E.topDeals(rows, 20), sum = (f) => top.reduce((s, r) => s + f(r), 0), openTcv = rows.filter(r => r.status === "Open").reduce((s, r) => s + r.tcv, 0);
  const html = head() + cards([["Top 20 TCV (₹ L)", Lk(sum(r => r.tcv))], ["% of Open Funnel TCV", Pc(openTcv ? sum(r => r.tcv) / openTcv : 0)], ["Top 20 Weighted (₹ L)", Lk(sum(r => r.wtd)), "", "o"], ["Deals at Risk (Red)", top.filter(r => r.rag === "Red").length, "", "r"]], "c4")
    + `<div class="note">Ranked by TCV (highest first) among open opportunities. Rank is on unweighted TCV; compare with Probability and Weighted.</div>` + topTable(top)
    + `<div class="grid">${panel("Top 10 Strategic Deals by TCV (₹ L)", "t1", 1)}${panel("Top 10 – TCV vs Weighted (₹ L)", "t2", 1)}</div>`;
  return { html, draw() { const t10 = top.slice(0, 10); bar("t1", t10.map(r => r.acct), [{ label: "TCV", data: t10.map(r => r.tcv / 1e5) }], { h: 1 }); bar("t2", t10.map(r => r.acct), [{ label: "TCV", data: t10.map(r => r.tcv / 1e5) }, { label: "Weighted", data: t10.map(r => r.wtd / 1e5), backgroundColor: PAL[2] }], { labels: false }); } };
}
function pForecast() {
  const fys = []; for (let k = -2; k <= 2; k++) fys.push("FY" + pad((ctx.curFYStartYear + k) % 100) + "-" + pad((ctx.curFYStartYear + k + 1) % 100));
  if (!S.fc.fy) S.fc.fy = ctx.curFY;
  const f = E.forecast(rows, ctx, S.fc.fy, targets()), ach = r => r.target ? (r.wtd + r.wonTcv) / r.target : 0;
  const cols = (first, lab) => [[first, r => r[lab], "t"], ["Expected Closures (#)", r => r.count, "n"], ["MRC", r => r.mrc, "L"], ["ARC", r => r.arc, "L"], ["OTC", r => r.otc, "L"], ["TCV", r => r.tcv, "L"], ["Weighted Forecast", r => r.wtd, "L"], ["Actual Won (#)", r => r.wonN, "n"], ["Actual Won TCV", r => r.wonTcv, "L"]];
  const tgtCol = ["Target TCV (₹ L, editable)", r => r.key ? `<input type="number" style="width:90px;min-width:0" data-tgt="${r.key}" value="${r.target ? r.target / 1e5 : ""}">` : (r.target ? Lk(r.target) : ""), "R"];
  const ach_ = ["Projected Achievement %", r => ach(r), "p"];
  const html = head(`<span class="bar" style="margin:0;padding:4px 10px">${sel("fc.fy", fys, S.fc.fy, "Financial Year")}</span>`)
    + table([...cols("Month", "label"), tgtCol, ach_], f.months, { total: Object.assign({ label: "FY TOTAL" }, f.total) })
    + `<div class="sec-t">QUARTER VIEW</div>` + table([...cols("Quarter", "label"), ["Target", r => r.target, "L"], ach_], f.quarters)
    + `<div class="sec-t">FINANCIAL YEAR VIEW</div>` + table([...cols("Financial Year", "label"), ["Target", r => r.target, "L"], ach_], f.fys)
    + `<div class="grid">${panel("Monthly Trend – TCV and Weighted Forecast (₹ L) with Expected Closures", "f1", 1)}${panel("Quarter Trend (₹ L)", "f2")}${panel("Financial Year Trend (₹ L)", "f3")}${panel("Forecast vs Actual vs Target (₹ L)", "f4", 1)}</div>`;
  return { html, draw() { const M = f.months;
    bar("f1", M.map(x => x.label), [{ label: "TCV", data: M.map(x => x.tcv / 1e5) }, { label: "Weighted", data: M.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }, lineSet("Expected closures (#)", M.map(x => x.count), PAL[3], true)], { labels: false });
    const q = f.quarters; bar("f2", q.map(x => x.label), [{ label: "TCV", data: q.map(x => x.tcv / 1e5) }, { label: "Weighted", data: q.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }, { label: "Won TCV", data: q.map(x => x.wonTcv / 1e5), backgroundColor: PAL[9] }], { labels: false });
    const y = f.fys; bar("f3", y.map(x => x.label), [{ label: "TCV", data: y.map(x => x.tcv / 1e5) }, { label: "Weighted", data: y.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }, { label: "Won TCV", data: y.map(x => x.wonTcv / 1e5), backgroundColor: PAL[9] }], { labels: false });
    bar("f4", M.map(x => x.label), [{ label: "Weighted forecast", data: M.map(x => x.wtd / 1e5), backgroundColor: PAL[2] }, { label: "Actual won", data: M.map(x => x.wonTcv / 1e5), backgroundColor: PAL[9] }, lineSet("Target", M.map(x => x.target / 1e5), PAL[3])], { labels: false }); } };
}
function pWinLoss() {
  const w = E.winLoss(rows, ctx);
  const html = head() + cards([["Total Won", w.won, "", "g"], ["Total Lost", w.lost, "", "r"], ["Win Rate %", Pc(w.winRate), "", "g"], ["Loss %", Pc(w.lossPct), "", "r"], ["Revenue Won – TCV (₹ L)", Lk(w.wonTcv), "", "g"], ["Revenue Lost – TCV (₹ L)", Lk(w.lostTcv), "", "r"]], "c6")
    + `<div class="grid"><div><div class="sec-t">LOSS REASONS</div>${table([["Loss Reason", r => r.key, "t"], ["Lost Count", r => r.count, "n"], ["Lost TCV (₹ L)", r => r.tcv, "L"], ["% of Lost Deals", r => r.share, "p"]], w.reasons)}</div>${panel("Loss Reason Analysis – Lost Deals (count)", "w1", 1)}</div>`
    + `<div class="grid"><div><div class="sec-t">COMPETITOR ANALYSIS</div>${table([["Competitor", r => r.key, "t"], ["Opps Faced", r => r.faced, "n"], ["Won", r => r.won, "n"], ["Lost", r => r.lost, "n"], ["Open", r => r.open, "n"], ["Win Rate %", r => r.winRate, "p"], ["Lost TCV", r => r.lostTcv, "L"], ["Won TCV", r => r.wonTcv, "L"]], w.comps)}</div>${panel("Competitor Analysis – Won vs Lost", "w2", 1)}</div>`
    + `<div class="grid"><div><div class="sec-t">WIN / LOSS TREND – trailing 12 months by closure month</div>${table([["Month", r => r.label, "c"], ["Won (#)", r => r.won, "n"], ["Lost (#)", r => r.lost, "n"], ["Win Rate %", r => r.winRate, "p"], ["Won TCV", r => r.wonTcv, "L"], ["Lost TCV", r => r.lostTcv, "L"]], w.trend)}</div>${panel("Win / Loss Trend – Trailing 12 Months", "w3", 1)}</div>`;
  return { html, draw() { bar("w1", w.reasons.map(x => x.key), [{ label: "Lost", data: w.reasons.map(x => x.count), backgroundColor: PAL[8] }], { h: 1 });
    bar("w2", w.comps.map(x => x.key), [{ label: "Won", data: w.comps.map(x => x.won), backgroundColor: PAL[9] }, { label: "Lost", data: w.comps.map(x => x.lost), backgroundColor: PAL[8] }]);
    bar("w3", w.trend.map(x => x.label), [{ label: "Won", data: w.trend.map(x => x.won), backgroundColor: PAL[9] }, { label: "Lost", data: w.trend.map(x => x.lost), backgroundColor: PAL[8] }, lineSet("Win rate %", w.trend.map(x => x.winRate * 100), PAL[3], true)], { labels: false }); } };
}
function pWdash() {
  const f = S.wd; if (!f.month) f.month = todayStr().slice(0, 7);
  const ms = D.num(f.month + "-01"), w = E.weeklyDash(rows, ctx, ms, { zh: f.zh, metric: f.metric }), mi = f.metric;
  const hd = w.weeks.map((x, i) => `Week ${i + 1}<br>${x.valid ? D.ym(x.s)[2] + "–" + D.ym(x.e)[2] + " " + MON[D.ym(x.e)[1] - 1] : "–"}`);
  const fm = v => mi === 0 ? (v ? n0(v) : "–") : (v ? n1(v) : "–");
  const chg = w.kpi.prior ? (w.kpi.n - w.kpi.prior) / w.kpi.prior : 0;
  const mon = new Date(ms * 864e5).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const cols = [["PAM", r => r.pam, "t"], ["Zonal Head", r => r.zh, "t"], ...hd.map((h, i) => [h, r => fm(r.vals[i]), "RC"]),
    ["Total (Month)", r => `<b>${fm(r.total)}</b>`, "RC"], ["New Opps (#)", r => r.nT, "n"], ["New TCV (₹ L)", r => r.tcvT * 1e5, "L"], ["New MRC (₹ L)", r => r.mrcT * 1e5, "L"]];
  const tot = { pam: "TOTAL (as filtered)", zh: "", vals: w.weeks.map((x, i) => [w.wkTot[i].n, w.wkTot[i].tcv, w.wkTot[i].mrc][mi]), nT: w.kpi.n, tcvT: w.kpi.tcv, mrcT: w.inc.reduce((s, p) => s + p.mrcT, 0) };
  tot.total = tot.vals.reduce((a, b) => a + b, 0);
  const zcols = [["Zonal Head", r => r.zh, "t"], ["# PAMs", r => r.pams, "c"], ...hd.map((h, i) => [h, r => fm(r.vals[i]), "RC"]), ["Total (Month)", r => `<b>${fm(r.total)}</b>`, "RC"], ["New Opps (#)", r => r.nT, "n"], ["New TCV (₹ L)", r => r.tcvT * 1e5, "L"], ["New MRC (₹ L)", r => r.mrcT * 1e5, "L"]];
  const ztot = { zh: "TOTAL", pams: w.zhSum.reduce((s, x) => s + x.pams, 0), vals: w.weeks.map((x, i) => w.zhSum.reduce((s, z) => s + z.vals[i], 0)), total: w.zhSum.reduce((s, z) => s + z.total, 0), nT: w.zhSum.reduce((s, z) => s + z.nT, 0), tcvT: w.zhSum.reduce((s, z) => s + z.tcvT, 0), mrcT: w.zhSum.reduce((s, z) => s + z.mrcT, 0) };
  const html = head() + `<div class="bar"><label>Month<input type="month" data-s="wd.month" value="${f.month}"></label>${sel("wd.zh", ["All", ...ctx.zhs], f.zh, "Zonal Head")}${sel("wd.metric", [[0, E.MET[0]], [1, E.MET[1]], [2, E.MET[2]]], f.metric, "Show")}`
    + `<span class="note">Week 1 = days 1–7 · Week 2 = 8–14 · Week 3 = 15–21 · Week 4 = 22–28 · Week 5 = 29–month end · new funnel = Funnel Generated Date, all statuses · showing ${mon}</span></div>`
    + cards([["New Opps – Selected Month", w.kpi.n], ["New Opps – Prior Month", w.kpi.prior], ["Change vs Prior Month", (chg >= 0 ? "+" : "") + (chg * 100).toFixed(0) + "%", "", chg < 0 ? "r" : "g"], ["New TCV – Selected Month (₹ L)", n1(w.kpi.tcv), "", "o"], ["New TCV – Prior Month (₹ L)", n1(w.kpi.ptcv)], ["PAMs Creating Funnel", w.kpi.active, "", "t"]], "c6")
    + `<div class="sec-t">NEW FUNNEL CREATED – PAM-WISE (greyed rows are outside the Zonal Head filter)</div>` + table(cols, w.per, { total: tot, dim: r => !r.include, h: 560 })
    + `<div class="sec-t">ZONAL HEAD SUMMARY (all PAMs, not affected by the Zonal Head filter)</div>` + table(zcols, w.zhSum, { total: ztot })
    + `<div class="grid">${panel("New Funnel by Week – Opps (#) and TCV (₹ L)", "x1", 1)}${panel("Top 10 PAMs – selected metric, selected month", "x2", 1)}${panel("New Funnel by Zonal Head – selected metric", "x3")}${panel("New TCV (₹ L) by Week", "x4")}</div>`;
  return { html, draw() { const wl = w.weeks.map((x, i) => "Week " + (i + 1));
    bar("x1", wl, [{ label: "New opps (#)", data: w.wkTot.map(x => x.n) }, lineSet("New TCV (₹ L)", w.wkTot.map(x => x.tcv), PAL[2], true)]);
    bar("x2", w.top10.map(x => x.pam), [{ label: E.MET[mi], data: w.top10.map(x => x.total), backgroundColor: PAL[1] }], { h: 1 });
    bar("x3", w.zhSum.map(x => x.zh), [{ label: E.MET[mi], data: w.zhSum.map(x => x.total), backgroundColor: PAL[3] }]); bar("x4", wl, [{ label: "TCV", data: w.wkTot.map(x => x.tcv), backgroundColor: PAL[9] }], { fmt: n1 }); } };
}

// ---- opportunities list + form
function pOpps() {
  const f = S.opp, q = f.q.toLowerCase();
  const data = rows.filter(r => (f.status === "All" || r.status === f.status) && (f.pam === "All" || r.pam === f.pam) && (f.stage === "All" || r.stage === f.stage)
    && (!q || [r.id, r.acct, r.name, r.pam, r.circle, r.vert].join(" ").toLowerCase().includes(q)));
  const html = head(`<button data-act="newopp">+ New Opportunity</button><button class="sec" data-act="csv">Export CSV</button>`)
    + `<div class="bar"><label>Search<input type="text" data-s="opp.q" value="${esc(f.q)}" placeholder="ID, account, PAM, circle…"></label>${sel("opp.status", ["All", "Open", "Won", "Lost"], f.status, "Status")}${sel("opp.pam", ["All", ...ctx.pams], f.pam, "PAM")}${sel("opp.stage", ["All", ...ctx.stages], f.stage, "Stage")}<span class="note">${data.length} of ${rows.length} opportunities · click a row to edit</span></div>`
    + table([["Opp ID", r => r.id, "c"], ["Account Name", r => r.acct, "t"], ["PAM", r => r.pam, "t"], ["Zonal Head", r => r.zh, "t"], ["Circle", r => r.circle, "t"], ["Vertical", r => r.vert, "t"], ["Stage", r => r.stage, "t"], ["Status", r => r.status, "chip"],
      ["MRC (₹ L)", r => r.mrc, "L"], ["TCV (₹ L)", r => r.tcv, "L"], ["Prob.", r => r.prob, "p"], ["Funnel Age (days)", r => r.age == null ? "" : r.age, "c"], ["RAG", r => r.rag, "chip"], ["Funnel Generated", r => r.fgen, "d"], ["Closure", r => r.cmonthStr, "d"], ["Order Closed Qtr / FY", r => r.qtr ? r.qtr + " · " + r.fy : "", "c"]], data, { click: r => r.id, h: 620 });
  return { html };
}
const OPP_FORM = [["id", "Opp ID", "text"], ["acct", "Account Name", "text", "w2"], ["name", "Opportunity Name", "text", "w2"], ["pam", "PAM", "sel:pams"], ["zh", "Zonal Head (auto)", "ro"], ["circle", "Circle", "sel:Circle"], ["vert", "Vertical", "sel:Vertical"],
  ["seg", "Customer Segment", "sel:Segment"], ["exist", "Existing Customer (Y/N)", "sel:YN"], ["newlogo", "New Logo (Y/N)", "sel:YN"], ["source", "Opportunity Source", "sel:Source"], ["comp", "Competitor", "sel:Competitor"], ["wtype", "Managed Wi-Fi Type", "sel:WType"],
  ["cx", "Solution Complexity", "sel:Complexity"], ["bid", "Bid Type", "sel:Bid"], ["oem", "OEM", "sel:OEM"], ["sites", "Number of Sites", "num"], ["ap", "AP Count", "num"], ["sw8", "8 Port Switch Count", "num"], ["sw24", "24 Port Switch Count", "num"],
  ["dur", "Contract Duration (Months)", "num"], ["mrc", "MRC (₹)", "num"], ["otc", "OTC (₹)", "num"], ["prob", "Probability %", "num"], ["stage", "Current Stage", "sel:Stage"], ["fgen", "Funnel Generated Date", "date"], ["pdate", "Expected Proposal Date", "date"], ["podate", "Expected PO Date", "date"],
  ["msi", "Managed Service Included", "sel:YN"], ["inet", "Internet Included", "sel:YN"], ["loss", "Loss Reason (if Lost)", "sel:LossReason"], ["desc", "Opportunity Description", "area", "w4"], ["rem", "Remarks", "area", "w4"]];
function field(f, v, tag) {
  const [k, lab, type, w] = f, id = `${tag}_${k}`, cls = w ? ` class="${w}"` : "";
  if (type === "ro") return `<label${cls}>${lab}<input id="${id}" readonly value="${esc(v)}"></label>`;
  if (type === "area") return `<label${cls}>${lab}<textarea id="${id}" rows="2">${esc(v)}</textarea></label>`;
  if (type.startsWith("sel:")) { const o = list(type.slice(4)); const opts = (v && !o.includes(v) ? [v, ...o] : o); return `<label${cls}>${lab}<select id="${id}"><option value=""></option>${opts.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`; }
  return `<label${cls}>${lab}<input id="${id}" type="${type === "num" ? "number" : type}" ${type === "num" ? 'step="any"' : ""} value="${esc(v)}"></label>`;
}
function openModal(h) { $("#modal").oninput = $("#modal").onchange = null; $("#modal").innerHTML = h; $("#modalbg").style.display = "flex"; }
function closeModal() { $("#modalbg").style.display = "none"; }
function nextOppId() { const yy = pad(new Date().getFullYear() % 100); const mx = Math.max(0, ...raw.opps.map(o => { const m = /(\d+)$/.exec(o.id || ""); return m ? +m[1] : 0; })); return `OPP-${yy}-${String(mx + 1).padStart(3, "0")}`; }
function oppForm(id) {
  const o = id ? Object.assign({}, raw.opps.find(x => x.id === id)) : { id: nextOppId(), exist: "N", newlogo: "Y", dur: 36, stage: ctx.stages[0], fgen: todayStr(), prob: (ctx.stageProb[ctx.stages[0]] || 0) };
  const d = E.derive(o, ctx); o.zh = d.zh; const v = Object.assign({}, o, { prob: o.prob === "" ? "" : +(o.prob * 100).toFixed(2) });
  if (id) v.prob = +(o.prob * 100).toFixed(2); else v.prob = +(o.prob * 100).toFixed(2);
  openModal(`<h3>${id ? "Edit " + esc(id) : "New Opportunity"}</h3><div class="fg">${OPP_FORM.map(f => field(f, f[0] === "zh" ? o.zh : (v[f[0]] == null ? "" : v[f[0]]), "o")).join("")}</div>
    <div class="prev" id="prev"></div><div class="actions">${id ? '<button class="red" data-act="delopp" data-id="' + esc(id) + '">Delete</button>' : ""}<span style="flex:1"></span><button class="sec" data-act="close">Cancel</button><button data-act="saveopp" data-new="${id ? 0 : 1}">Save to backend</button></div>`);
  if (id) $("#o_id").readOnly = true;
  const upd = () => { const r = collectOpp(); const dd = E.derive(r, ctx); $("#o_zh").value = dd.zh;
    $("#prev").innerHTML = `<span>Switch Count <b>${n0(dd.sw)}</b></span><span>ARC <b>₹ ${Lk(dd.arc)} L</b></span><span>TCV <b>₹ ${Lk(dd.tcv)} L</b></span><span>Weighted <b>₹ ${Lk(dd.wtd)} L</b></span><span>Status <b>${dd.status}</b></span><span>Order Closed <b>${dd.qtr ? dd.qtr + " · " + dd.fy : "–"}</b></span>`; };
  $("#modal").oninput = $("#modal").onchange = e => { if (e.target.id === "o_stage") { $("#o_prob").value = +((ctx.stageProb[e.target.value] || 0) * 100).toFixed(2); } upd(); };
  upd();
}
function collectOpp() {
  const r = {}; OPP_FORM.forEach(f => { const el = $("#o_" + f[0]); let v = el.value.trim(); if (f[2] === "num") v = v === "" ? "" : Number(v); r[f[0]] = v; });
  r.prob = r.prob === "" ? "" : r.prob / 100; delete r.zh; return r;
}
async function saveOpp(isNew) {
  const r = collectOpp(); const miss = ["id", "acct", "pam", "stage", "fgen", "dur"].filter(k => r[k] === "" || r[k] == null);
  if (miss.length) return toast("Please fill: " + miss.map(k => OPP_FORM.find(f => f[0] === k)[1]).join(", "), 1);
  if (isNew && raw.opps.some(o => o.id === r.id)) return toast("Opp ID already exists", 1);
  if (r.stage === "Lost" && !r.loss) return toast("Select a Loss Reason for a Lost opportunity", 1);
  const d = E.derive(r, ctx); Object.assign(r, { zh: d.zh, sw: d.sw, arc: d.arc, tcv: d.tcv, cmonth: d.cmonthStr, qtr: d.qtr, fy: d.fy, status: d.status });
  try { await backend.upsert("opp", r); const i = raw.opps.findIndex(o => o.id === r.id); if (i >= 0) raw.opps[i] = r; else raw.opps.push(r); recompute(); closeModal(); render(); toast("Saved " + r.id + " to " + backend.name); }
  catch (e) { toast("Save failed: " + e.message, 1); }
}
async function delOpp(id) { if (!confirm("Delete " + id + " from the backend?")) return; try { await backend.remove("opp", id); raw.opps = raw.opps.filter(o => o.id !== id); recompute(); closeModal(); render(); toast("Deleted " + id); } catch (e) { toast("Delete failed: " + e.message, 1); } }

// ---- weekly tracker
function pWeekly() {
  const mv = E.weeklyMovement(raw.weekly, ctx).sort((a, b) => b.week - a.week || String(b.eid).localeCompare(String(a.eid)));
  const acct = id => (raw.opps.find(o => o.id === id) || {}).acct || "";
  const html = head(`<button data-act="newwk">+ New Weekly Update</button>`)
    + `<div class="note">Movement: Green = moved forward · Amber = unchanged 2 weeks / moved back · Red = unchanged 3+ weeks or lost. Click a row to edit.</div>`
    + table([["Week", r => r.week, "c"], ["Opp ID", r => r.opp, "c"], ["Account Name", r => acct(r.opp), "t"], ["Previous Stage", r => r.prev, "t"], ["Current Stage", r => r.cur, "t"], ["Progress Made", r => r.prog, "t"], ["Cust. Interaction", r => r.inter, "c"], ["Next Action", r => r.next, "t"],
      ["Action Owner", r => r.owner, "t"], ["Target Date", r => r.target, "d"], ["Risk", r => r.risk, "c"], ["Risk Description", r => r.riskd, "t"], ["Closure Confidence", r => r.conf, "c"], ["Mgmt Support", r => r.mgmt, "c"], ["Weeks in Stage", r => r.wks, "c"], ["Movement", r => r.move, "chip"]], mv, { click: r => r.eid, h: 640 });
  return { html };
}
const WK_FORM = [["week", "Week Number", "num"], ["opp", "Opportunity", "oppsel", "w2"], ["prev", "Previous Stage", "sel:Stage"], ["cur", "Current Stage", "sel:Stage"], ["prog", "Progress Made", "area", "w2"], ["next", "Next Action", "area", "w2"], ["inter", "Customer Interaction Done", "sel:YN"],
  ["owner", "Action Owner", "sel:pams"], ["target", "Target Date", "date"], ["risk", "Risk", "sel:Level"], ["riskd", "Risk Description", "text", "w2"], ["conf", "Closure Confidence", "sel:Level"], ["mgmt", "Management Support Required", "sel:YN"]];
function wkForm(eid) {
  const o = eid ? Object.assign({}, raw.weekly.find(w => w.eid === eid)) : { eid: "W-" + Date.now().toString(36).toUpperCase(), week: E.isoWeek(D.num(todayStr())) };
  const html = WK_FORM.map(f => f[2] === "oppsel" ? `<label class="w2">Opportunity<select id="w_opp"><option value=""></option>${raw.opps.filter(x => x.id).map(x => `<option value="${esc(x.id)}" ${x.id === o.opp ? "selected" : ""}>${esc(x.id)} — ${esc(x.acct)}</option>`).join("")}</select></label>` : field(f, o[f[0]] == null ? "" : o[f[0]], "w")).join("");
  openModal(`<h3>${eid ? "Edit weekly update" : "New weekly update"}</h3><div class="fg">${html}</div><div class="actions">${eid ? `<button class="red" data-act="delwk" data-id="${esc(eid)}">Delete</button>` : ""}<span style="flex:1"></span><button class="sec" data-act="close">Cancel</button><button data-act="savewk" data-eid="${esc(o.eid)}">Save to backend</button></div>`);
  $("#w_opp").onchange = e => { const op = raw.opps.find(x => x.id === e.target.value); if (!op || eid) return; const last = raw.weekly.filter(w => w.opp === op.id).sort((a, b) => b.week - a.week)[0];
    $("#w_prev").value = last ? last.cur : op.stage; $("#w_cur").value = op.stage; $("#w_owner").value = op.pam; };
}
async function saveWk(eid) {
  const r = { eid }; WK_FORM.forEach(f => { const el = $("#w_" + f[0]); let v = el.value.trim(); if (f[2] === "num") v = v === "" ? "" : Number(v); r[f[0]] = v; });
  if (!r.opp || !r.cur || r.week === "") return toast("Week, Opportunity and Current Stage are required", 1);
  try { await backend.upsert("weekly", r); const i = raw.weekly.findIndex(w => w.eid === eid); if (i >= 0) raw.weekly[i] = r; else raw.weekly.push(r);
    const op = raw.opps.find(o => o.id === r.opp);
    if (op && op.stage !== r.cur && confirm(`Also update ${op.id} Current Stage from "${op.stage}" to "${r.cur}" in the Opportunities sheet?`)) {
      const n = Object.assign({}, op, { stage: r.cur, prob: ctx.stageProb[r.cur] != null ? ctx.stageProb[r.cur] : op.prob }); const d = E.derive(n, ctx); Object.assign(n, { status: d.status, zh: d.zh, arc: d.arc, tcv: d.tcv, sw: d.sw, cmonth: d.cmonthStr, qtr: d.qtr, fy: d.fy });
      await backend.upsert("opp", n); Object.assign(op, n); recompute(); }
    closeModal(); render(); toast("Weekly update saved to " + backend.name); } catch (e) { toast("Save failed: " + e.message, 1); }
}

// ---- settings
function pSettings() {
  const L = Object.entries(ctx.lists).map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td style="white-space:normal">${esc(v.join(" · "))}</td></tr>`).join("");
  const html = head(`<button class="sec" data-act="backup">Download backup (JSON)</button><button class="sec" data-act="reload">Reload data</button>`) + cards([["Backend", backend.name, backend.isReady() ? "connected" : "not connected", "t"], ["Opportunities", raw.opps.length], ["Weekly updates", raw.weekly.length], ["PAMs mapped", ctx.pams.length]], "c4")
    + `<div class="sec-t">PAM → ZONAL HEAD → CATEGORY (edit in the backend workbook, sheet "PAM Mapping")</div>` + table([["PAM", r => r.pam, "t"], ["Zonal Head", r => r.zh, "t"], ["Category", r => r.cat, "t"]], raw.pam, { h: 380 })
    + `<div class="sec-t">DROP-DOWN LISTS (edit in the backend workbook, sheet "Lists")</div><div class="tw"><table><tbody>${L}</tbody></table></div>`
    + `<div class="sec-t">DEFINITIONS</div><div class="note">ARC = MRC × 12 + OTC · TCV = MRC × Contract Months + OTC · Weighted = TCV × Probability · Funnel Age = today − Funnel Generated Date · RAG: Green ≤ ${ctx.green} days, Amber ≤ ${ctx.amber}, Red above (open deals; Won/Lost = Closed) · Win Rate = Won ÷ (Won + Lost) · Order Closed Quarter / FY come from Expected PO Date (FY starts month ${ctx.fyStart}) · Total Funnel = open opportunities only.</div>`;
  return { html };
}
function backup() {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ opps: raw.opps, weekly: raw.weekly, pam: raw.pam, lists: raw.lists, settings: raw.settings }, null, 1)], { type: "application/json" }));
  a.download = "wifi-pipeline-backup-" + todayStr() + ".json"; a.click(); toast("Backup downloaded");
}
function exportCsv() {
  const f = T.opp.fields, q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const csv = [f.map(x => q(x[1])).join(",")].concat(rows.map(r => f.map(x => q(r[x[0]])).join(","))).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "opportunities.csv"; a.click();
}

// ------------------------------------------------------------------ shell
const FN = { leadership: pLead, opps: pOpps, weekly: pWeekly, wdash: pWdash, circle: pCircle, pam: pPam, vertical: pVertical, stage: pStage, aging: pAging, top: pTop, forecast: pForecast, winloss: pWinLoss, settings: pSettings };
function nav() {
  $("#nav").innerHTML = `<h1>${esc(CFG.title || "Managed Wi-Fi Pipeline")}</h1><div class="sub">Presales · Funnel · Forecast</div>` + PAGES.map(p => p[0] === "grp" ? `<div class="grp">${p[1]}</div>` : `<a data-p="${p[0]}" class="${p[0] === page ? "on" : ""}">${p[1]}</a>`).join("")
    + `<div class="foot">${esc(backend.name)}<br><button class="sec sm" data-act="reload">Refresh</button> <button class="sec sm" data-act="signout">${CFG.backend === "demo" ? "Reset demo" : "Sign out"}</button></div>`;
}
function render() {
  Object.values(charts).forEach(c => c.destroy()); charts = {}; nav();
  let r; try { r = FN[page](); } catch (e) { console.error(e); $("#view").innerHTML = `<div class="top"><h2>${TITLES[page]}</h2></div><div class="panel">Something went wrong rendering this page: ${esc(e.message)}</div>`; return; }
  const sc = window.scrollY; $("#view").innerHTML = r.html; if (r.draw) r.draw(); window.scrollTo(0, sc);
}
function go(p) { page = p; location.hash = p; window.scrollTo(0, 0); render(); }

document.addEventListener("click", async e => {
  const a = e.target.closest("[data-p]"); if (a) return go(a.dataset.p);
  const b = e.target.closest("[data-act]"); if (b) { const act = b.dataset.act;
    if (act === "newopp") oppForm(); else if (act === "close") closeModal(); else if (act === "saveopp") saveOpp(b.dataset.new === "1"); else if (act === "delopp") delOpp(b.dataset.id);
    else if (act === "newwk") wkForm(); else if (act === "savewk") saveWk(b.dataset.eid); else if (act === "delwk") { if (confirm("Delete this weekly update?")) { await backend.remove("weekly", b.dataset.id); raw.weekly = raw.weekly.filter(w => w.eid !== b.dataset.id); closeModal(); render(); } }
    else if (act === "csv") exportCsv(); else if (act === "backup") backup(); else if (act === "reload") { try { await reload(); render(); toast("Reloaded from " + backend.name); } catch (er) { toast(er.message, 1); } }
    else if (act === "signout") backend.signOut(); else if (act === "signin") backend.signIn(); return; }
  const tr = e.target.closest("tr.click"); if (tr && !e.target.closest("input,select,button")) { if (page === "opps") oppForm(tr.dataset.k); else if (page === "weekly") wkForm(tr.dataset.k); }
  if (e.target.id === "modalbg") closeModal();
});
document.addEventListener("change", async e => {
  const s = e.target.dataset && e.target.dataset.s;
  if (s) { const [g, k] = s.split("."); S[g][k] = (g === "wd" && k === "metric") ? Number(e.target.value) : e.target.value; if (e.target.type === "text") return; return render(); }
  if (e.target.dataset && e.target.dataset.tgt) { try { await backend.upsert("settings", { key: "Target|" + e.target.dataset.tgt, value: Number(e.target.value) || 0 }); const k = "Target|" + e.target.dataset.tgt; const i = raw.settings.findIndex(x => x.key === k); const rec = { key: k, value: Number(e.target.value) || 0 }; if (i >= 0) raw.settings[i] = rec; else raw.settings.push(rec); render(); toast("Target saved"); } catch (er) { toast(er.message, 1); } }
});
document.addEventListener("keyup", e => { if (e.target.dataset && e.target.dataset.s === "opp.q" && e.target.type === "text") { S.opp.q = e.target.value; const pos = e.target.selectionStart; render(); const el = $('[data-s="opp.q"]'); el.focus(); el.setSelectionRange(pos, pos); } });

async function start() {
  backend = Backends.create(CFG);
  try { await backend.init(); } catch (e) { $("#view").innerHTML = `<div id="signin"><h2>Connection problem</h2><p>${esc(e.message)}</p></div>`; return; }
  if (!backend.isReady()) { $("#nav").innerHTML = ""; $("#view").innerHTML = `<div id="signin"><h2>${esc(CFG.title || "Managed Wi-Fi Pipeline")}</h2><p>Sign in to open the pipeline stored in <b>${esc(backend.name)}</b>.</p><button data-act="signin">Sign in</button></div>`; return; }
  $("#view").innerHTML = '<div class="panel">Loading data from ' + esc(backend.name) + "…</div>";
  try { await reload(); } catch (e) { $("#view").innerHTML = `<div id="signin"><h2>Could not load data</h2><p>${esc(e.message)}</p><button data-act="reload">Try again</button> ${CFG.backend === "google" ? '<button class="sec" data-act="signout">Change token</button>' : ""}</div>`; return; }
  const h = location.hash.slice(1); if (FN[h]) page = h; render();
}
window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (FN[h] && h !== page && raw) { page = h; render(); } });
start();
window.__app = { get rows() { return rows; }, get ctx() { return ctx; }, go };
})();
