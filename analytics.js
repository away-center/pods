(() => {
  'use strict';
  if (!window.podsEnquiry?.measurementEligible()) return;

  const preferenceKey = 'pods-analytics-consent';
  const disableFlag = 'ga-disable-G-TRJXJJ0X13';
  const consent = {ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'};
  let choice;
  let loaded = false;
  try { choice = localStorage.getItem(preferenceKey); } catch { /* Use an in-memory choice. */ }

  function command() { window.podsMeasurement.push(arguments); }

  function enable() {
    window[disableFlag] = false;
    if (loaded) {
      command('consent', 'update', {...consent, analytics_storage: 'granted'});
      return;
    }
    loaded = true;
    window.podsMeasurement = [];
    command('consent', 'default', {...consent, analytics_storage: 'granted'});
    const page = new URL(location.pathname, location.origin);
    const query = new URLSearchParams(location.search);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
      const value = query.get(key);
      if (value && /^[a-z0-9 _.-]{1,100}$/i.test(value)) page.searchParams.set(key, value);
    }
    let referrer = '';
    try { referrer = new URL(document.referrer).origin; } catch { /* Direct visit. */ }
    command('set', {page_location: page.href, page_referrer: referrer,
      allow_google_signals: false, allow_ad_personalization_signals: false});
    window.podsMeasurement.push({'gtm.start': Date.now(), event: 'gtm.js'});
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'origin';
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-KQ4KN7HG&l=podsMeasurement';
    document.head.append(script);
  }

  function apply(value) {
    choice = value;
    if (choice === 'granted') return enable();
    window[disableFlag] = true;
    if (loaded) command('consent', 'update', {...consent, analytics_storage: 'denied'});
    for (const name of ['_ga', '_ga_TRJXJJ0X13']) {
      document.cookie = name + '=;Max-Age=0;Path=/';
      document.cookie = name + '=;Max-Age=0;Path=/;Domain=awaypods.com';
    }
  }

  const footerItem = document.querySelector('footer a[href="/privacy-policy/"]')?.closest('li');
  if (!footerItem) return;
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'pods-analytics-settings';
  settings.textContent = 'Analytics settings';
  const item = document.createElement('li');
  item.append(settings);
  footerItem.after(item);

  const panel = document.createElement('section');
  panel.className = 'pods-analytics-panel';
  panel.setAttribute('aria-label', 'Website analytics');
  panel.innerHTML = '<p>Can we use analytics cookies to count visits and enquiries? <a href="/privacy-policy/#website-analytics">Analytics details</a></p><div><button type="button" value="granted">Allow</button><button type="button" value="denied">Decline</button></div>';
  document.body.append(panel);
  panel.hidden = choice === 'granted' || choice === 'denied';
  settings.addEventListener('click', () => {
    panel.hidden = false;
    panel.querySelector('button').focus();
  });
  panel.addEventListener('click', event => {
    const value = event.target.closest('button')?.value;
    if (!['granted', 'denied'].includes(value)) return;
    try { localStorage.setItem(preferenceKey, value); } catch { /* Keep choice for this page. */ }
    apply(value);
    panel.hidden = true;
    settings.focus({preventScroll: true});
  });
  window.addEventListener('storage', event => {
    if (event.key !== preferenceKey && event.key !== null) return;
    apply(event.newValue === 'granted' ? 'granted' : 'denied');
    panel.hidden = event.newValue !== null;
  });
  window.addEventListener('pods:enquiry-saved', () => {
    if (choice === 'granted') window.podsMeasurement.push({event: 'pods_lead_saved'});
  });
  if (panel.hidden) apply(choice);
})();
