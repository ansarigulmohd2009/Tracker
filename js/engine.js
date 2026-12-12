/* Analytics engine – JavaScript port of every dashboard formula in the Excel workbook.
   Pure functions (no DOM) so it can be unit-tested in Node and reused in the browser. */
(function (root) {
  "use strict";
  const DAY = 864e5;
  const D = {
    num(s) { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); },
    str(n) { return n == null ? "" : new Date(n * DAY).toISOString().slice(0, 10); },
    ym(n) { const d = new Date(n * DAY); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; },
    first(n) { const [y, m] = D.ym(n); return Math.round(Date.UTC(y, m - 1, 1) / DAY); },
    addMonths(n, k) { const [y, m] = D.ym(D.first(n)); return Math.round(Date.UTC(y, m - 1 + k, 1) / DAY); },
    eom(n) { const [y, m] = D.ym(n); return Math.round(Date.UTC(y, m, 0) / DAY); },
    mk(y, m) { return Math.round(Date.UTC(y, m - 1, 1) / DAY); },
    label(n) { const [y, m] = D.ym(n); return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m - 1] + "-" + String(y).slice(2); },
  };
  const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
  const pad = n => String(n).padStart(2, "0");
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const MET = ["New Opportunities (#)", "New Funnel TCV (₹ L)", "New Funnel MRC (₹ L)"];
  const LAKH = 1e5, CRORE = 1e7;

  function fyLabel(n, fyStart) {
    const [y, m] = D.ym(n); const yy = y - (m < fyStart ? 1 : 0);
    return "FY" + pad(yy % 100) + "-" + pad((yy + 1) % 100);
  }
  function qLabel(n, fyStart) {
    const m = D.ym(n)[1];
    return "Q" + (Math.floor(((m - fyStart + 12) % 12) / 3) + 1) + " " + fyLabel(n, fyStart);
  }

  // ------------------------------------------------------------------ context
  function buildCtx(data, todayStr) {
    const L = {};
    (data.lists || []).forEach(r => { if (!r.list || r.value === "" || r.value == null) return; (L[r.list] = L[r.list] || []).push({ v: String(r.value), prob: r.prob }); });
    const lists = {}; for (const k in L) lists[k] = L[k].map(x => x.v);
    const stageProb = {}; (L.Stage || []).forEach(x => { stageProb[x.v] = (x.prob === "" || x.prob == null) ? 0 : num(x.prob); });
    const st = {}; (data.settings || []).forEach(r => { st[r.key] = r.value; });
    const pamMap = {}; const pams = [];
    (data.pam || []).forEach(r => { if (r.pam) { pamMap[r.pam] = { zh: r.zh || "", cat: r.cat || "" }; pams.push(r.pam); } });
    const zhs = []; pams.forEach(p => { const z = pamMap[p].zh; if (z && !zhs.includes(z)) zhs.push(z); });
    const get = (k, d) => (st[k] === undefined || st[k] === "" || st[k] === null) ? d : num(st[k]);
    const today = D.num(todayStr);
    const fyStart = get("FYStartMonth", 4);
    const ctx = { today, fyStart, green: get("RAGGreen", 14), amber: get("RAGAmber", 30), lists, stageProb,
      stages: lists.Stage || [], pamMap, pams, zhs: lists.ZonalHead && lists.ZonalHead.length ? lists.ZonalHead : zhs, settings: st };
    ctx.curFY = fyLabel(today, fyStart);
    const off = (((D.ym(today)[1] - fyStart) % 3) + 3) % 3;
    ctx.curQStart = D.addMonths(today, -off); ctx.nextQStart = D.addMonths(ctx.curQStart, 3); ctx.nextQEnd = D.addMonths(ctx.curQStart, 6);
    ctx.curQLabel = qLabel(ctx.curQStart, fyStart); ctx.nextQLabel = qLabel(ctx.nextQStart, fyStart);
    ctx.curFYStartYear = D.ym(today)[0] - (D.ym(today)[1] < fyStart ? 1 : 0);
    return ctx;
  }

  // ------------------------------------------------------------------ derived fields
  function derive(o, ctx) {
    const r = Object.assign({}, o);
    ["sites", "ap", "sw8", "sw24", "dur", "mrc", "otc", "prob"].forEach(k => { r[k] = num(o[k]); });
    r.sw = r.sw8 + r.sw24; r.arc = r.mrc * 12 + r.otc; r.tcv = r.mrc * r.dur + r.otc; r.wtd = r.tcv * r.prob;
    r.status = r.stage === "Won" ? "Won" : r.stage === "Lost" ? "Lost" : "Open";
    r.fg = D.num(o.fgen); r.po = D.num(o.podate);
    r.age = r.fg == null ? null : ctx.today - r.fg;
    r.rag = r.status !== "Open" ? "Closed" : (r.age == null ? "" : r.age <= ctx.green ? "Green" : r.age <= ctx.amber ? "Amber" : "Red");
    r.cm = r.po == null ? null : D.first(r.po);
    r.qtr = r.cm == null ? "" : "Q" + (Math.floor(((D.ym(r.cm)[1] - ctx.fyStart + 12) % 12) / 3) + 1);
    r.fy = r.cm == null ? "" : fyLabel(r.cm, ctx.fyStart);
    r.zh = !o.pam ? "" : (ctx.pamMap[o.pam] ? (ctx.pamMap[o.pam].zh || "Not mapped") : "Not mapped");
    r.cycle = r.fg == null ? null : (r.status !== "Open" ? (r.po == null ? null : r.po - r.fg) : ctx.today - r.fg);
    r.cmonthStr = D.str(r.cm);
    return r;
  }
  const deriveAll = (opps, ctx) => opps.filter(o => o.id).map(o => derive(o, ctx));

  // ------------------------------------------------------------------ aggregation
  function agg(rows) {
    const o = { open: 0, won: 0, lost: 0, mrc: 0, arc: 0, otc: 0, tcv: 0, wtd: 0, wonTcv: 0, lostTcv: 0, cycSum: 0, cycN: 0 };
    for (const r of rows) {
      if (r.status === "Open") { o.open++; o.mrc += r.mrc; o.arc += r.arc; o.otc += r.otc; o.tcv += r.tcv; o.wtd += r.wtd; }
      else if (r.status === "Won") { o.won++; o.wonTcv += r.tcv; if (r.cycle != null) { o.cycSum += r.cycle; o.cycN++; } }
      else { o.lost++; o.lostTcv += r.tcv; }
    }
    o.total = o.open + o.won + o.lost;
    o.winRate = (o.won + o.lost) ? o.won / (o.won + o.lost) : 0;
    o.avgDeal = o.open ? o.tcv / o.open : 0; o.avgMrc = o.open ? o.mrc / o.open : 0; o.avgCycle = o.cycN ? o.cycSum / o.cycN : 0;
    return o;
  }
  function rankDesc(vals) { const idx = vals.map((v, i) => i).sort((a, b) => vals[b] - vals[a] || a - b); const rk = []; idx.forEach((i, p) => { rk[i] = p + 1; }); return rk; }
  function topN(table, key, n, desc = true) {
    const idx = table.map((t, i) => i).sort((a, b) => (desc ? table[b][key] - table[a][key] : table[a][key] - table[b][key]) || a - b);
    return idx.slice(0, n).map(i => table[i]);
  }
  const group = (rows, keyFn, keys) => keys.map(k => Object.assign({ key: k }, agg(rows.filter(r => keyFn(r) === k))));

  function circleTable(rows, ctx) {
    const t = group(rows, r => r.circle, ctx.lists.Circle || []);
    t.forEach(x => { x.fyForecast = sum(rows.filter(r => r.circle === x.key && r.status === "Open" && r.fy === ctx.curFY), r => r.wtd); });
    rankDesc(t.map(x => x.wtd)).forEach((rk, i) => { t[i].rank = rk; });
    return { rows: t, total: Object.assign(agg(rows), { fyForecast: sum(t, x => x.fyForecast) }), top5: topN(t, "wtd", 5) };
  }
  function pamTable(rows, ctx) {
    const t = group(rows, r => r.pam, ctx.pams);
    t.forEach(x => { x.zh = (ctx.pamMap[x.key] || {}).zh || "Not mapped"; });
    return { rows: t, total: agg(rows), topTcv: topN(t, "tcv", 10), topWtd: topN(t, "wtd", 10), topPerf: topN(t, "wonTcv", 5),
      lowConv: topN(t.filter(x => x.won + x.lost > 0), "winRate", 5, false) };
  }
  function verticalTable(rows, ctx) {
    const t = group(rows, r => r.vert, ctx.lists.Vertical || []); const tot = agg(rows);
    t.forEach(x => { x.share = tot.tcv ? x.tcv / tot.tcv : 0; }); return { rows: t, total: tot };
  }
  function stageTable(rows, ctx) {
    const st = ctx.stages; const wi = st.indexOf("Won"), li = st.indexOf("Lost");
    const cnt = st.map(s => rows.filter(r => r.stage === s));
    const t = st.map((s, i) => ({ key: s, count: cnt[i].length, mrc: sum(cnt[i], r => r.mrc), tcv: sum(cnt[i], r => r.tcv), wtd: sum(cnt[i], r => r.wtd), prob: ctx.stageProb[s] || 0 }));
    const total = sum(t, x => x.count);
    t.forEach((x, i) => {
      x.reached = (i <= wi && wi >= 0) ? sum(t.slice(i, wi + 1), y => y.count) : null;
    });
    t.forEach((x, i) => {
      if (i < wi) { x.conv = x.reached ? t[i + 1].reached / x.reached : 0; x.drop = x.reached ? 1 - x.conv : 0; }
      else if (i === wi) { x.conv = t[0].reached ? x.count / t[0].reached : 0; x.drop = null; }
      else if (i === li) { x.conv = total ? x.count / total : 0; x.drop = null; }
    });
    return { rows: t, total };
  }
  const BUCKETS = [["0–14 Days", 0, 14], ["15–30 Days", 15, 30], ["31–60 Days", 31, 60], ["61–90 Days", 61, 90], ["90+ Days", 91, 1e9]];
  function agingTable(rows, ctx, buckets = BUCKETS) {
    const open = rows.filter(r => r.status === "Open" && r.age != null);
    const inB = (r, b) => r.age >= b[1] && r.age <= b[2];
    const t = buckets.map(b => { const x = open.filter(r => inB(r, b)); return { key: b[0], lo: b[1], hi: b[2], count: x.length, mrc: sum(x, r => r.mrc), wtd: sum(x, r => r.wtd), tcv: sum(x, r => r.tcv) }; });
    const totTcv = sum(t, x => x.tcv); t.forEach(x => { x.share = totTcv ? x.tcv / totTcv : 0; });
    const stageHeat = ctx.stages.filter(s => s !== "Won" && s !== "Lost").map(s => ({ key: s, cells: buckets.map(b => open.filter(r => r.stage === s && inB(r, b)).length) }));
    const circleHeat = (ctx.lists.Circle || []).map(c => ({ key: c, cells: buckets.map(b => sum(open.filter(r => r.circle === c && inB(r, b)), r => r.wtd)) }));
    return { rows: t, total: { count: sum(t, x => x.count), mrc: sum(t, x => x.mrc), wtd: sum(t, x => x.wtd), tcv: totTcv }, stageHeat, circleHeat, buckets };
  }
  function topDeals(rows, n = 20) {
    const open = rows.map((r, i) => ({ r, i })).filter(x => x.r.status === "Open");
    open.sort((a, b) => (b.r.tcv - a.r.tcv) || (b.i - a.i));
    return open.slice(0, n).map(x => x.r);
  }
  function fyStartDay(fyLabelStr, ctx) { return D.mk(2000 + Number(fyLabelStr.slice(2, 4)), ctx.fyStart); }
  function forecast(rows, ctx, fyLbl, targets = {}) {
    const start = fyStartDay(fyLbl, ctx); const months = [];
    for (let k = 0; k < 12; k++) {
      const m = D.addMonths(start, k); const o = rows.filter(r => r.status === "Open" && r.cm === m); const w = rows.filter(r => r.status === "Won" && r.cm === m);
      const ym = D.str(m).slice(0, 7);
      months.push({ m, label: D.label(m), q: "Q" + (Math.floor(k / 3) + 1), key: ym, count: o.length, mrc: sum(o, r => r.mrc), arc: sum(o, r => r.arc), otc: sum(o, r => r.otc), tcv: sum(o, r => r.tcv),
        wtd: sum(o, r => r.wtd), wonN: w.length, wonTcv: sum(w, r => r.tcv), target: num(targets[ym]) * LAKH });
    }
    const mk = (label, arr) => ({ label, count: sum(arr, x => x.count), mrc: sum(arr, x => x.mrc), arc: sum(arr, x => x.arc), otc: sum(arr, x => x.otc), tcv: sum(arr, x => x.tcv), wtd: sum(arr, x => x.wtd), wonN: sum(arr, x => x.wonN), wonTcv: sum(arr, x => x.wonTcv), target: sum(arr, x => x.target) });
    const quarters = [0, 1, 2, 3].map(q => mk("Q" + (q + 1), months.slice(q * 3, q * 3 + 3)));
    const sy = D.ym(start)[0];
    const fys = [-1, 0, 1].map(k => { const lab = "FY" + pad((sy + k) % 100) + "-" + pad((sy + k + 1) % 100); const o = rows.filter(r => r.status === "Open" && r.fy === lab), w = rows.filter(r => r.status === "Won" && r.fy === lab);
      return { label: lab, count: o.length, mrc: sum(o, r => r.mrc), arc: sum(o, r => r.arc), otc: sum(o, r => r.otc), tcv: sum(o, r => r.tcv), wtd: sum(o, r => r.wtd), wonN: w.length, wonTcv: sum(w, r => r.tcv), target: k === 0 ? sum(months, x => x.target) : 0 }; });
    return { months, quarters, fys, total: mk("FY TOTAL", months) };
  }
  function winLoss(rows, ctx) {
    const won = rows.filter(r => r.status === "Won"), lost = rows.filter(r => r.status === "Lost");
    const reasons = (ctx.lists.LossReason || []).map(k => { const x = lost.filter(r => r.loss === k); return { key: k, count: x.length, tcv: sum(x, r => r.tcv) }; });
    const rt = sum(reasons, x => x.count); reasons.forEach(x => { x.share = rt ? x.count / rt : 0; });
    const comps = (ctx.lists.Competitor || []).map(k => { const x = rows.filter(r => r.comp === k); const a = agg(x); return { key: k, faced: x.length, won: a.won, lost: a.lost, open: a.open, winRate: a.winRate, lostTcv: a.lostTcv, wonTcv: a.wonTcv }; });
    const base = D.first(ctx.today);
    const trend = []; for (let k = 0; k < 12; k++) { const m = D.addMonths(base, k - 11); const w = won.filter(r => r.cm === m), l = lost.filter(r => r.cm === m);
      trend.push({ label: D.label(m), won: w.length, lost: l.length, winRate: (w.length + l.length) ? w.length / (w.length + l.length) : 0, wonTcv: sum(w, r => r.tcv), lostTcv: sum(l, r => r.tcv) }); }
    return { won: won.length, lost: lost.length, winRate: (won.length + lost.length) ? won.length / (won.length + lost.length) : 0, lossPct: (won.length + lost.length) ? lost.length / (won.length + lost.length) : 0,
      wonTcv: sum(won, r => r.tcv), lostTcv: sum(lost, r => r.tcv), reasons, comps, trend };
  }
  function leadership(rows, ctx, f = {}) {
    const x = rows.filter(r => (!f.circle || f.circle === "All" || r.circle === f.circle) && (!f.pam || f.pam === "All" || r.pam === f.pam) && (!f.vert || f.vert === "All" || r.vert === f.vert));
    const open = x.filter(r => r.status === "Open"), a = agg(x);
    const inQ = (r, s, e) => r.cm != null && r.cm >= s && r.cm < e;
    const k = { rows: x, funnel: a.tcv, mrc: a.mrc, arc: a.arc, otc: a.otc, totalTcv: a.tcv + a.wonTcv, wtd: a.wtd,
      curQ: sum(open.filter(r => inQ(r, ctx.curQStart, ctx.nextQStart)), r => r.wtd), nextQ: sum(open.filter(r => inQ(r, ctx.nextQStart, ctx.nextQEnd)), r => r.wtd),
      open: a.open, won: a.won, lost: a.lost, wonTcv: a.wonTcv, red: open.filter(r => r.rag === "Red").length, amber: open.filter(r => r.rag === "Amber").length,
      green: open.filter(r => r.rag === "Green").length, winRate: a.winRate, avgDeal: a.avgDeal };
    k.circle = group(x, r => r.circle, ctx.lists.Circle || []); k.pam = group(x, r => r.pam, ctx.pams);
    k.stage = stageTable(x, ctx); k.aging = agingTable(x, ctx);
    const base = D.first(ctx.today);
    k.trend = []; for (let i = 0; i < 12; i++) { const m = D.addMonths(base, i); const o = open.filter(r => r.cm === m); k.trend.push({ label: D.label(m), wtd: sum(o, r => r.wtd), tcv: sum(o, r => r.tcv) }); }
    return k;
  }
  function weeklyDash(rows, ctx, monthStart, f = {}) {
    const mi = f.metric || 0, zhSel = f.zh || "All";
    const weeks = [0, 1, 2, 3, 4].map(w => { const s = monthStart + 7 * w, e = Math.min(s + 6, D.eom(monthStart)); return { s, e, valid: s <= e }; });
    const pm = [D.addMonths(monthStart, -1), monthStart - 1];
    const inW = (r, s, e) => r.fg != null && r.fg >= s && r.fg <= e;
    const per = ctx.pams.map(p => {
      const zh = (ctx.pamMap[p] || {}).zh || "Not mapped"; const mine = rows.filter(r => r.pam === p);
      const wk = weeks.map(w => { const x = mine.filter(r => inW(r, w.s, w.e)); return { n: x.length, tcv: sum(x, r => r.tcv) / LAKH, mrc: sum(x, r => r.mrc) / LAKH }; });
      const pr = mine.filter(r => inW(r, pm[0], pm[1]));
      const o = { pam: p, zh, include: zhSel === "All" || zh === zhSel, wk, nT: sum(wk, w => w.n), tcvT: sum(wk, w => w.tcv), mrcT: sum(wk, w => w.mrc), pn: pr.length, ptcv: sum(pr, r => r.tcv) / LAKH };
      o.vals = wk.map(w => [w.n, w.tcv, w.mrc][mi]); o.total = [o.nT, o.tcvT, o.mrcT][mi]; return o;
    });
    const inc = per.filter(p => p.include);
    const wkTot = weeks.map((w, i) => ({ n: sum(inc, p => p.wk[i].n), tcv: sum(inc, p => p.wk[i].tcv), mrc: sum(inc, p => p.wk[i].mrc) }));
    const zhNames = ctx.zhs.concat(["Not mapped"]);
    const zhSum = zhNames.map(z => { const x = per.filter(p => p.zh === z); return { zh: z, pams: x.length, vals: weeks.map((w, i) => sum(x, p => [p.wk[i].n, p.wk[i].tcv, p.wk[i].mrc][mi])), total: sum(x, p => p.total), nT: sum(x, p => p.nT), tcvT: sum(x, p => p.tcvT), mrcT: sum(x, p => p.mrcT) }; });
    const kpi = { n: sum(inc, p => p.nT), prior: sum(inc, p => p.pn), tcv: sum(inc, p => p.tcvT), ptcv: sum(inc, p => p.ptcv), active: inc.filter(p => p.nT > 0).length };
    return { weeks, per, inc, wkTot, zhSum, kpi, top10: topN(inc.map(p => ({ pam: p.pam, total: p.total })), "total", 10) };
  }
  function weeklyMovement(weekly, ctx) {
    const idx = s => ctx.stages.indexOf(s);
    return weekly.filter(w => w.opp).map(w => {
      const first = Math.min(...weekly.filter(x => x.opp === w.opp && x.cur === w.cur).map(x => num(x.week)));
      const wks = num(w.week) - first; let mv = "Steady";
      if (w.cur === "Lost") mv = "Lost"; else if (idx(w.cur) > idx(w.prev)) mv = "Moved Forward"; else if (idx(w.cur) < idx(w.prev)) mv = "Moved Back";
      else if (wks >= 3) mv = "Unchanged 3+ Wks"; else if (wks === 2) mv = "Unchanged 2 Wks";
      return Object.assign({}, w, { wks, move: mv });
    });
  }
  function isoWeek(dayNum) { const d = new Date(dayNum * DAY); const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / DAY + 1) / 7); }

  const E = { D, MET, LAKH, CRORE, buildCtx, derive, deriveAll, agg, group, rankDesc, topN, circleTable, pamTable, verticalTable, stageTable, agingTable, BUCKETS,
    topDeals, forecast, winLoss, leadership, weeklyDash, weeklyMovement, fyLabel, qLabel, isoWeek, fyStartDay };
  if (typeof module !== "undefined" && module.exports) module.exports = E; else root.Engine = E;
})(typeof window !== "undefined" ? window : globalThis);
