/* ====== EDIT THIS FILE to connect the app to your backend ======
   backend: "demo"   – try the app with built-in sample data (stored only in your browser)
            "excel"  – Microsoft Excel Online (OneDrive / SharePoint) through Microsoft Graph   (recommended)
            "google" – Google Sheets through an Apps Script web app                              (alternative)  */
window.APP_CONFIG = {
  backend: "demo",
  title: "Managed Wi-Fi Pipeline",

  excel: {
    clientId: "",                                   // Application (client) ID from your Azure app registration
    authority: "https://login.microsoftonline.com/common",   // or  https://login.microsoftonline.com/<your-tenant-id>
    shareUrl: "",                                   // sharing link of the backend workbook (OneDrive / SharePoint "Copy link")  – OR –
    filePath: "",                                   // path in YOUR OneDrive, e.g. "/Documents/WiFi_Backend.xlsx"
    scopes: ["User.Read", "Files.ReadWrite.All"]   // personal Microsoft account: use ["User.Read", "Files.ReadWrite"]
  },

  google: {                                         // step-by-step: GOOGLE_SETUP.md
    webAppUrl: "https://script.google.com/macros/s/AKfycbzNqQWCboEJ7FIBah7LI60zeIIwEqmdaJh4NFM4jp6mUps4MJvoFn59Sj_LurlIthuL5g/exec",                                  // Apps Script web app URL (ends with /exec)
    token: ""                                       // leave empty to be asked at sign-in
  }
};
