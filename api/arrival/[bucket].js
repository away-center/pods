// One accepted request = one rendered /start page, never a unique visitor.
// Vercel groups invocations by URL path. Only finite categories reach the application log.
const buckets = new Set(['hiring_cost_v2','followups_v2','x_other','other','diagnostic']);
const {connect} = require('../../lib/pods-sheets.cjs');
const dateIST = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit'
});
const landingCountsTab = 1585358490; // Pods landing counts only; J and K hold the raw data.
// Coalesce bursts in the same instance. Requests await the append, but the page
// never waits on telemetry. One row per render avoids read/modify/write races.
let batch;
let nextFlush = 0;
function record(req,bucket) {
  if (!batch) {
    const current = {rows:[]};
    batch = current;
    const wait = Math.max(80, nextFlush - Date.now());
    current.done = new Promise(resolve=>setTimeout(resolve,wait)).then(async()=>{
      batch = undefined;
      nextFlush = Date.now() + 1500;
      const sheets = await connect(req);
      // Append after the last populated row on the tab. The daily report
      // spills into A:H and never extends beyond the raw data.
      const rows = current.rows.map(pair=>({values:[
        ...Array.from({length:9},()=>({})),
        ...pair.map(stringValue=>({userEnteredValue:{stringValue}}))
      ]}));
      const result = await sheets('arrival',':batchUpdate',{requests:[
        {appendCells:{sheetId:landingCountsTab,fields:'userEnteredValue',rows}}
      ]});
      if (result.replies?.length !== 1) throw Error('Unconfirmed count');
    });
  }
  batch.rows.push([dateIST.format(new Date()),bucket]);
  return batch.done;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const path = req.url.split('?')[0];
  const bucket = path.split('/').pop();
  // The dynamic route may add its bucket as a query parameter.
  const site = req.headers['sec-fetch-site'];
  const origin = req.headers.origin;
  // A no-referrer POST can send Origin: null. In that case require
  // affirmative browser evidence that the request is same-origin.
  const local = origin === 'https://awaypods.com' ||
    (origin === 'null' && site === 'same-origin');
  if (!buckets.has(bucket) || path !== '/api/arrival/' + bucket ||
      (req.url !== path && req.url !== path + '?bucket=' + bucket)) {
    console.warn('pods_start_view: rejected route');
    return res.status(400).end();
  }
  if (!local || req.headers.host !== 'awaypods.com' || (site && site !== 'same-origin')) {
    console.warn('pods_start_view: rejected source');
    return res.status(400).end();
  }
  if (Number(req.headers['content-length'] || 0) !== 0 || req.headers['transfer-encoding']) {
    console.warn('pods_start_view: rejected body');
    return res.status(400).end();
  }
  console.info(JSON.stringify({metric:'pods_start_view', bucket, count:1}));
  if (process.env.VERCEL_ENV === 'production') {
    try {
      await record(req,bucket);
    } catch {
      // Do not retry an ambiguous append or expose request/identity data.
      console.warn('pods_start_view: sheet_write_unconfirmed');
      return res.status(503).end();
    }
  }
  return res.status(204).end();
};
