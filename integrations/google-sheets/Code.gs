// Install in a new standalone Apps Script project; keep the legacy deployment untouched.
// Set SHEET_ID in Script Properties, then run setupIntake once as the owner.
// Separate preview and production secrets select separate tabs. Do not log or commit secrets.
var INTAKE_COLUMNS = ["submission_id","received_at","name","email","company","brief","landing_page","submission_page","cta_source","utm_source","utm_medium","utm_campaign","utm_term","utm_content","calendar_status","lead_status","details_json","phone_country_code","phone","page","role","hq_country","company_website","operating_model","initial_team_size","target_timing","utm_id","utm_source_platform","gclid","gbraid","wbraid","dclid","twclid","li_fat_id","fbclid","msclkid","rdt_cid","ttclid","referrer","is_qa","intake_environment"];
var INTAKE_PRODUCTION_TAB = 'Enquiries v2';
var INTAKE_PREVIEW_TAB = 'QA Enquiries';
function setupIntake() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (!id) throw new Error('Set SHEET_ID in Script Properties first.');
  var book = SpreadsheetApp.openById(id);
  [INTAKE_PRODUCTION_TAB, INTAKE_PREVIEW_TAB].forEach(function(name) {
    var sheet = book.getSheetByName(name) || book.insertSheet(name);
    if (sheet.getLastRow() && JSON.stringify(sheet.getRange(1,1,1,INTAKE_COLUMNS.length).getValues()[0]) !== JSON.stringify(INTAKE_COLUMNS)) throw new Error('Unexpected headers in '+name);
    if (sheet.getMaxColumns() < INTAKE_COLUMNS.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), INTAKE_COLUMNS.length-sheet.getMaxColumns());
    if (!sheet.getLastRow()) sheet.appendRow(INTAKE_COLUMNS);
    sheet.setFrozenRows(1);
  });
  ['PRODUCTION_SHARED_SECRET','PREVIEW_SHARED_SECRET'].forEach(function(key) {
    if (!props.getProperty(key)) props.setProperty(key, Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,''));
  });
  if (props.getProperty('PRODUCTION_SHARED_SECRET') === props.getProperty('PREVIEW_SHARED_SECRET')) throw new Error('Production and preview secrets must differ');
  SpreadsheetApp.flush();
}
function doPost(event) {
  var reply = function(data) { return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON); };
  var lock;
  try {
    var props = PropertiesService.getScriptProperties();
    var raw = event && event.postData && event.postData.contents;
    if (!raw || raw.length > 40000) return reply({ok:false,code:'invalid'});
    var data = JSON.parse(raw);
    var prodSecret = props.getProperty('PRODUCTION_SHARED_SECRET');
    var previewSecret = props.getProperty('PREVIEW_SHARED_SECRET');
    var environment = prodSecret && data.shared_secret === prodSecret ? 'production' : previewSecret && data.shared_secret === previewSecret ? 'preview' : '';
    if (!environment || !prodSecret || !previewSecret || prodSecret === previewSecret) return reply({ok:false});
    if (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 120 ||
        typeof data.email !== 'string' || data.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ||
        typeof data.brief !== 'string' || !data.brief.trim() || data.brief.length > 5000 || data.contact_url ||
        (!(data.page === 'start' && data.role && !data.phone && !data.phone_country_code) && (!/^\+[1-9]\d{0,3}$/.test(data.phone_country_code || '') || !/^[0-9() .-]{6,25}$/.test(data.phone || ''))) ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.submission_id || '')) return reply({ok:false,code:'invalid'});
    delete data.shared_secret;
    lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return reply({ok:false});
    var sheet = SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName(environment === 'production' ? INTAKE_PRODUCTION_TAB : INTAKE_PREVIEW_TAB);
    if (!sheet) return reply({ok:false});
    var columns = INTAKE_COLUMNS;
    if (sheet.getLastRow() === 0) sheet.appendRow(columns);
    // Refuse a mismatched/old schema; never shift columns in an existing production sheet.
    var headers = sheet.getRange(1,1,1,columns.length).getValues()[0];
    if (JSON.stringify(headers) !== JSON.stringify(columns)) return reply({ok:false});
    var count = sheet.getLastRow();
    if (count > 1) {
      var ids = sheet.getRange(2,1,count-1,1).getValues();
      if (ids.some(function(row) { return row[0] === data.submission_id; }))
        return reply({ok:true,submission_id:data.submission_id});
    }
    data.received_at = new Date().toISOString();
    data.calendar_status = 'not_booked'; // No booking webhook is configured.
    data.is_qa = environment === 'preview' || /^(qa|test|internal_qa)$/i.test(data.utm_source || '') || /^qa(?:_|-)/i.test(data.utm_campaign || '') ? 'true' : 'false';
    data.intake_environment = environment;
    data.lead_status = data.is_qa === 'true' ? 'qa' : 'new';
    data.details_json = JSON.stringify(data);
    function cell(value) {
      var str = value == null ? '' : String(value);
      // Keep user input as text, never as a spreadsheet formula.
      return /^[\s]*[=+@-]/.test(str) ? "'" + str : str;
    }
    sheet.appendRow(columns.map(function(key) { return cell(data[key]); }));
    SpreadsheetApp.flush();
    return reply({ok:true,submission_id:data.submission_id});
  } catch (_) { return reply({ok:false}); }
  finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
