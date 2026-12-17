---
name: pods-seo
description: Check or update Away Pods technical SEO in the static sources, including page metadata, structured data, social previews, canonical routes and sitemap membership.
---

# Technical SEO

Start with [pods-site](../pods-site/SKILL.md). For metadata-only requests, keep visible content and existing URLs intact.

## Sources and generated fields

- Edit `page.json` beside the affected `content.html`. Check the title, description and explicit boolean `index`. Social previews default to the title and description. Look for existing `socialTitle` and `socialDescription` overrides when updating either. Use an absolute image URL with matching `imageAlt` for a page-specific image.
- `site/config.json` supplies the production origin, name, default social image and shared price. `site/partials/head.html` emits the canonical link, robots directive and social tags. `site/build.cjs` derives URLs from directories and generates JSON-LD, robots.txt and the sitemap.
- Keep the homepage's WebSite, Organization and Service IDs consistent with the page references. Use the optional `type` field for a specific page type such as AboutPage or ContactPage. Keep structured data grounded in the approved service and page content.
- A page with `index: false` stays publicly accessible and receives `noindex, follow`. Its URL is excluded from the sitemap. Preserve existing decisions unless a change is requested.

## Verification

Run `npm run build` and inspect the corresponding `dist/` HTML, including the raw head before JavaScript. Check one H1, unique titles and descriptions on indexable pages, a single absolute canonical URL and matching Open Graph and JSON-LD URLs. Check social image URLs and alt text. Inspect `dist/sitemap.xml` and `dist/robots.txt` for production URLs. The local preview deliberately sends a noindex header for every route.

Run the browser checks in [pods-site](../pods-site/SKILL.md) after template or routing changes. Report any search engine indexing or ranking questions separately from what the generated files establish.
