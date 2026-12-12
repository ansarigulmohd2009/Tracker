const E=require('../js/engine.js'); const data=require('/tmp/demo.json'); const X=require('/tmp/expected.json');
const ctx=E.buildCtx(data,data.buildDate); const rows=E.deriveAll(data.opps,ctx);
let bad=0, chk=0; const L=1e5, C=1e7;
function eq(name,a,b,tol=0.06){ chk++; const ok=(typeof b==='number'||typeof a==='number')? Math.abs((+a||0)-(+b||0))<=tol : String(a??'')===String(b??''); if(!ok){bad++; if(bad<40) console.log('MISMATCH',name,'engine=',a,'xlsx=',b);} }
// circle
const ct=E.circleTable(rows,ctx);
ct.rows.forEach((x,i)=>{const e=X.circle[i]; eq('circle name',x.key,e[0]); eq('c open',x.open,e[1]); eq('c won',x.won,e[2]); eq('c lost',x.lost,e[3]); eq('c mrc',x.mrc/L,e[4]); eq('c arc',x.arc/L,e[5]); eq('c otc',x.otc/L,e[6]); eq('c tcv',x.tcv/L,e[7]); eq('c wtd',x.wtd/L,e[8]); eq('c wr',x.winRate,e[9],1e-6); eq('c avg',x.avgDeal/L,e[10]); eq('c avgmrc',x.avgMrc/L,e[11]); eq('c fy',x.fyForecast/L,e[12]); eq('c rank',x.rank,e[13]);});
const T=X.circle[12]; eq('c tot tcv',ct.total.tcv/L,T[7]); eq('c tot wtd',ct.total.wtd/L,T[8]);
// pam
const pt=E.pamTable(rows,ctx);
pt.rows.forEach((x,i)=>{const e=X.pam[i]; eq('pam name',x.key,e[0]); eq('p total',x.total,e[1]); eq('p open',x.open,e[2]); eq('p mrc',x.mrc/L,e[3]); eq('p tcv',x.tcv/L,e[5]); eq('p wtd',x.wtd/L,e[6]); eq('p won',x.won,e[7]); eq('p lost',x.lost,e[8]); eq('p wr',x.winRate,e[9],1e-6); eq('p cyc',x.avgCycle,e[10],0.51); eq('p wonTcv',x.wonTcv/L,e[11]);});
// vertical
const vt=E.verticalTable(rows,ctx); vt.rows.forEach((x,i)=>{const e=X.vert[i]; eq('v name',x.key,e[0]); eq('v open',x.open,e[1]); eq('v tcv',x.tcv/L,e[4]); eq('v wtd',x.wtd/L,e[5]); eq('v wr',x.winRate,e[6],1e-6); eq('v avg',x.avgDeal/L,e[7]); eq('v share',x.share,e[9],1e-6);});
// stage
const st=E.stageTable(rows,ctx); st.rows.forEach((x,i)=>{const e=X.stage[i]; eq('s name',x.key,e[0]); eq('s cnt',x.count,e[1]); eq('s mrc',x.mrc/L,e[2]); eq('s tcv',x.tcv/L,e[3]); eq('s wtd',x.wtd/L,e[4]); if(x.reached!=null) eq('s reached',x.reached,e[5]); eq('s conv',x.conv,e[6],1e-6); if(x.drop!=null) eq('s drop',x.drop,e[7],1e-6);});
// aging
const ag=E.agingTable(rows,ctx); ag.rows.forEach((x,i)=>{const e=X.aging[i]; eq('a cnt',x.count,e[3]); eq('a mrc',x.mrc/L,e[4]); eq('a wtd',x.wtd/L,e[5]); eq('a tcv',x.tcv/L,e[6]); eq('a share',x.share,e[7],1e-6);});
ag.stageHeat.forEach((x,i)=>x.cells.forEach((c,j)=>eq('heat s',c,X.stageheat[i][1+j])));
ag.circleHeat.forEach((x,i)=>x.cells.forEach((c,j)=>eq('heat c',c/L,X.circheat[i][1+j])));
// top deals
const td=E.topDeals(rows,20); td.forEach((r,i)=>{const e=X.top[i]; eq('top id',r.id,e[1]); eq('top tcv',r.tcv/L,e[7]); eq('top wtd',r.wtd/L,e[9]);});
// forecast
const tg={}; data.settings.forEach(s=>{if(s.key.startsWith('Target|')) tg[s.key.slice(7)]=s.value;});
const fc=E.forecast(rows,ctx,X.fc_sel,tg);
fc.months.forEach((m,i)=>{const e=X.fc_month[i]; eq('f cnt',m.count,e[2]); eq('f mrc',m.mrc/L,e[3]); eq('f arc',m.arc/L,e[4]); eq('f otc',m.otc/L,e[5]); eq('f tcv',m.tcv/L,e[6]); eq('f wtd',m.wtd/L,e[7]); eq('f won',m.wonN,e[8]); eq('f wonTcv',m.wonTcv/L,e[9]); eq('f tgt',m.target/L,e[10]);});
fc.quarters.forEach((m,i)=>{const e=X.fc_q[i]; eq('q tcv',m.tcv/L,e[6]); eq('q wtd',m.wtd/L,e[7]);});
fc.fys.forEach((m,i)=>{const e=X.fc_fy[i]; eq('fy tcv',m.tcv/L,e[6]); eq('fy wonTcv',m.wonTcv/L,e[9]); eq('fy label',m.label,e[0]);});
// win-loss
const wl=E.winLoss(rows,ctx); eq('wl won',wl.won,X.wl_k[0]); eq('wl lost',wl.lost,X.wl_k[1]); eq('wl wr',wl.winRate,X.wl_k[2],1e-6); eq('wl wonT',wl.wonTcv/L,X.wl_k[4]); eq('wl lostT',wl.lostTcv/L,X.wl_k[5]);
wl.reasons.forEach((x,i)=>{eq('r cnt',x.count,X.wl_r[i][1]); eq('r tcv',x.tcv/L,X.wl_r[i][2]);});
wl.comps.forEach((x,i)=>{const e=X.wl_c[i]; eq('co faced',x.faced,e[1]); eq('co won',x.won,e[2]); eq('co lost',x.lost,e[3]); eq('co wr',x.winRate,e[5],1e-6);});
wl.trend.forEach((x,i)=>{const e=X.wl_t[i]; eq('t label',x.label,e[0]); eq('t won',x.won,e[1]); eq('t lost',x.lost,e[2]); eq('t wonT',x.wonTcv/L,e[4]);});
// leadership
const ld=E.leadership(rows,ctx,{}); const R=X.lead;
eq('L funnel',ld.funnel/C,R[0][0],0.006); eq('L mrc',ld.mrc/L,R[0][1]); eq('L arc',ld.arc/C,R[0][2],0.006); eq('L otc',ld.otc/L,R[0][3]); eq('L tcv',ld.totalTcv/C,R[0][4],0.006);
eq('L wtd',ld.wtd/C,R[1][0],0.006); eq('L cq',ld.curQ/C,R[1][1],0.006); eq('L nq',ld.nextQ/C,R[1][2],0.006); eq('L open',ld.open,R[1][3]); eq('L won',ld.won,R[1][4]);
eq('L red',ld.red,R[2][0]); eq('L amber',ld.amber,R[2][1]); eq('L green',ld.green,R[2][2]); eq('L wr',ld.winRate,R[2][3],1e-6); eq('L avg',ld.avgDeal/L,R[2][4]);
// weekly dashboard (month = workbook selector)
const ms=E.D.num(X.wd_month.slice(0,10)); const wd=E.weeklyDash(rows,ctx,ms,{metric:0,zh:'All'});
eq('wd kpi n',wd.kpi.n,X.wd_kpi[0]); eq('wd kpi prior',wd.kpi.prior,X.wd_kpi[1]); eq('wd tcv',wd.kpi.tcv,X.wd_kpi[3]); eq('wd ptcv',wd.kpi.ptcv,X.wd_kpi[4]); eq('wd active',wd.kpi.active,X.wd_kpi[5]);
wd.per.forEach((p,i)=>{const e=X.wd_rows[i]; eq('wd pam',p.pam,e[0]); eq('wd zh',p.zh,e[1]); p.vals.forEach((v,j)=>eq('wd wk',v,e[2+j])); eq('wd tot',p.total,e[7]);});
wd.zhSum.forEach((z,i)=>{const e=X.wd_zh[i]; eq('wdz name',z.zh,e[0]); eq('wdz pams',z.pams,e[1]); eq('wdz tot',z.total,e[7]);});
// metric 2 + ZH filter sanity
const wd2=E.weeklyDash(rows,ctx,ms,{metric:1,zh:ctx.zhs[0]}); console.log('ZH filter pams',wd2.inc.length,'tcv',wd2.kpi.tcv.toFixed(1));
console.log('checks',chk,'mismatches',bad);
