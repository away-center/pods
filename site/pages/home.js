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
