const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const site = require('../site/config.json');
const fs = require('node:fs');
(async()=>{
  fs.mkdirSync('test-results',{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const base = 'http://127.0.0.1:' + (process.env.PORT || 4173);
  page.setDefaultTimeout(7000);
  // Keep form tests local, including calendar and analytics embeds.
  await context.route('https://**', route => route.abort());
  const routes = fs.readdirSync('site/pages', {recursive: true})
    .filter(file => path.basename(file) === 'page.json')
    .map(file => '/' + file.replace('page.json', '').split(path.sep).join('/'));
  const goto = route => page.goto(base + route, {waitUntil: 'domcontentloaded'});
  // Calling forEach on a single element interrupts homepage initialization.
  assert.doesNotMatch(fs.readFileSync('site/pages/away-pods.js','utf8'),
    /(^|[^$])\$\([^\n)]*\)\.forEach\s*\(/m,
    'Use $$() for iterable DOM selections in the main site script');
  const indexed = [];
  const assets = new Set();
  for (const route of routes) {
    await goto(route);
    const metadata = await page.evaluate(() => ({
      canonical: document.querySelector('link[rel=canonical]').href,
      socialUrl: document.querySelector('meta[property="og:url"]').content,
      robots: document.querySelector('meta[name=robots]').content,
      graph: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'],
      assets: Array.from(document.querySelectorAll('img[src], script[src], link[rel=stylesheet]'))
        .map(element => element.src || element.href).filter(url => url.startsWith(location.origin + '/')),
      h1: document.querySelectorAll('h1').length,
      missing: Array.from(document.querySelectorAll('a[href^="#"]')).filter(link =>
        link.hash && !document.getElementById(link.hash.slice(1))).map(link => link.hash),
      overflow: document.documentElement.scrollWidth > innerWidth + 1
    }));
    for (const asset of metadata.assets) assets.add(asset);
    assert.equal(metadata.h1, 1, route);
    assert.equal(metadata.canonical, site.origin + route);
    assert.equal(metadata.socialUrl, metadata.canonical);
    const webPage = metadata.graph.find(item => item['@id'] === metadata.canonical + '#webpage');
    assert.equal(webPage.url, metadata.canonical);
    assert.equal(webPage.isPartOf['@id'], site.origin + '/#website');
    if (route === '/') {
      const website = metadata.graph.find(item => item['@type'] === 'WebSite');
      assert.equal(website['@id'], webPage.isPartOf['@id']);
      assert.equal(website.name, site.name);
      assert.equal(website.url, metadata.canonical);
    }
    assert.deepEqual(metadata.missing, [], route);
    assert.equal(metadata.overflow, false, route);
    if (metadata.robots === 'index, follow') indexed.push(metadata.canonical);
    if (route === '/' || route === '/start/') {
      assert.ok((await page.locator('body').innerText()).includes(site.priceFrom));
    }
  }
  for (const asset of assets) assert.ok((await page.request.head(asset)).ok(), asset);
  const sitemap = await (await page.request.get(base + '/sitemap.xml')).text();
  const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
  assert.deepEqual(urls.sort(), indexed.sort());
  const getRows = async () => (await page.request.get(base + '/__preview/rows')).json();
  await goto('/?utm_source=qa&utm_campaign=preservation');
  await page.locator('.nav-cta a').click();
  const form = page.locator('#lead-form');
  const name = form.locator('[name=name]');
  const submit = form.locator('button[type=submit]');
  await submit.click();
  assert.equal(await name.getAttribute('aria-invalid'), 'true');
  await name.fill('QA Test');
  await form.locator('[name=email]').fill('qa@example.com');
  await form.locator('.chip').first().click();
  const rowsBefore = (await getRows()).length;
  await page.request.post(base + '/__preview/fail-next');
  const ids = [];
  page.on('request', request => {
    if (request.url() === base + '/api/enquiry') ids.push(request.postDataJSON().submission_id);
  });
  await submit.click();
  await form.locator('[role=alert]').waitFor();
  assert.equal(await name.inputValue(), 'QA Test');
  await submit.click();
  await page.locator('#book .booking-view').waitFor();
  assert.equal(ids.length, 2);
  assert.equal(ids[0], ids[1]);
  let rows = await getRows();
  assert.equal(rows.length, rowsBefore + 1);
  const row = rows.at(-1);
  assert.equal(row.utm_source, 'qa');
  assert.equal(row.landing_page, base + '/');
  assert.equal(row.cta_source, 'home-header');
  assert.equal(row.phone, '');
  await goto('/start/?cta_source=about-footer#ap-form');
  await name.waitFor();
  assert.equal(await form.locator('[name=cta_id]').inputValue(), 'about-footer');
  await name.fill('Campaign Test');
  await form.locator('[name=email]').fill('campaign@example.com');
  await form.locator('.chip').nth(1).click();
  await form.locator('select').selectOption('+971');
  await form.locator('[name=phone]').fill('555 123 456');
  await submit.click();
  await page.locator('#book .booking-view').waitFor();
  const campaign = (await getRows()).at(-1);
  assert.equal(campaign.cta_source, 'about-footer');
  assert.equal(campaign.utm_campaign, 'preservation');
  assert.equal(campaign.phone_country_code, '+971');
  assert.equal(campaign.role, 'Customer support');
  await goto('/contact/');await page.locator('#contact-name').fill('Contact Test');await page.locator('#contact-email').fill('contact@example.com');await page.locator('#contact-brief').fill('Workflow test');await page.locator('#contact-phone-code').fill('+44');await page.locator('#contact-phone').fill('207 123 4567');
  await page.evaluate(()=>{window.PODS_CONFIG={founderCalendarUrl:'https://calendar.example.test/founder'};podsEnquiry.calendar(document.querySelector('[data-enquiry-success]'));});
  await page.locator('button[type=submit]').click();await page.locator('[data-enquiry-success]:not([hidden])').waitFor();assert.equal(await page.locator('[data-founder-calendar]').getAttribute('href'),'https://calendar.example.test/founder');
  await goto('/');
  assert.equal(await page.locator('.nav-meta').count(),0);
  assert.ok((await page.locator('#osView').textContent()).includes('Role Card'),
    'WorkOS should initialize with Role Card content rather than a blank view');
  await page.locator('.tab[data-pod="creative"]').click();assert.ok((await page.locator('#podTitle').textContent()).includes('creative'));
  await page.locator('.rung').nth(1).click();assert.equal(await page.locator('.rung').nth(1).getAttribute('aria-selected'),'true');
  await page.locator('.os-nav').nth(1).click();assert.ok((await page.locator('#osView').textContent()).includes('Workflow Card'));
  await page.locator('.faq-q').nth(1).click();assert.equal(await page.locator('.faq-q').nth(1).getAttribute('aria-expanded'),'true');
  await page.locator('.fn[data-fn="creative"]').click();
  assert.ok(await page.locator('.pane[data-pane="2"].on').count(),'function selection advances to support type');
  assert.equal(await page.locator('#cfgNext').isVisible(),false,'no extra Continue on single-choice step 2');
  await page.locator('.shape[data-shape="role"]').click();
  assert.ok(await page.locator('.pane[data-pane="3"].on').count(),'support type selection advances to roles');
  assert.equal(await page.locator('#cfgNext').isVisible(),true,'multi-choice role step keeps Continue');
  await page.locator('#roleList [data-a="+"]').first().click();assert.equal(await page.locator('#asmNum').textContent(),'1');
  await page.locator('#cfgNext').click();await page.locator('#cfgNext').click();await page.locator('#recCta').click();
  assert.ok((await page.locator('#recallText').textContent()).includes('Graphic Designer'));
  await page.locator('#c-local').fill('5000');await page.locator('#c-away').fill('2000');
  assert.ok((await page.locator('#outDelta').textContent()).includes('108,000'));
  await page.locator('#f-name').fill('Homepage Test');await page.locator('#f-email').fill('home@example.com');await page.locator('#f-brief').fill('Keep the configured pod');await page.locator('#f-phone-code').fill('+91');await page.locator('#f-phone').fill('9876543210');
  await page.locator('#formSubmit').click();await page.locator('[data-enquiry-success]:not([hidden])').waitFor();
  rows=await (await page.request.get(base+'/__preview/rows')).json();assert.ok(JSON.parse(rows.at(-1).pod_config).roles.includes('Graphic Designer'));
  await goto('/');assert.ok((await page.locator('#f-brief').getAttribute('placeholder')).includes('time-zone overlap'));
  await goto('/contact/');assert.ok((await page.locator('#contact-brief').getAttribute('placeholder')).includes('desired outcomes'));
  await goto('/');await page.screenshot({path:'test-results/home-desktop.png',fullPage:true});await page.screenshot({path:'test-results/hero-desktop.png'});
  for(const width of [320,375,390,768,1024]){
    await page.setViewportSize({width,height:900});
    for (const route of routes) {
      await goto(route);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, route + ' overflow at ' + width);
      if (route === '/' && await page.locator('[data-menu]').isVisible()) {
        await page.locator('[data-menu]').click();
        assert.equal(await page.locator('[data-menu]').getAttribute('aria-expanded'), 'true');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('[data-menu]').getAttribute('aria-expanded'), 'false');
      }
      if (route !== '/' && route !== '/start/') continue;
      const opener = page.locator(route === '/' ? '[data-cta-source="home-hero"]' : '[data-cta="hero_book"]');
      await opener.click();
      assert.ok(await name.evaluate(input => document.activeElement === input));
      const code = form.locator('select');
      await code.focus();
      await code.pressSequentially('+254');
      assert.equal(await code.inputValue(), '+254');
      assert.ok(await code.evaluate(el => el.clientWidth >= el.scrollWidth));
      assert.ok(await page.locator('#book').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      if (width === 375) await page.screenshot({path: route === '/' ? 'test-results/home-form.png' : 'test-results/start-form.png'});
      await page.keyboard.press('Escape');
      await page.locator('#book').waitFor({state:'hidden'});
      assert.ok(await opener.evaluate(el => document.activeElement === el));
    }
  }
  // Shared helper coalesces concurrent sends and remembers an acknowledged payload.
  await goto('/contact/');
  await page.locator('#contact-name').fill('Concurrent Test');await page.locator('#contact-email').fill('concurrent@example.com');await page.locator('#contact-brief').fill('Duplicate guard test');await page.locator('#contact-phone-code').fill('+1');await page.locator('#contact-phone').fill('415 555 0177');
  const beforeConcurrent=(await (await page.request.get(base+'/__preview/rows')).json()).length;
  await page.evaluate(async()=>{const form=document.querySelector('form');await Promise.all([podsEnquiry.send(form,{page:'contact'}),podsEnquiry.send(form,{page:'contact'})]);await podsEnquiry.send(form,{page:'contact'});});
  assert.equal((await (await page.request.get(base+'/__preview/rows')).json()).length,beforeConcurrent+1);
  await page.locator('#contact-name').fill('   ');await page.locator('button[type=submit]').click();await page.locator('[data-form-status].err').waitFor();
  assert.equal((await (await page.request.get(base+'/__preview/rows')).json()).length,beforeConcurrent+1);
  await page.evaluate(()=>{window.PODS_CONFIG={founderCalendarUrl:'javascript:alert(1)'};podsEnquiry.calendar(document.querySelector('[data-enquiry-success]'));});
  assert.equal(await page.locator('[data-founder-calendar]').getAttribute('href'),null);
  const blocked=await browser.newContext();await blocked.addInitScript(()=>{Object.defineProperty(window,'sessionStorage',{get(){throw new Error('unavailable');}});});
  const blockedPage=await blocked.newPage();blockedPage.on('pageerror',e=>errors.push(e.message));await blockedPage.goto(base+'/contact/');assert.equal(await blockedPage.evaluate(()=>typeof podsEnquiry.send),'function');await blocked.close();
  assert.deepEqual(errors,[]);await browser.close();console.log('Browser checks passed for', routes.length, 'pages at six widths, including SEO, attribution, retries and booking.');
})().catch(error=>{console.error(error);process.exit(1);});
