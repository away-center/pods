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
test('counter logs fixed buckets only, rejects unknown values and cross-site requests',()=>{
  const output=[], save=console.info;
  try {
    console.info=s=>output.push(s);
    for (const [bucket,origin,status] of [['followups_v2','https://awaypods.com',204],['other','https://unknown.test',400],['private','https://awaypods.com',400]]){
      handler({method:'POST',headers:{origin,host:'awaypods.com'},url:'/api/arrival/'+bucket},{setHeader(){},status(n){assert.equal(n,status);return {end(){}}}});
    }
    assert.deepEqual(output.map(s=>JSON.parse(s)),[{metric:'pods_start_view',bucket:'followups_v2',count:1}]);
  } finally {console.info=save}
});
