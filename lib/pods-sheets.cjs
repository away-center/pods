// Use the production project's existing Google workload identity. No stored key.
const columns = ["submission_id","received_at","name","email","company","brief","landing_page","submission_page","cta_source","utm_source","utm_medium","utm_campaign","utm_term","utm_content","calendar_status","lead_status","details_json","phone_country_code","phone","page","role","hq_country","company_website","operating_model","initial_team_size","target_timing","utm_id","utm_source_platform","gclid","gbraid","wbraid","dclid","twclid","li_fat_id","fbclid","msclkid","rdt_cid","ttclid","referrer","is_qa","intake_environment"];
const scope = 'https://www.googleapis.com/auth/spreadsheets';
const cloud = 'https://www.googleapis.com/auth/cloud-platform';

async function json(stage,url,options) {
  const result = await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(5000)});
  if (!result.ok) {
    console.warn('pods_sheets:', stage, result.status);
    throw Error('Sheets request failed');
  }
  return result.json();
}

async function connect(req) {
  const sheet = (process.env.PODS_SHEET_ID || '').trim();
  const provider = (process.env.PODS_GOOGLE_PROVIDER || '').trim().replace(/^(?:https:)?\/\/iam\.googleapis\.com\//,'');
  const account = (process.env.PODS_GOOGLE_SERVICE_ACCOUNT || '').trim();
  const jwt = req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  if (!jwt || !/^projects\/\d+\/locations\/global\/workloadIdentityPools\/[\w.-]+\/providers\/[\w.-]+$/.test(provider) ||
      !/^[\w.-]+@[\w.-]+\.gserviceaccount\.com$/.test(account) || !/^[\w-]{20,}$/.test(sheet)) {
    console.warn('pods_sheets: invalid configuration', !jwt ? 'identity' :
      !provider.startsWith('projects/') ? 'provider' : !account.endsWith('.gserviceaccount.com') ? 'account' : 'destination');
    throw Error('Configuration missing');
  }
  const token = await json('exchange','https://sts.googleapis.com/v1/token',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      grantType:'urn:ietf:params:oauth:grant-type:token-exchange',
      audience:'//iam.googleapis.com/'+provider,scope:cloud,
      requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',
      subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',subjectToken:jwt
    })
  });
  if (!token.access_token) throw Error('Missing exchange token');
  const delegated = await json('delegate','https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+encodeURIComponent(account)+':generateAccessToken',{
    method:'POST',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({scope:[scope],lifetime:'300s'})
  });
  if (!delegated.accessToken) throw Error('Missing Sheets token');
  const base = 'https://sheets.googleapis.com/v4/spreadsheets/'+sheet;
  return (stage,path,body) => json(stage,base+path,{
    headers:{Authorization:'Bearer '+delegated.accessToken,'Content-Type':'application/json'},
    ...(body ? {method:'POST',body:JSON.stringify(body)} : {})
  });
}

const pending = new Map();
async function save(req,data) {
  const call = await connect(req);
  const tab = "'Enquiries v2'!";
  const checks = new URLSearchParams();
  checks.append('ranges', tab+'A1:AO1');
  checks.append('ranges', tab+'A2:A');
  const {valueRanges} = await call('read','/values:batchGet?'+checks);
  if (JSON.stringify(valueRanges?.[0]?.values?.[0]) !== JSON.stringify(columns)) {
    console.warn('pods_sheets: header mismatch');
    throw Error('Unexpected layout');
  }
  if (valueRanges[1].values?.some(row=>row[0]===data.submission_id)) return;
  const qa = /^(qa|test|internal_qa|integration-check)$/i.test(data.utm_source || '') || /^qa[_-]/i.test(data.utm_campaign || '');
  const item = {...data,calendar_status:'not_booked',lead_status:qa?'qa':'new',
    is_qa:qa?'true':'false',intake_environment:'production'};
  item.details_json = JSON.stringify(item);
  // RAW sends text literally, including country codes and formula-like contact fields.
  const result = await call('append','/values/'+encodeURIComponent(tab+'A:AO')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS&includeValuesInResponse=true',
    {values:[columns.map(key=>item[key] ?? '')]});
  if (result.updates?.updatedRows !== 1 || result.updates?.updatedData?.values?.[0]?.[0] !== data.submission_id)
    throw Error('No matching acknowledgement');
}
async function deliver(req,data) {
  const id = data.submission_id;
  if (!pending.has(id)) pending.set(id,save(req,data).finally(()=>pending.delete(id)));
  await pending.get(id);
}
module.exports = {deliver,connect};
