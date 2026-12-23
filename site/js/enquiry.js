(() => {
  'use strict';
  const pending = new WeakMap();
  const storageKey = 'pods-attribution-v2';
  const read = key => { try { return JSON.parse(sessionStorage.getItem(key) || '{}'); } catch { return {}; } };
  const write = (key, data) => { try { sessionStorage.setItem(key, JSON.stringify(data)); } catch {} };
  // Session-scoped campaign attribution; no enquiry fields are stored in the browser.
  const clickIds = new Set(['gclid','gbraid','wbraid','dclid','twclid','li_fat_id','fbclid','msclkid','rdt_cid','ttclid']);
  const isCampaignKey = key => /^utm_[a-z0-9_]{1,50}$/.test(key) || clickIds.has(key);
  const attributionKeys = new Set(['landing_page','cta_source','referrer']);
  const saved = read(storageKey);
  let attribution = {};
  function externalReferrer() {
    try { const url = new URL(document.referrer); return url.origin === location.origin || !/^https?:$/.test(url.protocol) ? '' : url.origin; } catch { return ''; }
  }
  for (const [key,value] of Object.entries(saved || {})) {
    if ((isCampaignKey(key) || attributionKeys.has(key)) && typeof value === 'string')
      attribution[key] = value.slice(0,key === 'landing_page' || key === 'referrer' ? 2000 : key === 'cta_source' ? 200 : 500);
  }
  const incoming = {};
  const params = new URLSearchParams(location.search);
  for (const [rawKey,value] of params) {
    const key = rawKey.toLowerCase();
    if (isCampaignKey(key) && value.trim() && Object.keys(incoming).length < 24) incoming[key] = value.trim().slice(0,500);
  }
  const savedCampaign = Object.keys(attribution).filter(isCampaignKey);
  const sameCampaign = savedCampaign.length === Object.keys(incoming).length && savedCampaign.every(key => attribution[key] === incoming[key]);
  // A genuinely new campaign starts a new attribution session. Internal CTA links
  // propagate the entire campaign, preventing attribution loss between / and /start.
  if (Object.keys(incoming).length && !sameCampaign) {
    attribution = {...incoming,landing_page:location.origin + location.pathname,referrer:externalReferrer()};
  }
  attribution.landing_page ||= location.origin + location.pathname;
  if (!Object.hasOwn(attribution,'referrer')) attribution.referrer = externalReferrer();
  const source = params.get('cta_source');
  if (source) attribution.cta_source = source.slice(0,200);
  write(storageKey,attribution);
  function setSource(source) {
    attribution.cta_source = String(source || 'direct').slice(0,200);
    write(storageKey,attribution);
  }
  const production = location.hostname === 'awaypods.com';
  const isQA = () => /^(qa|test|internal_qa|integration-check)$/i.test(attribution.utm_source || '') || /^qa(?:_|-)/i.test(attribution.utm_campaign || '');
  const pageName = () => location.pathname === '/' ? 'home' : /^\/start\/?$/.test(location.pathname) ? 'start' : /^\/contact\/?$/.test(location.pathname) ? 'contact' : 'other';
  // The data layer is in-page only. No vendor script or cookie is installed here.
  // A reviewed GTM/CMP setup must gate every advertising/analytics tag on consent,
  // production environment, and pods_is_qa=false. Never map form values to tags.
  function track(event,details={}) {
    const allowed = new Set(['pods_cta_click','pods_form_open','pods_form_start','pods_video_play','pods_scroll_depth','pods_lead_saved','pods_booking_click','pods_booking_confirmed']);
    if (!allowed.has(event)) return;
    const payload = {event,pods_page:pageName(),pods_environment:production?'production':'preview',pods_is_qa:isQA()};
    if (typeof details.eventId === 'string' && /^[0-9a-f-]{36}$/i.test(details.eventId)) payload.pods_event_id = details.eventId;
    if (typeof details.cta === 'string' && /^[a-z0-9_:-]{1,100}$/i.test(details.cta)) payload.pods_cta = details.cta;
    if (typeof details.video === 'string' && /^(nirvaan1|nirvaan2|uj)$/.test(details.video)) payload.pods_video = details.video;
    if ([25,50,75,100].includes(details.percent)) payload.pods_scroll_percent = details.percent;
    try {
      window.dispatchEvent(new CustomEvent('pods:measure', {detail:payload}));
    } catch (_) { /* Measurement cannot block lead delivery. */ }
  }
  const started = new WeakSet();
  document.addEventListener('input', event => {
    const form = event.target?.form;
    if (!form || !['podForm','lead-form','contact-form'].includes(form.id) && !form.hasAttribute('data-unified-form')) return;
    if (started.has(form)) return;
    started.add(form); track('pods_form_start');
  },true);
  // Capture before page-specific handlers. Navigation stays native.
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    const url = new URL(link.href,location.href);
    if (url.origin !== location.origin) return;
    const explicit = link.dataset.ctaSource || link.dataset.apCta || link.dataset.apSample;
    const targetForm = /^\/(start|contact)\/?$/.test(url.pathname) || ['#build','#enquire','#ap-start','#ap-form','#podForm'].includes(url.hash);
    if (explicit || targetForm) {
      setSource(explicit || `${location.pathname}:${link.closest('section')?.id || link.closest('header,footer')?.tagName.toLowerCase() || 'navigation'}:${link.textContent.trim()}`);
      track('pods_cta_click',{cta:explicit});
    }
    if (url.pathname !== location.pathname && /^\/(start\/?|contact\/?|)$/.test(url.pathname)) {
      for (const [key,value] of Object.entries(attribution)) if (isCampaignKey(key)) url.searchParams.set(key,value);
      if (attribution.cta_source) url.searchParams.set('cta_source',attribution.cta_source);
      link.href = url.href;
    }
  },true);
  const retry = 'We couldn’t send your enquiry. Your details are still here. Please try again.';
  function loadCal() {
    if (window.Cal) return window.Cal;
    // The loader drains the global and per-namespace queues when it arrives.
    function cal(...args) {
      if (args[0] === 'init' && typeof args[1] === 'string') {
        const name = args[1];
        if (!cal.ns[name]) {
          const api = (...command) => api.q.push(command);
          api.q = [];
          cal.ns[name] = api;
        }
        cal.ns[name].q.push(args);
        cal.q.push(['initNamespace', name]);
      } else cal.q.push(args);
    }
    cal.q = [];
    cal.ns = {};
    cal.loaded = true;
    cal.config = {forwardQueryParams:true};
    window.Cal = cal;
    const script = document.createElement('script');
    script.src = 'https://app.cal.com/embed/embed.js';
    script.async = true;
    document.head.appendChild(script);
    return cal;
  }

  function showBookingEmbed(container, anchor, url, attendee) {
    if (url.origin !== 'https://cal.com' || container.querySelector('[data-cal-booking]')) return;
    // The homepage has two independent enquiry forms and both can be used.
    const dialog = container.closest('dialog');
    const namespace = dialog ? 'exploratory-call' : 'exploratory-call-enquiry';
    const heading = dialog?.querySelector('.book-head h2') || container.querySelector('h3');
    const description = container.querySelector('p');
    if (dialog) container.querySelector('h3').hidden = true;
    heading.textContent = 'Schedule your call';
    description.textContent = 'Choose a time for your 30-minute call. Times are shown in your selected timezone.';
    container.classList.add('booking-view');
    anchor.className = 'booking-alternative';
    anchor.textContent = 'Open in Cal.com';
    anchor.setAttribute('aria-label', 'Open in Cal.com (new tab)');

    // Keep the public fallback href free of personal details for outbound analytics.
    if (attendee) {
      anchor.addEventListener('click', event => {
        if (event.defaultPrevented) return;
        event.preventDefault();
        const bookingUrl = new URL(url);
        bookingUrl.searchParams.set('name', attendee.name);
        bookingUrl.searchParams.set('email', attendee.email);
        window.open(bookingUrl.href, '_blank', 'noopener,noreferrer');
      });
    }

    const mount = document.createElement('div');
    mount.dataset.calBooking = '';
    mount.id = 'my-cal-inline-' + namespace;
    const status = document.createElement('p');
    status.className = 'booking-status';
    status.setAttribute('role', 'status');
    status.textContent = 'Loading available times…';
    anchor.before(status, mount);
    // Keep the fallback reachable ahead of any stalled third-party content.
    const slow = setTimeout(() => {
      status.textContent = 'Still loading. You can also choose a time directly on Cal.com.';
      mount.before(anchor);
    }, 8000);

    const cal = loadCal();
    cal('init', namespace, {origin:'https://app.cal.com'});
    const api = cal.ns[namespace];
    api('on', {action:'linkReady', callback:() => {
      clearTimeout(slow);
      status.hidden = true;
      mount.hidden = false;
      mount.after(anchor);
    }});
    api('on', {action:'linkFailed', callback:() => {
      clearTimeout(slow);
      mount.hidden = true;
      status.hidden = false;
      status.textContent = 'The calendar couldn’t load here. Open Cal.com to choose a time.';
    }});
    let confirmed = false;
    api('on', {action:'bookingSuccessfulV2', callback:() => {
      if (confirmed) return;
      confirmed = true;
      track('pods_booking_confirmed', {cta:'calendar'});
      heading.textContent = 'Booking details';
      description.hidden = true;
      anchor.hidden = true;
    }});
    api('inline', {
      elementOrSelector:'#' + mount.id,
      calLink:url.pathname.slice(1),
      config:{layout:'month_view', theme:'light', useSlotsViewOnSmallScreen:'true', ...attendee}
    });
    api('ui', {
      theme:'light', layout:'month_view', hideEventTypeDetails:false,
      cssVarsPerTheme:{light:{'cal-brand':'#075056', 'cal-brand-emphasis':'#053d42',
        'cal-brand-text':'#ffffff'}}
    });
  }
  function calendar(container, attendee) {
    const anchor = container.querySelector('[data-founder-calendar], [data-ap-calendar="success"]');
    const fallback = container.querySelector('[data-calendar-fallback], [data-ap-calendar-fallback]');
    let url;
    try { url = new URL(window.PODS_CONFIG?.founderCalendarUrl); } catch {}
    const valid = url?.protocol === 'https:' && !url.username && !url.password;
    if (anchor) {
      anchor.hidden = !valid;
      if (valid) {
        anchor.href = url.href; anchor.target = '_blank'; anchor.rel = 'noopener noreferrer';
        if (!container.hidden) showBookingEmbed(container,anchor,url,attendee);
        if (!anchor.dataset.bookingTrackingBound) {
          anchor.addEventListener('click', () => track('pods_booking_click',{cta:'calendar'}));
          anchor.dataset.bookingTrackingBound = 'true';
        }
      }
      else anchor.removeAttribute('href');
    }
    if (fallback) fallback.hidden = !!valid;
  }
  function bind(form, options = {}) {
    const button = form.querySelector('[type="submit"]');
    const status = options.status || form.querySelector('[data-form-status]');
    const success = options.success || form.parentElement.querySelector('[data-enquiry-success]');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled || !form.reportValidity()) return;
      button.disabled = true;
      form.setAttribute('aria-busy','true');
      status.hidden = false;
      status.className = 'form-status pending';
      status.textContent = 'Sending your enquiry…';
      try {
        const attendee = await send(form,typeof options.context === 'function' ? options.context() : options.context || {});
        status.className = 'form-status ok';
        status.textContent = 'Thanks. Your enquiry has been received.';
        if (success) { form.hidden = true; success.hidden = false; success.classList.add('ap-submitted'); calendar(success, attendee); success.focus(); }
        options.onSuccess?.();
      } catch (error) {
        status.className = 'form-status err';
        status.textContent = error.message;
        status.tabIndex = -1;
        status.focus();
      } finally { button.disabled = false; form.removeAttribute('aria-busy'); }
    });
  }
  async function send(form, context = {}) {
    const fields = Object.fromEntries(new FormData(form));
    // Ignore old hidden tracking inputs; the shared campaign state is authoritative.
    for (const key of Object.keys(fields)) if (isCampaignKey(key) || attributionKeys.has(key)) delete fields[key];
    const data = {...fields,...context,...attribution};
    for (const key of Object.keys(data)) if (typeof data[key] === 'string') data[key] = data[key].trim();
    data.name ||= [data.first_name,data.last_name].filter(Boolean).join(' ');
    if ((!(data.page === 'start' && data.role && !data.phone && !data.phone_country_code) && (!/^\+[1-9]\d{0,3}$/.test(data.phone_country_code || '') || !/^[0-9() .-]{6,25}$/.test(data.phone || ''))))
      throw new Error('Please enter a country code (such as +1) and a valid phone number.');

    if (!data.name || !data.brief || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || ''))
      throw new Error('Please enter your name, a valid work email and the work you need help with.');
    data.submission_page = location.origin + location.pathname;
    data.cta_source ||= 'direct';
    data.lead_source = data.cta_source;
    const snapshot = JSON.stringify(data);
    let state = pending.get(form);
    if (state?.snapshot !== snapshot) {
      state = {snapshot,id:crypto.randomUUID(),submittedAt:new Date().toISOString()};
      pending.set(form,state);
    }
    if (state.attendee) return state.attendee;
    if (state.inFlight) return state.inFlight;
    data.submission_id = state.id;
    data.submitted_at = state.submittedAt;
    state.inFlight = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(),20000);
      try {
        const response = await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:controller.signal});
        const result = await response.json();
        if (response.ok && result.ok === true && result.submission_id === state.id) {
          state.attendee = {name:data.name, email:data.email};
          track('pods_lead_saved',{eventId:state.id,cta:data.cta_source});
          return state.attendee;
        }
        throw new Error(result?.code === 'invalid' ? 'Please check your required fields and try again.' : retry);
      } catch (error) { throw new Error(error.message.startsWith('Please check') ? error.message : retry); }
      finally { clearTimeout(timer); state.inFlight = null; }
    })();
    return state.inFlight;
  }
  window.podsEnquiry = {send,bind,setSource,calendar,track,measurementEligible: () => production && !isQA()};
})();
