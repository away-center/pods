(() => {
  'use strict';
  if (!window.podsEnquiry?.measurementEligible()) return;

  const id = 'G-TRJXJJ0X13';
  const key = 'pods-measurement-v2';
  const oldKey = 'pods-analytics-consent';
  const pixel = 'rfutr';
  const query = new URLSearchParams(location.search);
  const page = new URL(location.pathname, location.origin);
  for (const field of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']) {
    const value = query.get(field);
    if (value && /^[a-z0-9 _.-]{1,100}$/i.test(value)) page.searchParams.set(field, value);
  }
  let referrer = '';
  try { referrer = new URL(document.referrer).origin; } catch { /* Direct visit. */ }

  // Same-origin rendering counter. Never send a raw URL, click ID or browser ID.
  if (/^\/start\/?$/.test(location.pathname) && !document.prerendering) {
    const x = /^(x|twitter)$/i.test(query.get('utm_source') || '');
    const ad = query.get('utm_content');
    const bucket = query.get('utm_term') === 'diagnostic_dec23' ? 'diagnostic' : !x ? 'other' : ['followups_v2','hiring_cost_v2'].includes(ad) ? ad : 'x_other';
    fetch('/api/arrival/' + bucket, {
      method:'POST', credentials:'omit', mode:'same-origin', referrerPolicy:'no-referrer',
      cache:'no-store', keepalive:true
    }).catch(() => {});
  }

  const read = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (typeof saved?.analytics === 'boolean' && typeof saved?.ads === 'boolean') return saved;
      // An earlier analytics choice never gives permission for advertising.
      const old = localStorage.getItem(oldKey);
      if (old === 'denied' || old === 'granted') return {analytics:old === 'granted',ads:false};
    } catch { /* Preference unavailable. */ }
    return null;
  };
  let choice = read();
  const layer = window.dataLayer = window.dataLayer || [];
  function google() { layer.push(arguments); }
  // Basic Consent Mode. No Google request for an undecided or declined visitor.
  google('consent', 'default', {analytics_storage:'denied', ad_storage:'denied',
    ad_user_data:'denied', ad_personalization:'denied'});
  google('set', 'ads_data_redaction', true);
  function script(url) {
    const node = document.createElement('script');
    node.async = true;
    node.referrerPolicy = 'origin';
    node.src = url;
    document.head.append(node);
  }
  let gaLoaded = false, xLoaded = false;
  function clearCookies(names) {
    for (const name of names) {
      for (const domain of ['', ';Domain=awaypods.com']) {
        document.cookie = name + '=;Max-Age=0;Path=/' + domain;
      }
    }
  }
  function apply() {
    const analytics = !!choice?.analytics;
    window['ga-disable-' + id] = !analytics;
    google('consent', 'update', {analytics_storage:analytics ? 'granted' : 'denied'});
    if (analytics && !gaLoaded) {
      // The previous GTM container includes an unconditional X tag. Load each vendor separately.
      gaLoaded = true;
      google('js', new Date());
      google('config', id, {page_location:page.href, page_referrer:referrer,
        allow_google_signals:false, allow_ad_personalization_signals:false, send_page_view:true});
      script('https://www.googletagmanager.com/gtag/js?id=' + id);
    } else if (!analytics) clearCookies(['_ga', '_ga_TRJXJJ0X13']);
    if (choice?.ads && !xLoaded) {
      xLoaded = true;
      const twq = window.twq = function() {
        if (twq.exe) twq.exe.apply(twq, arguments);
        else twq.queue.push(arguments);
      };
      twq.version = '1.1';
      twq.queue = [];
      twq('config', pixel);
      script('https://static.ads-twitter.com/uwt.js');
    } else if (!choice?.ads) {
      clearCookies(['_twitter_sess','_twclid','_twpid','_twitter_ads_id']);
      if (xLoaded) location.reload();
    }
  }

  const names = {pods_cta_click:'pods_cta_click', pods_form_open:'pods_form_open',
    pods_form_start:'pods_form_start', pods_lead_saved:'generate_lead',
    pods_booking_click:'pods_booking_click', pods_booking_confirmed:'booked_call'};
  window.addEventListener('pods:measure', ({detail}) => {
    if (!choice?.analytics || !Object.hasOwn(names, detail?.event)) return;
    const params = {send_to:id, page_location:page.href, pods_page:detail.pods_page};
    if (detail.pods_cta) params.pods_cta = detail.pods_cta;
    google('event', names[detail.event], params);
  });

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'pods-analytics-settings';
  settings.textContent = 'Analytics settings';
  const footer = document.querySelector('footer a[href="/privacy-policy/"]')?.closest('li');
  if (footer) {
    const item = document.createElement('li');
    item.append(settings);
    footer.after(item);
  } else (document.querySelector('footer') || document.body).append(settings);

  const panel = document.createElement('section');
  panel.className = 'pods-analytics-panel';
  panel.setAttribute('aria-label','Privacy choices');
  panel.innerHTML = '<p><strong>Your privacy choices</strong></p>' +
    '<p>Choose how we measure visits. You can change this in the footer. <a href="/privacy-policy/">Privacy policy</a></p>' +
    '<label><input type="checkbox" name="analytics"> Google Analytics for visits and bookings</label>' +
    '<label><input type="checkbox" name="ads"> X pixel for ad measurement</label>' +
    '<div><button type="button" value="save">Save choices</button><button type="button" value="decline">Decline all</button></div>';
  document.body.append(panel);
  const gaBox = panel.querySelector('[name=analytics]');
  const xBox = panel.querySelector('[name=ads]');
  function sync() {
    gaBox.checked = !!choice?.analytics;
    xBox.checked = !!choice?.ads;
    panel.hidden = !!choice;
  }
  sync();
  settings.addEventListener('click', () => {
    panel.hidden = false;
    gaBox.focus();
  });
  panel.addEventListener('click', event => {
    const action = event.target.closest('button')?.value;
    if (!['save','decline'].includes(action)) return;
    choice = {analytics:action === 'save' && gaBox.checked, ads:action === 'save' && xBox.checked};
    try {
      localStorage.setItem(key, JSON.stringify(choice));
      localStorage.removeItem(oldKey);
    } catch { /* Session only. */ }
    sync();
    apply();
    settings.focus({preventScroll:true});
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    choice = read();
    sync();
    apply();
  });
  apply();
})();
