# Away Pods

Read [pods-site](.agents/skills/pods-site/SKILL.md) first, before planning or editing this repository. Then read the skill for the work at hand.

- [pods-landing-page](.agents/skills/pods-landing-page/SKILL.md) covers sections, styles, booking buttons, shared components and explicitly requested new pages.
- [pods-seo](.agents/skills/pods-seo/SKILL.md) covers metadata, URL changes, structured data, indexing and sitemap checks.

These are repository-local skills. Invoke them by name where supported, or open the linked Markdown files directly. Resolve project paths from the repository root. Keep this file and the relevant skill current when changing a source location or workflow.

## Scope

Keep the site in plain HTML, CSS and JavaScript with the existing Node build. During structural or metadata work preserve the approved copy, prices, design, links, tracking and published URLs. Change content, add routes or publish only when the user requests that work. Production releases use GitHub's `main` branch and its automatic deployment.

## Dropdown controls

When building or editing dropdowns, reuse the project's shared Select component. Keep the arrow, appearance reset, and reserved text padding owned by that component. For a custom arrow, vertically center it, inset it about 12px from the edge, reserve at least 40px for it, and render exactly one arrow. Preserve native keyboard behavior and accessible labels. Verify compact controls and long selected values. Fix recurring placement defects in the shared component before patching individual screens.
