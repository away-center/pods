# Away Pods pages

Coding agents start with [AGENTS.md](../AGENTS.md). The [landing page skill](../.agents/skills/pods-landing-page/SKILL.md) covers section placement, navigation and booking. The [SEO skill](../.agents/skills/pods-seo/SKILL.md) covers search settings.

Run `npm run preview` from the project root. It builds the site, watches the source files and serves the preview at http://127.0.0.1:4173. The preview stores test enquiries in memory. With that server running, use `npm run test:browser` for the page and form checks. Run `npm test` for the API tests.

## Edit an existing page

The homepage lives directly in `site/pages/`. The campaign page lives in `site/pages/start/`. Each folder holds `content.html`, `page.json` and its page-specific CSS and JavaScript. The build loads local stylesheets and deferred scripts in alphabetical order within each group. Use lowercase letters, digits and hyphens for filenames, such as `start.css`. Files map to the page's URL directory.

Shared markup lives in `site/partials/`. Shared styles and scripts live in `site/css/` and `site/js/` and publish at the site root. The build chooses them in `renderPage`. Keep page-only code beside its content so other pages can skip downloading it.

## Add a page

A folder under `site/pages/` sets the URL. For example, `site/pages/roles/customer-support/` becomes `/roles/customer-support/`. Add two files in that folder.

**page.json**

```json
{
  "layout": "landing",
  "title": "Hire Customer Support Staff in India | Away Pods",
  "description": "Explore the support tasks a dedicated team member can handle, how hiring works and what the monthly price covers.",
  "index": true
}
```

**content.html**

```html
<h1>Hire customer support staff in India</h1>
<p>Managed roles start from {{priceFrom}} per person per month.</p>
<a class="btn btn-primary" href="/start/#ap-form"
   data-open-book data-cta-source="customer-support-hero" aria-haspopup="dialog">
  Book a call
</a>
```

Write the role-specific content and link the page from a relevant existing page. Use one H1, a unique title and description, and a distinct CTA source for each booking link. Use root-relative links for site assets.

- `landing` includes the shared header, footer and booking dialog. Use `standard` or omit the layout for a page without the dialog.
- `home` and `start` load the custom sections and scripts for the existing two pages.
- `index: false` publishes a public page with a noindex directive and excludes it from the sitemap. Use this for campaign variants that should stay out of search.
- Social cards use the title and description by default. Optional overrides are `socialTitle`, `socialDescription`, `image` (absolute URL) and `imageAlt`.
- Edit `site/config.json` for the shared price, domain and social image. Use `{{priceFrom}}` in page copy or metadata. Calendar and video settings live in `site/js/site-config.js`.

## Build

`npm run build` writes static HTML, assets, robots.txt and sitemap.xml to `dist/`. Vercel runs this command on GitHub deployments. Edit the sources in `site/` and `assets/`. The build recreates `dist/` each time. The serverless enquiry endpoint lives in `api/` at the project root.
