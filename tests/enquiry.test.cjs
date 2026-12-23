const {test,afterEach} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {validate} = require('../lib/enquiry.cjs');
const handler = require('../api/enquiry.js');
const fs = require('node:fs');
const vm = require('node:vm');
const originalFetch = global.fetch;
const originalEnv = {...process.env};
afterEach(()=>{global.fetch=originalFetch;process.env={...originalEnv};});
const valid = () => ({name:'Test Person',email:'test@example.com',brief:'A support team',phone_country_code:'+1',phone:'415 555 0199',submission_id:randomUUID(),landing_page:'https://preview.example/',cta_source:'hero',utm_source:'qa'});
async function invoke(body,headers={},method='POST'){
  const result={};const response={setHeader(k,v){result[k]=v;},status(code){result.status=code;return this;},json(data){result.body=data;return this;}};
  await handler({method,headers:{host:'preview.example','content-type':'application/json',origin:'https://preview.example',...headers},body},response);return result;
}
function configure(){process.env.VERCEL_ENV='preview';process.env.PODS_TEST_ENQUIRY_ENDPOINT='https://script.google.com/macros/s/test/exec';process.env.PODS_TEST_ENQUIRY_SECRET='test-secret';}
test('required fields, whitespace, length, UUID, email, types and honeypot',()=>{
  assert.ok(validate(valid()));
  for(const patch of [{name:'  '},{email:'bad@'},{brief:''},{name:'x'.repeat(121)},{brief:'x'.repeat(5001)},{company:{}},{submission_id:'123'},{contact_url:'spam'},{phone_country_code:''},{phone_country_code:'1'},{phone_country_code:'+000'},{phone:''},{phone:'abc'}])assert.equal(validate({...valid(),...patch}),null);
  assert.equal(validate([]),null);assert.equal(validate(null),null);
  assert.equal(validate({...valid(),untrusted:'drop'}).untrusted,undefined);
});
test('malformed, oversized, cross-origin and wrong methods rejected without delivery',async()=>{
  global.fetch=()=>{throw new Error('must not call');};
  for(const body of ['{',null,'x'.repeat(32001),{...valid(),brief:''}])assert.equal((await invoke(body)).status,400);
  assert.equal((await invoke(valid(),{origin:'https://other.example'})).status,400);
  assert.equal((await invoke(valid(),{'content-type':'text/plain'})).status,400);
  const res=await invoke(valid(),{},'GET');assert.equal(res.status,405);assert.equal(res.Allow,'POST');
});
test('preview refuses inherited production credentials and unconfigured delivery',async()=>{
  process.env.VERCEL_ENV='preview';delete process.env.PODS_TEST_ENQUIRY_ENDPOINT;delete process.env.PODS_TEST_ENQUIRY_SECRET;
  process.env.PODS_ENQUIRY_ENDPOINT='https://script.google.com/macros/s/production/exec';
  process.env.PODS_ENQUIRY_SECRET='production';
  global.fetch=()=>{throw new Error('must not call');};
  assert.equal((await invoke(valid())).status,503);
});
test('delivery forwards attribution and acknowledges only matching stored ID',async()=>{
  configure();const body=valid();let sent;
  global.fetch=async(url,options)=>{assert.ok(url.includes('/test/'));sent=JSON.parse(options.body);return {ok:true,json:async()=>({ok:true,submission_id:body.submission_id})};};
  assert.equal((await invoke(body)).status,200);assert.equal(sent.shared_secret,'test-secret');assert.equal(sent.cta_source,'hero');assert.equal(sent.phone_country_code,'+1');assert.equal(sent.phone,'415 555 0199');assert.equal(sent.utm_source,'qa');assert.ok(sent.received_at);
  global.fetch=async()=>({ok:true,json:async()=>({ok:true,submission_id:'wrong'})});assert.equal((await invoke(body)).status,503);
});
test('upstream rejection, timeout, malformed response and retry retain ID',async()=>{
  configure();const body=valid();const ids=[];
  for(const mode of ['throw','invalid','json','unavailable','success']){
    global.fetch=async(url,options)=>{ids.push(JSON.parse(options.body).submission_id);if(mode==='throw')throw new Error('timeout');return {ok:mode!=='unavailable',json:async()=>{if(mode==='json')throw new Error();return mode==='invalid'?{ok:false,code:'invalid'}:{ok:true,submission_id:body.submission_id};}};};
    assert.equal((await invoke(body)).status,mode==='success'?200:mode==='invalid'?400:503);
  }
  assert.equal(new Set(ids).size,1);
});
function gasHarness(initial=[]){
  const rows=initial;let held=false,throwAfterAppend=false;
  const sheet={getLastRow:()=>rows.length,appendRow(row){assert.ok(held);rows.push(row);if(throwAfterAppend){throwAfterAppend=false;throw new Error('response lost');}},getRange(r,c,n,w){return {getValues:()=>rows.slice(r-1,r-1+n).map(row=>row.slice(c-1,c-1+w))};}};
  const props={SHEET_ID:'test-sheet',PRODUCTION_SHARED_SECRET:'test-production-secret',PREVIEW_SHARED_SECRET:'test-secret'};
  const context={PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},LockService:{getScriptLock:()=>({tryLock(){held=true;return true;},hasLock:()=>held,releaseLock(){held=false;}})},SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>JSON.parse(text)})}};
  vm.createContext(context);vm.runInContext(fs.readFileSync('integrations/google-sheets/Code.gs','utf8'),context);
  return {rows,submit:data=>context.doPost({postData:{contents:JSON.stringify({shared_secret:'test-secret',...data})}}),loseResponse:()=>{throwAfterAppend=true;},held:()=>held};
}
test('actual Apps Script stores exactly one row for repeated ID, including lost acknowledgement',()=>{
  const h=gasHarness();const data=valid();assert.equal(h.submit(data).ok,true);assert.equal(h.submit(data).ok,true);assert.equal(h.rows.length,2);
  const next=valid();h.loseResponse();assert.equal(h.submit(next).ok,false);assert.equal(h.submit(next).ok,true);assert.equal(h.rows.length,3);assert.equal(h.held(),false);
  assert.equal(h.rows[1][8],'hero');assert.equal(h.rows[1][9],'qa');assert.equal(h.rows[1][14],'not_booked');assert.equal(h.rows[1][17],"'+1"); // Sheets escape prefix for formula-like text
  assert.equal(h.rows[1][18],'415 555 0199');
});
test('Apps Script rejects bad secret/schema and escapes spreadsheet formulas',()=>{
  const h=gasHarness();assert.equal(h.submit({...valid(),shared_secret:'wrong'}).ok,false);assert.equal(h.rows.length,0);
  const data={...valid(),name:'=IMPORTXML("x")',brief:' +SUM(1,2)'};assert.equal(h.submit(data).ok,true);assert.ok(h.rows[1][2].startsWith("'="));assert.ok(h.rows[1][5].startsWith("' +"));
  const old=gasHarness([['wrong schema']]);assert.equal(old.submit(valid()).ok,false);assert.equal(old.rows.length,1);
});

