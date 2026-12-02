/**
 * Website opt-in form (2 Dec 2026): saves name, WhatsApp, email from the free meal plan form to an "Optin" tab.
 * 1. In your leads Sheet: Extensions > Apps Script > + (Add a file) > Script, name it "optin", paste ALL of this.
 * 2. Add this ONE line at the very top of your existing doGet(e) function:
 *
 *     if (e.parameter.type === "optin") return logOptin(e);
 *
 * 3. Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy. The link stays the same.
 * People ticked consent before sending. If someone asks to stop, delete their row.
 */
function logOptin(e) {
  const p = e.parameter;
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName("Optin");
  if (!sh) {
    sh = ss.insertSheet("Optin");
    sh.appendRow(["Time", "Name", "WhatsApp", "Email", "Downloaded", "Page", "Language", "Source", "Consent", "WhatsApp link"]);
    sh.getRange(1, 1, 1, 10).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  const clean = function (v, n) { return String(v || "").replace(/^[=+\-@]/, "'").slice(0, n); };  // no formulas from the web
  const phone = String(p.phone || "").replace(/\D/g, "").slice(0, 15);
  sh.appendRow([new Date(), clean(p.name, 80), "'" + phone, clean(p.email, 120), clean(p.item, 60), clean(p.page, 120),
    clean(p.lang, 4), clean(p.src, 40), p.consent === "yes" ? "yes" : "no", phone ? "https://wa.me/" + phone : ""]);
  return ContentService.createTextOutput("ok");
}
