/* Homepage product gallery. Show existing illustrative demo if assets fail. */
(function(){
  const gallery=document.getElementById('home-os-screens');
  const fallback=document.querySelector('#workos .os-app');
  const fallbackNote=document.getElementById('home-os-fallback-note');
  if(!gallery||!fallback)return;
  const screens = [
    {src:'https://7d2sylb7vqedsnra.public.blob.vercel-storage.com/Pods%20OS%20Screenshots/pods-client-home.webp', alt:'Pods OS client dashboard showing completed tasks, approvals, recent activity and team coverage', caption:'Client dashboard — see progress, approvals and who is working.'},
    {src:'https://7d2sylb7vqedsnra.public.blob.vercel-storage.com/Pods%20OS%20Screenshots/pods-daily-tasks.webp', alt:'Pods OS daily task queue with assignees, status, due dates and selected task details', caption:'Daily tasks — track assignments, deadlines and progress.'},
    {src:'https://7d2sylb7vqedsnra.public.blob.vercel-storage.com/Pods%20OS%20Screenshots/pods-attendance-hours.webp', alt:'Pods OS attendance and hours showing time-zone overlap, team attendance and upcoming leave', caption:'Attendance & hours — see coverage, working hours and leave.'}
  ];
  const buttons=Array.from(gallery.querySelectorAll('[data-home-pd-screen]'));
  const image=document.getElementById('home-pd-visual-image');
  const link=document.getElementById('home-pd-visual-link');
  const caption=document.getElementById('home-pd-visual-caption');
  if(!image||!link||!caption||buttons.length!==screens.length)return;
  function show(index){
    const screen=screens[index];if(!screen)return;
    image.src=screen.src;image.alt=screen.alt;link.href=screen.src;
    caption.textContent=screen.caption;
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  }
  buttons.forEach((button,index)=>button.addEventListener('click',()=>show(index)));
  function load(){
    Promise.all(screens.map(screen=>new Promise((resolve,reject)=>{
      const preview=new Image();preview.onload=resolve;preview.onerror=reject;preview.src=screen.src;
    }))).then(()=>{
      show(0);fallback.hidden=true;if(fallbackNote)fallbackNote.hidden=true;gallery.hidden=false;
    }).catch(()=>{ /* No broken image UI if media host is unavailable. */ });
  }
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load();}
    },{rootMargin:'400px'});
    observer.observe(fallback);
  }else load();
})();


/* Keep long mobile comparison tables useful without a ten-card wall.
   Without JavaScript, every row remains readable. */
(function(){
  const table=document.getElementById('home-comparison-table');
  const toggle=document.querySelector('.home-compare-more');
  if(!table||!toggle)return;
  const narrow=matchMedia('(max-width: 1000px)');
  let expanded=false;
  function render(){
    toggle.hidden=!narrow.matches;
    table.classList.toggle('is-compact',narrow.matches&&!expanded);
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.replaceChildren(document.createTextNode(expanded?'Show fewer comparisons':'Show all 10 comparisons'));
    const marker=document.createElement('span');marker.setAttribute('aria-hidden','true');marker.textContent=expanded?'−':'+';toggle.append(marker);
  }
  toggle.addEventListener('click',()=>{
    expanded=!expanded;render();
    if(!expanded) table.scrollIntoView({block:'start',behavior:'auto'});
  });
  narrow.addEventListener?.('change',render);
  render();
})();

/* Mark the current section in navigation, without changing URL or history. */
(function(){
  const nav=document.getElementById('pods-navigation');
  if(!nav)return;
  const items=[...nav.querySelectorAll('a[href^="#"]:not([data-home-book])')].map(link=>({link,section:document.getElementById(link.hash.slice(1))})).filter(item=>item.section);
  let pending=false;
  function sync(){
    pending=false;let current=null;
    const offset=(document.getElementById('nav')?.offsetHeight||72)+48;
    for(const item of items){if(item.section.getBoundingClientRect().top<=offset)current=item;}
    for(const item of items){if(item===current)item.link.setAttribute('aria-current','location');else item.link.removeAttribute('aria-current');}
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(sync);}}
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);sync();
})();


/* Homepage booking uses the deployed short-form (start) schema, so phone
   remains optional without an Apps Script migration. The actual page is
   independently captured by submission_page, and the CTA identifies home. */
