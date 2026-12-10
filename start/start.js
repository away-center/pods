(() => {
'use strict';
// Launch configuration — analytics IDs remain empty until privacy/consent approval.
const PRICE_FROM = '$1,650';
const SHOW_AI_REP_DEMO = false;
const SHOW_CASE_STUDIES = false;
const $ = (q,root=document) => root.querySelector(q);
const $$ = (q,root=document) => Array.from(root.querySelectorAll(q));
$$('[data-price-from]').forEach(el=>el.textContent=PRICE_FROM);
// Local brand marks and same-origin workspace photos; graceful text fallback.
$$('[data-comparison-brand] img').forEach(img=>{
  const fallback=()=>{img.closest('[data-comparison-brand]').classList.add('logo-unavailable');};
  img.addEventListener('error',fallback,{once:true});
  if(img.complete&&!img.naturalWidth)fallback();
});
$$('.member-logo img').forEach(img=>{
  const fallback=()=>{img.hidden=true;img.closest('.member-logo').classList.add('logo-unavailable');};
  img.addEventListener('error',fallback,{once:true});
  if(img.complete&&!img.naturalWidth)fallback();
});

// Auto-scrolling software strip. Single accessible source list, one visual duplicate
// for a seamless loop. Native touch and keyboard scrolling remain available.
const toolsViewport=$('#tools-carousel'), toolsTrack=toolsViewport?.querySelector('.tools-track'), toolsOriginal=$('#tools-list'), toolsToggle=$('.tools-motion-toggle');
if(toolsViewport&&toolsTrack&&toolsOriginal&&toolsToggle){
  const copy=toolsOriginal.cloneNode(true);
  copy.removeAttribute('id');
  copy.classList.add('tools-copy');
  copy.setAttribute('aria-hidden','true');
  copy.querySelectorAll('img').forEach(img=>img.loading='eager');
  toolsTrack.append(copy);
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer=window.matchMedia('(hover: hover) and (pointer: fine)');
  const label=toolsToggle.querySelector('.tools-motion-label');
  const symbol=toolsToggle.querySelector('.tools-motion-symbol');
  let manuallyPaused=false,visible=!('IntersectionObserver' in window),pointerUntil=0,hovering=false,touching=false,position=0,lastTime=0,frame=0;
  function updateToggle(){
    toolsToggle.hidden=motion.matches;
    toolsToggle.setAttribute('aria-pressed',String(manuallyPaused));
    label.textContent=manuallyPaused?'Play':'Pause';
    symbol.textContent=manuallyPaused?'▶':'Ⅱ';
  }
  function canMove(now){
    return visible&&!document.hidden&&!motion.matches&&!manuallyPaused&&!hovering&&!touching&&!toolsViewport.matches(':focus-within')&&now>=pointerUntil;
  }
  function tick(now){
    frame=0;
    const elapsed=lastTime?Math.min(now-lastTime,50):0;
    lastTime=now;
    if(canMove(now)){
      const length=copy.offsetLeft-toolsOriginal.offsetLeft;
      if(length>0){
        if(Math.abs(toolsViewport.scrollLeft-position)>2)position=toolsViewport.scrollLeft;
        position=(position+elapsed*.04)%length;
        toolsViewport.scrollLeft=position;
      }
    }else position=toolsViewport.scrollLeft;
    if(visible&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(tick);
  }
  function sync(){
    updateToggle();
    if(frame)cancelAnimationFrame(frame);
    frame=0;lastTime=0;position=toolsViewport.scrollLeft;
    if(visible&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(tick);
  }
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();},{threshold:0}).observe(toolsViewport);
  toolsToggle.addEventListener('click',()=>{manuallyPaused=!manuallyPaused;sync();});
  toolsViewport.addEventListener('pointerenter',()=>{if(finePointer.matches)hovering=true;});
  toolsViewport.addEventListener('pointerleave',()=>{hovering=false;});
  toolsViewport.addEventListener('pointerdown',()=>{touching=true;pointerUntil=performance.now()+3500;});
  const endPointer=()=>{if(touching){touching=false;pointerUntil=performance.now()+2500;}};
  window.addEventListener('pointerup',endPointer,{passive:true});
  window.addEventListener('pointercancel',endPointer,{passive:true});
  toolsViewport.addEventListener('wheel',()=>{pointerUntil=performance.now()+2500;},{passive:true});
  toolsViewport.addEventListener('keydown',()=>{pointerUntil=performance.now()+2500;});
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener?.('change',()=>{toolsViewport.scrollLeft=0;sync();});
  sync();
}

$$('.tools-showcase .tool-list img').forEach(img=>{const hide=()=>{img.hidden=true;};img.addEventListener('error',hide,{once:true});if(img.complete&&!img.naturalWidth)hide();});
$$('[data-workspace-photo] img').forEach(img=>{const hide=()=>{const figure=img.closest('[data-workspace-photo]');figure.hidden=true;const group=figure.parentElement;if(!group.querySelector('[data-workspace-photo]:not([hidden])'))group.hidden=true;};img.addEventListener('error',hide,{once:true});if(img.complete&&!img.naturalWidth)hide();});
if(SHOW_CASE_STUDIES) $('#case-studies').hidden=false;
const aiDemo=$('#ai-rep-demo');
if(SHOW_AI_REP_DEMO){const btn=document.createElement('button');btn.type='button';btn.className='link-btn';btn.textContent='AI rep';btn.addEventListener('click',()=>aiDemo.showModal());$('#ai-rep-text').replaceWith(btn);}
$('[data-close-demo]').addEventListener('click',()=>aiDemo.close());
// Shared first-party event data layer. Vendor tags are managed separately via reviewed GTM/consent.
function track(event,params={}) {
 const names={cta_click:'pods_cta_click',form_open:'pods_form_open',video_play:'pods_video_play',scroll_depth:'pods_scroll_depth'};
 if(names[event]) window.podsEnquiry?.track(names[event],{cta:params.cta_id,video:params.video,percent:params.percent});
}
const dialog=$('#book'),form=$('#lead-form'),thanks=$('#thanks'),sub=$('.book-sub'),submit=$('[type=submit]',form),sendError=$('#send-error');
// All campaign fields and referrer are handled by the shared enquiry helper.
let opener=null,busy=false,submitted=false;
function clearError(key){$('#e-'+key).textContent='';if(key!=='role')form.elements[key]?.removeAttribute('aria-invalid');}
function showError(key,message){$('#e-'+key).textContent=message;if(key!=='role')form.elements[key]?.setAttribute('aria-invalid','true');}
function openBook(btn, source) {
 if (dialog.open) return;
 opener = btn || $('[data-cta=header_book]');
 if (btn) track('cta_click', {cta_id:source, section:btn.closest('section')?.id || 'header'});
 if (!submitted) {
  form.elements.cta_id.value = source.slice(0,100);
  window.podsEnquiry.setSource(source);
  if (btn?.dataset.role) {
   $('input[name=role]',form).forEach(r => { r.checked = r.value === btn.dataset.role; });
   clearError('role');
  }
 }
 dialog.showModal();
 document.body.classList.add('book-open');
 track('form_open', {cta_id:source});
 (submitted ? thanks : form.elements.name).focus();
}
$$('[data-open-book]').forEach(btn => btn.addEventListener('click', () => openBook(btn, btn.dataset.cta || 'header_book')));
$('[data-close-book]').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{document.body.classList.remove('book-open');opener?.focus({preventScroll:true});});
dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
for(const key of ['name','email','phone'])form.elements[key].addEventListener('input',()=>clearError(key));
form.elements.phone_country_code.addEventListener('change',()=>clearError('phone'));
$$('input[name=role]',form).forEach(r=>r.addEventListener('change',()=>clearError('role')));
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy||submitted)return;sendError.hidden=true;
 const name=form.elements.name.value.trim(),email=form.elements.email.value.trim(),role=$('input[name=role]:checked',form),phone=form.elements.phone.value.trim(),code=form.elements.phone_country_code.value;
 let firstBad=null;
 if(!name){showError('name','Please tell us your name.');firstBad=form.elements.name;}
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){showError('email','Please enter your work email, like name@company.com.');firstBad||=form.elements.email;}
 if(!role){showError('role','Please pick a role, or choose "Something else".');firstBad||=$('input[name=role]',form);}
 if((phone||code)&&(!/^\+[1-9]\d{0,3}$/.test(code)||!/^[0-9() .-]{6,25}$/.test(phone))){showError('phone','Please enter a valid country code and phone number, or leave both blank.');firstBad||=form.elements.phone;}
 if(firstBad){firstBad.focus();return;}
 const first=name.split(/\s+/)[0],note=form.elements.note.value.trim(),cta_id=form.elements.cta_id.value;
 const brief=role.value+(note?'\n'+note:'');
 busy=true;submit.disabled=true;form.setAttribute('aria-busy','true');
 try{
  const attendee = await window.podsEnquiry.send(form,{page:'start',first_name:first,last_name:name.slice(first.length).trim(),brief,additional_information:note});
  submitted=true;$('#thanks-name').textContent=', '+first;form.hidden=true;sub.hidden=true;thanks.hidden=false;
  window.podsEnquiry.calendar(thanks, attendee);
  // Conversion is emitted exactly once by podsEnquiry.send after the Sheet acknowledges the ID.
  dialog.scrollTop=0;if(dialog.open)thanks.focus();
 }catch(_){sendError.hidden=false;sendError.tabIndex=-1;if(dialog.open)sendError.focus();}
 finally{busy=false;submit.disabled=false;form.removeAttribute('aria-busy');}
});
if (['#ap-form','#ap-start'].includes(location.hash)) {
 const inboundSource = new URLSearchParams(location.search).get('cta_source')?.trim().slice(0,200);
 openBook(null, inboundSource || 'direct');
}
document.addEventListener('play',e=>{if(e.target.tagName==='VIDEO'){const video=e.target.closest('[data-pods-video-slot]')?.dataset.podsVideoSlot||e.target.getAttribute('aria-label')||'video';track('video_play',{video});}},true);
const milestones=new Set();function depth(){const total=document.documentElement.scrollHeight-window.innerHeight;if(total<=0)return;const pct=Math.min(100,Math.round(window.scrollY/total*100));for(const n of [25,50,75,100])if(pct>=n&&!milestones.has(n)){milestones.add(n);track('scroll_depth',{percent:n});}}
window.addEventListener('scroll',depth,{passive:true});
  var osData = {
    ops: { av: 'PS', name: 'Priya S.', role: 'Operations and admin', s1: '38', s2: '93%',
      done: ['18 orders invoiced and sent', '3 late deliveries chased, 2 ship today', 'Tracking sheet updated'],
      need: 'Should the Hartley quote include shipping?' },
    sup: { av: 'AM', name: 'Arjun M.', role: 'Customer support', s1: '212', s2: '96%',
      done: ['41 tickets answered', '2 new accounts set up and welcomed', 'Help article on refunds updated'],
      need: '3 tickets need your call on a refund' },
    sal: { av: 'MK', name: 'Meera K.', role: 'Sales support', s1: '64', s2: '91%',
      done: ['50 companies researched and added to HubSpot', '12 marked as a strong fit', 'Follow-up emails drafted'],
      need: 'Approve the 12 follow-up emails before they go out' },
    fdr: { av: 'RT', name: 'Rahul T.', role: "Founder's assistant", s1: '29', s2: '95%',
      done: ['Investor update drafted in Notion', '3 of 4 candidates replied', 'Thursday interviews booked'],
      need: 'Read the investor update before your 10am' }
  };
  var tabs = document.querySelectorAll('.pd-tabs [data-os]');
  function showRole(key) {
    var d = osData[key];
    if (!d) return;
    tabs.forEach(function (t) { t.setAttribute('aria-selected', t.getAttribute('data-os') === key ? 'true' : 'false'); t.tabIndex=t.getAttribute('data-os')===key?0:-1; });
    document.getElementById('os-av').textContent = d.av;
    document.getElementById('os-name').textContent = d.name;
    document.getElementById('os-role').textContent = d.role;
    document.getElementById('os-s1').textContent = d.s1;
    document.getElementById('os-s2').textContent = d.s2;
    document.getElementById('os-need').textContent = d.need;
    document.getElementById('os-example').setAttribute('aria-labelledby','os-tab-'+key); var list = document.getElementById('os-done');
    list.innerHTML = '';
    d.done.forEach(function (item) { var li = document.createElement('li'); li.textContent = item; list.appendChild(li); });
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { showRole(tab.getAttribute('data-os')); });
    tab.addEventListener('keydown', function (e) {
      if (!['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) return;
      e.preventDefault();
      var next = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length-1] : tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      showRole(next.getAttribute('data-os'));
    });
  });
