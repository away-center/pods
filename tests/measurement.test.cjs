const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const handler = require('../api/arrival/[bucket].js');

function run(pref, url='https://awaypods.com/start?utm_source=x&utm_medium=paid_social&utm_campaign=pods_14_day_test&utm_content=hiring_cost_v2&twclid=opaque&email=private') {
  const calls = [], scripts = [], listeners = {}, boxes = {};
  const element = () => ({dataset:{},classList:{add(){}},closest(){return null},focus(){},append(){},after(){},before(){},
    setAttribute(){},addEventListener(name, callback){ this[name]=callback; },
    querySelector(q){return boxes[q] ||= element();}});
  const document = {...element(),head:{append(n){scripts.push(n.src)},appendChild(){}},
    body:{append(n){if(n.className==='pods-analytics-panel') boxes.panel=n;}},createElement:element};
  const window = {addEventListener:(n,f)=>listeners[n]=f,dispatchEvent:e=>listeners[e.type]?.(e),
    PODS_CONFIG:{founderCalendarUrl:'https://cal.com/test/call'}};
  const ctx = {window,document,URL,URLSearchParams,crypto,AbortController,clearTimeout,setTimeout:()=>0,
    location:new URL(url),localStorage:{getItem:k=>k==='pods-measurement-v2'?JSON.stringify(pref):null,setItem(){},removeItem(){}},
    CustomEvent:class { constructor(type,data){this.type=type;Object.assign(this,data)} },
    FormData:class {constructor(form){return new Map(Object.entries(form.fields))}},
    fetch:async (u,o)=>{ calls.push([u,o]);return {ok:true,json:async()=>({ok:true,submission_id:JSON.parse(o.body).submission_id})} }};
  vm.createContext(ctx);
  for(const file of ['enquiry','analytics']) vm.runInContext(fs.readFileSync('site/js/'+file+'.js','utf8'),ctx);
  return {window,document,boxes,scripts,calls,element,events:()=>Array.from(window.dataLayer||[]).filter(e=>e[0]==='event').map(e=>e[1])};
}
test('new, declined, GA only, X only and both preferences are independent',()=>{
  for(const pref of [null,{analytics:false,ads:false},{analytics:true,ads:false},{analytics:false,ads:true},{analytics:true,ads:true}]){
    const {calls,scripts,window,events}=run(pref);
    assert.equal(calls.length,1);
    assert.equal(calls[0][0],'/api/arrival/hiring_cost_v2');
    assert.equal(calls[0][1].credentials,'omit');
    assert.equal(calls[0][1].referrerPolicy,'no-referrer');
    assert.equal(scripts.some(s=>s.includes('gtag/js')),!!pref?.analytics);
    assert.equal(scripts.some(s=>s.includes('uwt.js')),!!pref?.ads);
    if(pref?.ads) assert.equal(window.twq.queue[0][1],'rfutr');
    window.podsEnquiry.track('pods_cta_click',{cta:'header_book'});
    assert.equal(events().length,pref?.analytics?1:0);
  }
});
test('save preferences, retry, lead and confirmed booking are counted once with no form data',async()=>{
  const {calls,window,boxes,document,element,events,scripts}=run(null);
  boxes['[name=analytics]'].checked=true;
  const save=()=>boxes.panel.click({target:{closest:()=>({value:'save'})}});
  save();save();
  assert.equal(scripts.length,1);
  const enq=window.podsEnquiry;
  enq.track('pods_cta_click',{cta:'hero_book'});enq.track('pods_form_open');
  const form={id:'lead-form',action:'/api/enquiry',fields:{name:'Test Person',email:'private@example.org',role:'Customer support',brief:'Private message',page:'start'}};
  for(let i=0;i<2;i++) document.input({target:{form}});
  const who=await enq.send(form);
  await enq.send(form);
  assert.equal(calls.length,2);
  const lead=JSON.parse(calls[1][1].body);
  assert.equal(lead.twclid,'opaque');
  assert.equal(lead.utm_content,'hiring_cost_v2');
  const container=element();
  const find=container.querySelector;
  container.querySelector=q=>q==='[data-cal-booking]'?null:find(q);
  enq.calendar(container,who);
  const success=window.Cal.ns['exploratory-call-enquiry'].q.find(cmd=>cmd[1]?.action==='bookingSuccessfulV2')[1];
  assert.equal(events().includes('booked_call'),false);
  success.callback();success.callback();
  assert.deepEqual(events(),['pods_cta_click','pods_form_open','pods_form_start','generate_lead','booked_call']);
  const data=JSON.stringify(window.dataLayer);
  assert.match(data,/utm_content=hiring_cost_v2/);
  assert.doesNotMatch(data,/opaque|private|Test Person|Private message|submission_id/);
  boxes['[name=analytics]'].checked=false;save();
  enq.track('pods_cta_click');
  assert.equal(events().length,5);
});
test('QA and preview visits never enter reporting',()=>{
  for(const url of ['https://awaypods.com/start?utm_campaign=qa_live','https://preview.example/start']){
    const result=run({analytics:true,ads:true},url);
    assert.equal(result.scripts.length+result.calls.length,0);
  }
});
test('counter logs fixed buckets only, rejects unknown values and cross-site requests',async t=>{
  const origEnv=process.env.VERCEL_ENV;
  process.env.VERCEL_ENV='preview';
  t.after(()=>{if(origEnv===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=origEnv;});
  const output=[], save=console.info;
  try {
    console.info=s=>output.push(s);
    for (const [bucket,origin,status] of [['followups_v2','https://awaypods.com',204],['other','https://unknown.test',400],['private','https://awaypods.com',400]]){
      await handler({method:'POST',headers:{origin,host:'awaypods.com'},url:'/api/arrival/'+bucket},{setHeader(){},status(n){assert.equal(n,status);return {end(){}}}});
    }
    assert.deepEqual(output.map(s=>JSON.parse(s)),[{metric:'pods_start_view',bucket:'followups_v2',count:1}]);
  } finally {console.info=save}
});

test('each creative, untagged traffic and diagnostic get separate routes even without consent',()=>{
  for(const [query,bucket] of [
    ['utm_source=x&utm_content=followups_v2','followups_v2'],
    ['utm_source=twitter&utm_content=hiring_cost_v2','hiring_cost_v2'],
    ['utm_source=x&utm_content=new','x_other'],
    ['utm_source=x&utm_content=followups_v2&utm_term=diagnostic_dec23','diagnostic'],
    ['utm_content=hiring_cost_v2','other'],['','other']
  ]) {
    const {calls,scripts}=run({analytics:false,ads:false},'https://awaypods.com/start/?'+query);
    assert.equal(scripts.length,0);
    assert.equal(calls.length,1);
    assert.equal(calls[0][0],'/api/arrival/'+bucket);
  }
});
test('production batches only IST date and bucket into the dedicated tab, with no silent retry',async t=>{
  const original={...process.env}, prior=global.fetch;
  t.after(()=>{process.env=original;global.fetch=prior;});
  Object.assign(process.env,{VERCEL_ENV:'production',PODS_SHEET_ID:'isolated-test-sheet-id',
    PODS_GOOGLE_PROVIDER:'projects/123/locations/global/workloadIdentityPools/test/providers/test',
    PODS_GOOGLE_SERVICE_ACCOUNT:'test@pods.iam.gserviceaccount.com'});
  const writes=[];
  global.fetch=async (url,options)=>{
    const ok=body=>({ok:true,json:async()=>body});
    if(url.startsWith('https://sts.googleapis.com/')) return ok({access_token:'stub'});
    if(url.startsWith('https://iamcredentials.googleapis.com/')) return ok({accessToken:'stub'});
    assert.ok(url.endsWith('/isolated-test-sheet-id:batchUpdate'));
    const {requests}=JSON.parse(options.body);
    assert.equal(requests.length,1);
    const {sheetId,fields,rows}=requests[0].appendCells;
    assert.equal(sheetId,1585358490);
    assert.equal(fields,'userEnteredValue');
    writes.push({values:rows.map(({values})=>{
      assert.deepEqual(values.slice(0,9),Array(9).fill({}));
      return values.slice(9).map(v=>v.userEnteredValue.stringValue);
    })});
    return ok({replies:writes.length===1?[{}]:[]});
  };
  const submit=async name=>{
    let code;
    await handler({url:'/api/arrival/'+name,method:'POST',headers:{origin:'https://awaypods.com',host:'awaypods.com',
      'sec-fetch-site':'same-origin','x-vercel-oidc-token':'mock',cookie:'private',referer:'private'}},
      {setHeader(){},status(n){code=n;return this},end(){}});
    return code;
  };
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
  const items=['hiring_cost_v2','followups_v2','other','diagnostic','x_other','hiring_cost_v2'];
  assert.deepEqual(await Promise.all(items.map(submit)),items.map(()=>204));
  assert.deepEqual(writes,[{values:items.map(b=>[date,b])}]);
  assert.equal(await submit('other?private'),400);
  assert.equal(await submit('diagnostic'),503);
  assert.equal(writes.length,2);
});

test('no-referrer arrivals require a same-origin browser signal and matching route',async t=>{
  const env=process.env.VERCEL_ENV;
  process.env.VERCEL_ENV='preview';
  t.after(()=>{if(env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=env;});
  for (const [site,suffix,status] of [
    ['same-origin','',204],['same-origin','?bucket=diagnostic',204],
    ['same-origin','?bucket=other',400],['cross-site','',400],
    ['same-site','',400],[undefined,'',400]
  ]) {
    let result;
    await handler({method:'POST',url:'/api/arrival/diagnostic'+suffix,
      headers:{host:'awaypods.com',origin:'null','sec-fetch-site':site}},
      {setHeader(){},status(n){result=n;return this;},end(){}});
    assert.equal(result,status);
  }
});