(function(){
 const dialog=document.getElementById('book');
 const form=dialog?.querySelector('#lead-form');
 if(!dialog||!form||typeof dialog.showModal!=='function'||!window.podsEnquiry)return;
 const q=selector=>dialog.querySelector(selector);
 const thanks=q('#home-book-thanks'),sub=q('.book-sub'),submit=q('[type="submit"]'),sendError=q('#home-book-send-error');
 let opener=null,busy=false,submitted=false;
 function clearError(key){q('#home-book-e-'+key).textContent='';if(key!=='role')form.elements[key]?.removeAttribute('aria-invalid');}
 function showError(key,message){q('#home-book-e-'+key).textContent=message;if(key!=='role')form.elements[key]?.setAttribute('aria-invalid','true');}
 function openBook(link){
   if(dialog.open)return;
   opener=link;
   const id=link.dataset.ctaSource||'home-header';
   if(!submitted&&!busy){form.elements.cta_id.value=id;window.podsEnquiry.setSource(id);}
   // Close the mobile menu before opening the modal and stop any playing media.
   const menu=document.querySelector('[data-menu]');
   if(menu?.getAttribute('aria-expanded')==='true'){menu.setAttribute('aria-expanded','false');document.getElementById('pods-navigation')?.classList.remove('is-open');}
   document.querySelectorAll('video[data-pods-video]').forEach(v=>{if(!v.paused)v.pause();});
   dialog.showModal();document.body.classList.add('home-book-open');
   window.podsEnquiry.track('pods_form_open',{cta:id});
   (submitted?thanks:form.elements.name).focus({preventScroll:true});
 }
 document.querySelectorAll('[data-home-book]').forEach(link=>link.addEventListener('click',e=>{
   if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();openBook(link);
 }));
 q('[data-close-book]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{
   document.body.classList.remove('home-book-open');
   if(opener?.getClientRects().length)opener.focus({preventScroll:true});
   else document.querySelector('[data-menu]')?.focus({preventScroll:true});
 });
 dialog.addEventListener('click',e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 });
 for(const key of ['name','email','phone'])form.elements[key].addEventListener('input',()=>clearError(key));
 form.elements.phone_country_code.addEventListener('change',()=>clearError('phone'));
 form.querySelectorAll('input[name=role]').forEach(r=>r.addEventListener('change',()=>clearError('role')));
 form.addEventListener('submit',async e=>{
   e.preventDefault();if(busy||submitted)return;sendError.hidden=true;
   const name=form.elements.name.value.trim(),email=form.elements.email.value.trim(),role=form.querySelector('input[name=role]:checked'),phone=form.elements.phone.value.trim(),code=form.elements.phone_country_code.value;
   let firstBad=null;
   if(!name){showError('name','Please tell us your name.');firstBad=form.elements.name;}
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){showError('email','Please enter your work email, like name@company.com.');firstBad||=form.elements.email;}
   if(!role){showError('role','Please pick a role, or choose "Build your own role".');firstBad||=form.querySelector('input[name=role]');}
   if((phone||code)&&(!/^\+[1-9]\d{0,3}$/.test(code)||!/^[0-9() .-]{6,25}$/.test(phone))){showError('phone','Please enter a valid country code and phone number, or leave both blank.');firstBad||=form.elements.phone;}
   if(firstBad){firstBad.focus();return;}
   const first=name.split(/\s+/)[0],note=form.elements.note.value.trim(),brief=role.value+(note?'\n'+note:'');
   busy=true;submit.disabled=true;form.setAttribute('aria-busy','true');
   try{
     const attendee = await window.podsEnquiry.send(form,{page:'start',first_name:first,last_name:name.slice(first.length).trim(),brief,additional_information:note});
     submitted=true;q('#home-book-thanks-name').textContent=', '+first;form.hidden=true;sub.hidden=true;thanks.hidden=false;
     window.podsEnquiry.calendar(thanks, attendee);dialog.scrollTop=0;if(dialog.open)thanks.focus();
   }catch(_){sendError.hidden=false;sendError.tabIndex=-1;if(dialog.open)sendError.focus();}
   finally{busy=false;submit.disabled=false;form.removeAttribute('aria-busy');}
 });
})();