showRole('ops');
})();

/* Only replace the existing demo once all three product assets are available. */
(function () {
  const gallery = document.getElementById('os-screens');
  const fallback = document.querySelector('#pods-os .pd-demo');
  if (!gallery || !fallback) return;
  const screens = [
    {src:'https://7d2sylb7vqedsnra.public.blob.vercel-storage.com/Pods%20OS%20Screenshots/pods-client-home.webp', alt:'Pods OS client dashboard showing completed tasks, approvals, recent activity and team coverage', caption:'Client dashboard — see progress, approvals and who is working.'},
    {src:'https://7d2sylb7vqedsnra.public.blob.vercel-storage.com/Pods%20OS%20Screenshots/pods-daily-tasks.webp', alt:'Pods OS daily task queue with assignees, status, due dates and selected task details', caption:'Daily tasks — track assignments, deadlines and progress.'},
    {src:'https://7d2sylb7vqedsnra.public.blob.vercel-storage.com/Pods%20OS%20Screenshots/pods-attendance-hours.webp', alt:'Pods OS attendance and hours showing time-zone overlap, team attendance and upcoming leave', caption:'Attendance & hours — see coverage, working hours and leave.'}
  ];
  const buttons = Array.from(gallery.querySelectorAll('[data-pd-screen]'));
  const image = document.getElementById('pd-visual-image');
  const link = document.getElementById('pd-visual-link');
  const caption = document.getElementById('pd-visual-caption');
  if (!image || !link || !caption) return;
  function show(index) {
    const screen = screens[index];
    if (!screen) return;
    image.src = screen.src;
    image.alt = screen.alt;
    link.href = screen.src;
    caption.textContent = screen.caption;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => show(index)));
  function load() {
    Promise.all(screens.map(screen => new Promise((resolve, reject) => {
      const preview = new Image();
      preview.onload = () => resolve();
      preview.onerror = reject;
      preview.src = screen.src;
    }))).then(() => {
      show(0);
      fallback.hidden = true;
      gallery.hidden = false;
    }).catch(() => { /* Keep the existing demo if assets are not available. */ });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load(); }
    }, {rootMargin:'400px'});
    observer.observe(fallback);
  } else { load(); }
})();

