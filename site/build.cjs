const fs = require('node:fs');
const path = require('node:path');

const pages = path.join(__dirname, 'pages');
const output = path.join(__dirname, '..', 'dist');
const read = file => fs.readFileSync(file, 'utf8');
const partial = name => read(path.join(__dirname, 'partials', name + '.html')).trimEnd();

function escapeHTML(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function fill(template, values) {
  return template.replace(/{{(\w+)}}/g, (_, key) => {
    if (!Object.hasOwn(values, key)) throw Error('Unknown template field: ' + key);
    return escapeHTML(values[key]);
  });
}

function structuredData(site, page, url) {
  const home = site.origin + '/';
  const organization = {'@id': home + '#organization'};
  const service = {'@id': home + '#service'};
  const website = {'@id': home + '#website'};
  const graph = [];
  if (url === home) {
    graph.push({
      '@type': 'WebSite', ...website, name: site.name, url: home, publisher: organization
    }, {
      '@type': 'Organization', ...organization, name: site.name, url: home,
      email: 'hello@awaypods.com', logo: home + 'apple-touch-icon.png',
      parentOrganization: {'@type': 'Organization', name: 'away.center', url: 'https://www.away.center/'}
    }, {
      '@type': 'Service', ...service, name: 'Managed India teams', url: home,
      serviceType: 'Hiring, workspace and day-to-day operations for dedicated teams in Bangalore',
      provider: organization
    });
  }
  const type = page.type || 'WebPage';
  graph.push({
    '@type': type, '@id': url + '#webpage', url, name: page.title,
    description: page.description, publisher: organization, isPartOf: website,
    mainEntity: page.layout === 'home' || page.layout === 'start' ? service : undefined
  });
  return JSON.stringify({'@context': 'https://schema.org', '@graph': graph}).replaceAll('<', '\\u003c');
}

function renderPage(site, page, url, content, assets) {
  const home = page.layout === 'home';
  const start = page.layout === 'start';
  const landing = page.layout === 'landing';
  const sharedLayout = !home && !start;
  const head = fill(partial('head'), {
    ...site, ...page, url, robots: page.index ? 'index, follow' : 'noindex, follow',
    socialTitle: page.socialTitle || page.title,
    socialDescription: page.socialDescription || page.description
  });
  const styles = ['/away-pods.css', '/analytics.css', '/enhancements.css', ...assets.styles];
  const scripts = ['/enquiry.js', '/analytics.js'];
  if (sharedLayout) {
    content = `${partial('header')}
<main id="main" class="support-main">
${content}
</main>
${partial('footer')}`;
    if (content.includes('data-unified-form')) scripts.push('/contact.js');
    if (landing) content += '\n{{booking}}';
  } else {
    scripts.unshift('/hero.js');
  }
  scripts.push(...assets.scripts);
  if (home || start || landing) {
    if (!content.includes('{{booking}}')) throw Error(url + ' needs a booking dialog');
    const booking = fill(partial('booking'), {
      prefix: start ? '' : 'home-book-', dialogClass: start ? 'book' : 'home-book'
    });
    content = content.replace('{{booking}}', () => booking);
    if (!start) styles.push('/booking.css');
    scripts.push('/booking.js');
  }
  if (!sharedLayout) scripts.push('/enhancements.js');
  if (content.includes('<form')) scripts.unshift('/site-config.js');
  let bodyClass = '';
  if (sharedLayout) bodyClass = ' class="support-page"';
  if (home) bodyClass = ' class="pods-home"';
  const fonts = start ? `
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700&amp;display=swap">` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
${head}
  <script type="application/ld+json">${structuredData(site, page, url)}</script>${fonts}
  ${styles.map(file => `<link rel="stylesheet" href="${file}">`).join('\n  ')}
  ${scripts.map(file => `<script defer src="${file}"></script>`).join('\n  ')}
</head>
<body${bodyClass}>
${fill(content, {priceFrom: site.priceFrom})}
</body>
</html>
`;
}

// Page-local assets keep their route and filename. Shared files live at the site root.
function pageAssets(directory, route, files) {
  const assets = {styles: [], scripts: []};
  const folder = path.join(pages, directory);
  for (const name of fs.readdirSync(folder).sort()) {
    if (!/^[a-z0-9-]+\.(js|css)$/.test(name)) continue;
    const group = name.endsWith('.css') ? 'styles' : 'scripts';
    const target = path.join(directory, name);
    if (fs.existsSync(path.join(__dirname, group === 'styles' ? 'css' : 'js', target))) {
      throw Error('Page asset shadows a shared file: ' + target);
    }
    assets[group].push(route + name);
    files.set(target, read(path.join(folder, name)));
  }
  return assets;
}

function build() {
  const site = JSON.parse(read(path.join(__dirname, 'config.json')));
  const files = new Map();
  const urls = [];
  const titles = new Set();
  const descriptions = new Set();
  const sources = fs.readdirSync(pages, {recursive: true}).sort();
  for (const file of sources) {
    if (path.basename(file) === 'content.html' && !fs.existsSync(path.join(pages, path.dirname(file), 'page.json'))) {
      throw Error(file + ' needs a page.json');
    }
    if (path.basename(file) !== 'page.json') continue;
    const directory = path.dirname(file);
    const route = directory === '.' ? '/' : '/' + directory.split(path.sep).join('/') + '/';
    if (!/^\/(?:[a-z0-9-]+\/)*$/.test(route) || route.startsWith('/api/')) throw Error('Invalid page path: ' + route);
    const url = site.origin + route;
    const page = JSON.parse(read(path.join(pages, file)));
    const content = read(path.join(pages, directory, 'content.html')).trim();
    if (!page.title?.trim() || !page.description?.trim() || typeof page.index !== 'boolean') {
      throw Error(route + ' needs a title, description and boolean index setting');
    }
    if (page.layout && !['home', 'start', 'standard', 'landing'].includes(page.layout)) throw Error(route + ' has an unknown layout');
    for (const field of ['title', 'description', 'socialTitle', 'socialDescription']) {
      if (page[field]) page[field] = page[field].replaceAll('{{priceFrom}}', () => site.priceFrom);
    }
    if (page.index) {
      if (titles.has(page.title) || descriptions.has(page.description)) throw Error(route + ' duplicates a title or description');
      titles.add(page.title);
      descriptions.add(page.description);
      urls.push(url);
    }
    const assets = pageAssets(directory, route, files);
    const html = renderPage(site, page, url, content, assets);
    if ((html.match(/<h1\b/gi) || []).length !== 1) throw Error(route + ' needs one H1');
    if (/{{\w+}}/.test(html)) throw Error(route + ' has an unresolved template field');
    files.set(path.join(directory, 'index.html'), html);
  }
  if (!files.has('index.html')) throw Error('Missing homepage');
  files.set('robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${site.origin}/sitemap.xml\n`);
  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${escapeHTML(url)}</loc></url>`).join('\n')}
</urlset>
`);
  fs.rmSync(output, {recursive: true, force: true});
  for (const folder of ['static', 'css', 'js']) {
    fs.cpSync(path.join(__dirname, folder), output, {recursive: true});
  }
  fs.cpSync(path.join(__dirname, '..', 'assets'), path.join(output, 'assets'), {recursive: true});
  for (const [file, content] of files) {
    const target = path.join(output, file);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, content);
  }
  const count = sources.filter(file => path.basename(file) === 'page.json').length;
  console.log(`Built ${count} pages, ${urls.length} in sitemap.`);
}

if (require.main === module) build();
module.exports = {build, output};
