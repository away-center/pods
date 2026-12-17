---
name: pods-site
description: Start here for work in the Away Pods repository. Locate the source for an existing page, trace shared dependencies, and choose checks for a site change.
---

# Away Pods project

Read the root `AGENTS.md` if invoked directly. Run `git status --short --branch` and inspect existing edits before touching shared files. Earlier launch notes under `docs/` describe previous versions. Check the current build and source files for paths and behavior.

## Where edits belong

The previous root HTML files are now generated from page folders. The site stays static. `site/build.cjs` combines the sources into `dist/`, recreating it on each build. Edit the sources and keep generated files out of Git.

| Work | Source |
| --- | --- |
| Homepage at `/` | `site/pages/content.html`, `page.json`, `home.css`, `home.js` and `away-pods.js` in the same folder |
| Campaign page at `/start/` | `site/pages/start/` contains its content, metadata, CSS and JS |
| Other routes | `site/pages/<path>/content.html` and the adjacent `page.json` |
| Shared HTML | `site/partials/` holds the head, standard header and footer, and booking dialog |
| Shared styling and behavior | `site/css/` and `site/js/` |
| Starting price, public origin, brand and social image | `site/config.json` |
| Calendar and videos | `site/js/site-config.js` |
| Public assets | `assets/` retains its URL prefix. Icons in `site/static/` publish at the root |
| Enquiries | `site/js/enquiry.js` sends to `api/enquiry.js`. Server helpers live in `lib/` |

For a section or CTA, follow [pods-landing-page](../pods-landing-page/SKILL.md). For metadata or indexing, follow [pods-seo](../pods-seo/SKILL.md). When a request names a single page, check how many pages consume a shared setting before changing it.

## Verify the change

- Run `npm run build` for site changes. Check generated paths, page count and sitemap against the requested scope. For structural work, compare the rendered body text, links, headings and form labels with the baseline.
- For browser checks, run `npm run preview` and then `npm run test:browser` in another terminal. The local preview at `http://127.0.0.1:4173` stores enquiries in memory. Set the same `PORT` in both commands if needed. Restart preview when editing the build script or server code.
- Run `npm test` for booking, enquiry or backend changes. The browser suite blocks external requests and checks the local handoff to the calendar.
- Review the diff and untracked files. If publication is requested, isolate the intended files and hunks, push through GitHub and check the deployment status for the exact commit.