test('merged start accepts optional phone while preserving role and attribution',()=>{const d={...valid(),page:'start',role:'Customer support',cta_id:'role_support',phone:'',phone_country_code:'',gclid:'test-click',referrer:'https://example.com/'};const v=validate(d);assert.ok(v);assert.equal(v.role,d.role);assert.equal(v.cta_id,d.cta_id);assert.equal(v.gclid,d.gclid);assert.equal(validate({...d,page:'contact'}),null);assert.equal(validate({...d,phone:'+1'}),null);assert.equal(validate({...d,role:'invalid'}),null);const h=gasHarness();assert.equal(h.submit(d).ok,true);assert.equal(JSON.parse(h.rows[1][16]).cta_id,d.cta_id);});


test('all advertising click identifiers survive validation and Sheet storage without changing columns',()=>{
 const d={...valid(),gclid:'g',gbraid:'gb',wbraid:'wb',dclid:'d',twclid:'tw',li_fat_id:'li',fbclid:'fb',msclkid:'ms',rdt_cid:'rdt',ttclid:'tt',utm_id:'campaign-1',utm_source_platform:'ads',referrer:'https://example.com'};
 const v=validate(d);assert.ok(v);for(const key of ['gclid','gbraid','wbraid','dclid','twclid','li_fat_id','fbclid','msclkid','rdt_cid','ttclid','utm_id','utm_source_platform','referrer'])assert.equal(v[key],d[key]);
 const h=gasHarness();assert.equal(h.submit(v).ok,true);assert.equal(h.rows[0].length,41);assert.equal(h.rows[1][h.rows[0].indexOf('intake_environment')],'preview');assert.equal(h.rows[1][h.rows[0].indexOf('is_qa')],'true');const stored=JSON.parse(h.rows[1][16]);assert.equal(stored.li_fat_id,'li');assert.equal(stored.gbraid,'gb');assert.equal(stored.twclid,'tw');assert.equal(stored.fbclid,'fb');
});

test('production Sheets identity, schema checks, ad attribution and retries',async()=>{
  process.env.VERCEL_ENV='production';
  delete process.env.PODS_ENQUIRY_ENDPOINT;
  delete process.env.PODS_ENQUIRY_SECRET;
  process.env.PODS_SHEET_ID='isolated-test-sheet-id';
  process.env.PODS_GOOGLE_SERVICE_ACCOUNT='pods@test.iam.gserviceaccount.com';
  process.env.PODS_GOOGLE_PROVIDER='projects/123/locations/global/workloadIdentityPools/test/providers/test';
  const h=gasHarness();h.submit(valid());
  const ids=[], saved=[];
  const data={...valid(),utm_source:'x',utm_campaign:'qa_pods',twclid:'QA23',name:'=internal'};
  let schema=['unexpected'];
  global.fetch=async(url,options)=>{
    const reply=body=>({ok:true,json:async()=>body});
    if(url.startsWith('https://sts.googleapis.com/')) return reply({access_token:'mock'});
    if(url.startsWith('https://iamcredentials.googleapis.com/')) return reply({accessToken:'mock'});
    assert.ok(url.startsWith('https://sheets.googleapis.com/'));
    if(url.includes('batchGet'))return reply({valueRanges:[{values:[schema]},{values:ids}]});
    assert.match(url,/valueInputOption=RAW/);
    const [row]=JSON.parse(options.body).values;
    saved.push(row);
    ids.push([row[0]]);
    return reply({updates:{updatedRows:1,updatedData:{values:[row]}}});
  };
  const send=()=>invoke(data,{'x-vercel-oidc-token':'mock'});
  assert.equal((await send()).status,503);assert.equal(saved.length,0);
  schema=h.rows[0];
  const attempts=await Promise.all([send(),send()]);
  assert.deepEqual(attempts.map(x=>x.status),[200,200]);
  assert.equal((await send()).body.submission_id,data.submission_id);
  assert.equal(saved.length,1);assert.equal(saved[0][2],'=internal');
  assert.equal(saved[0][9],'x');assert.equal(saved[0][32],'QA23');assert.equal(saved[0][39],'true');
  assert.equal(saved[0][15],'qa');
  process.env.VERCEL_ENV='preview';
  delete process.env.PODS_TEST_ENQUIRY_ENDPOINT;
  assert.equal((await send()).status,503);
});
