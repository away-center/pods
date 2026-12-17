---
name: pods-landing-page
description: Edit an Away Pods homepage or campaign section, reuse the booking dialog and attribution, or add a landing page when explicitly requested.
---

# Landing page changes

Start with [pods-site](../pods-site/SKILL.md) and the requested route's `page.json`. The homepage uses the `home` layout. The campaign page uses `start`. They own their navigation, main element and footer. The header and footer partials apply to `standard` and `landing` layouts.

## Add to an existing page

1. Find the surrounding section in `content.html` by heading or ID. Add the requested markup inside the existing main element. Put searchable copy in HTML. Reuse the nearby container, heading levels and responsive classes. Keep existing anchor IDs and CTA sources stable.
2. For a new navigation target on `/start/`, match the existing `.start-nav` convention. Link to a unique heading ID, give the heading `tabindex="-1"`, and keep the link's `data-section` unique. The page script handles focus, sticky-header offset and active state.
3. Put page-only styles and interactions beside that page's HTML. The build includes lowercase, hyphenated or numbered CSS and JS filenames in alphabetical order. Use a page-specific selector. Share a partial, style or script when multiple pages need the same behavior.
4. Use `{{priceFrom}}` for the common offer. Change `priceFrom` in `site/config.json` only when the requested price applies to the whole site. The calculator inputs represent separate example costs.
5. Check desktop and mobile layouts, keyboard navigation, existing jump links and the affected form. Use the local checks in [pods-site](../pods-site/SKILL.md).

## Booking and tracking

- On the homepage, follow the existing `data-home-book` link with `href="#podForm"`, `aria-haspopup="dialog"` and a unique `data-cta-source`. Links to the full configurator form can also use `#podForm` and have a distinct purpose.
- On `/start/`, use a button with `type="button"`, `data-open-book` and its own `data-cta`. Preserve inbound `#ap-form`, `#ap-start` and `cta_source` behavior. Use short identifiers made of letters, digits, hyphens and underscores.
- Both pages include `{{booking}}` once. Edit the shared dialog in `site/partials/booking.html` and its controller in `site/js/booking.js`. The homepage prefix prevents field IDs colliding with the separate full form.
- Keep the shared enquiry helper responsible for campaign attribution, retries and the saved-lead event. The short form uses `page: 'start'` on both routes. `submission_page` carries the actual URL. Show scheduling after the matching submission ID is acknowledged.

## When a new URL is explicitly requested

Follow the two-file example in [the page guide](../../../site/README.md). Use `landing` for a shared booking dialog or `standard` for a simple page. Both supply the main wrapper. Choose the indexing setting deliberately and apply [pods-seo](../pods-seo/SKILL.md).
