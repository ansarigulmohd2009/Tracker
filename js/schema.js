/* Data model shared by the app and the backend workbook.  [key, column header, type, derived?]
   Derived columns are written for convenience when you save from the app, but the app always recalculates them. */
(function (root) {
  const OPP = [
    ["id","Opp ID","text"],["name","Opportunity Name","text"],["acct","Account Name","text"],["pam","PAM","text"],
    ["zh","Zonal Head","text",1],["circle","Circle","text"],["vert","Vertical","text"],["seg","Customer Segment","text"],
    ["exist","Existing Customer (Y/N)","text"],["newlogo","New Logo (Y/N)","text"],["source","Opportunity Source","text"],
    ["comp","Competitor","text"],["wtype","Managed Wi-Fi Type","text"],["desc","Opportunity Description","text"],
    ["sites","Number of Sites","num"],["ap","AP Count","num"],["sw8","8 Port Switch Count","num"],["sw24","24 Port Switch Count","num"],
    ["sw","Switch Count","num",1],["dur","Contract Duration (Months)","num"],["mrc","MRC","num"],["otc","OTC","num"],
    ["arc","ARC","num",1],["tcv","TCV","num",1],["prob","Probability %","pct"],["stage","Current Stage","text"],
    ["fgen","Funnel Generated Date","date"],["pdate","Expected Proposal Date","date"],["podate","Expected PO Date","date"],
    ["cmonth","Expected Closure Month","date",1],["qtr","Order Closed Quarter","text",1],["fy","Current FY","text",1],
    ["cx","Solution Complexity","text"],["bid","Bid Type","text"],["msi","Managed Service Included","text"],
    ["inet","Internet Included","text"],["oem","OEM","text"],["status","Win/Loss Status","text",1],
    ["loss","Loss Reason","text"],["rem","Remarks","text"]];
  const WEEKLY = [
    ["eid","Entry ID","text"],["week","Week Number","num"],["opp","Opp ID","text"],["prev","Previous Stage","text"],
    ["cur","Current Stage","text"],["prog","Progress Made","text"],["inter","Customer Interaction Done","text"],
    ["next","Next Action","text"],["owner","Action Owner","text"],["target","Target Date","date"],["risk","Risk","text"],
    ["riskd","Risk Description","text"],["conf","Closure Confidence","text"],["mgmt","Management Support Required","text"]];
  const PAM = [["pam","PAM","text"],["zh","Zonal Head","text"],["cat","Category","text"]];
  const LISTS = [["list","List","text"],["value","Value","text"],["prob","Probability","pct"]];
  const SETTINGS = [["key","Key","text"],["value","Value","text"]];
  const TABLES = {
    opp:      { table: "tblOpp",      sheet: "Opportunities", key: "id",  fields: OPP },
    weekly:   { table: "tblWeekly",   sheet: "Weekly",        key: "eid", fields: WEEKLY },
    pam:      { table: "tblPAM",      sheet: "PAM Mapping",   key: "pam", fields: PAM },
    lists:    { table: "tblLists",    sheet: "Lists",         key: null,  fields: LISTS },
    settings: { table: "tblSettings", sheet: "Settings",      key: "key", fields: SETTINGS },
  };
  const S = { TABLES };
  if (typeof module !== "undefined" && module.exports) module.exports = S; else root.SCHEMA = S;
})(typeof window !== "undefined" ? window : globalThis);