/* Heading-level navigation: account for actual sticky header height and
   avoid doubling the global html scroll-padding with a section margin. */
(function(){
 const page=document.getElementById('ap-page'),header=page?.querySelector('.ap-header'),nav=page?.querySelector('.start-nav');
 if(!page||!header||!nav)return;
 const links=[...nav.querySelectorAll('a[data-section]')];
 function offset(){return header.getBoundingClientRect().height+20;}
 function align(target,behavior='auto'){window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-offset()),behavior});}
 function targetFor(link){return document.getElementById(link.hash.slice(1));}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 links.forEach(link=>link.addEventListener('click',e=>{
   if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   const target=targetFor(link);if(!target)return;
   e.preventDefault();history.pushState(null,'',link.hash);target.focus({preventScroll:true});align(target,reduced.matches?'auto':'smooth');
 }));
 function sync(){let active=null;for(const link of links){const target=targetFor(link);if(target&&target.getBoundingClientRect().top<=offset()+30)active=link;}
   for(const link of links){if(link===active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');}}
 let pending=false;function schedule(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;sync();});}}
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
 function hashAlign(){const target=links.map(targetFor).find(el=>el&&'#'+el.id===location.hash);if(target)align(target);}
 window.addEventListener('hashchange',hashAlign);window.addEventListener('load',hashAlign,{once:true});sync();
})();
