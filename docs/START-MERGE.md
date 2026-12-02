# Start merge preview — launch checklist
- Separate branch; do not merge to main until owner approves.
- Deploy the updated integrations/google-sheets/Code.gs into the existing TEST Apps Script deployment before testing optional phone. The API and existing sheet columns are unchanged; role, cta_id and click IDs are stored in details_json. The currently deployed Apps Script may still reject missing phone. No credentials in Git.
- GA4, Clarity, Ads conversion, Search Console verification and booking calendar are unconfigured; keep analytics off pending final privacy notice and consent configuration.
- Real workspace photos: source images supplied in reference, external download unavailable here. Add optimized local assets to /assets/space/ and replace the visible preview-only pending panel.
- Tools are text chips pending verified local Simple Icons (CC0).
- AI rep demo and case studies disabled; real pods OS screens and floor manager hidden; three additional India stats hidden. Confirm case-study/name permission, data safety wording, geography/contract availability, review score and review link, pricing, savings, competitor price and GCC statistics against authoritative sources before publishing.
- Verify all 3 configured video players in preview; UJ mobile uses Aman's portrait source when configured.
- Browser checks at 375/768/1280, Lighthouse and test lead acknowledgement remain required.
- No contact email was present in inspected contact/legal pages; error uses existing contact form.

## First-fold refinement
- Hero, compact explainer, earlier workspace proof, task-first role labels, moss jobs section and reordered content. Role API values and booking flow unchanged.
- Photos pending: use verified public Bangalore centre link rather than stock photos or CDN hotlinks. The centre website states 4.9; verify the current rating directly on Google before ads. Member names withheld pending permission.
- Interactive pricing calculator and real product screenshots remain subsequent iterations.

## Viewport video playback
- On `/start/` only, a video starts muted when at least 50% visible, pauses below 20%, and resumes at its existing playback position when it returns to view. Only one plays at a time. A manually paused video stays paused until manually played. Audio requires manual unmute. Respects reduced-motion preferences; pauses in hidden tabs and while the booking modal is open. Homepage remains click-to-play. Existing posters, MP4 sources and mobile portrait selection retained.
- Controller checked with simulated viewport, media, tab, reduced-motion and modal events; real-device playback remains to be verified.

## Asset and responsive refinement
- Build copies the two Koramangala photographs from the supplied reference into same-origin /assets/space/; failed downloads hide the affected photos rather than show broken images. Verify actual bytes in the deployment.
- Four supplied WebP poster URLs apply only to /start, with mobile UJ portrait selected below 700px. Autoplay remains unchanged.
- Local software mark references, responsive photo gallery, compact header, full mobile input font size and sticky modal header. Real pods OS screenshots remain pending. Hosted UI and live Apps Script still require verification.

## Preview recovery
- Restored the prior static Vercel configuration after the build with custom photo-download command failed. The exact cause of the failed build is not established; asset preparation is now an optional manual step (scripts/prepare-start-assets.cjs).
- The photo gallery is withheld until the actual local files are committed and verified. No hotlinks or broken image requests. The workspace proof and tour CTA remain.
- Fixed two incorrect single-element DOM selectors in the new image-fallback setup that could otherwise prevent the booking dialog and pods OS tabs from initializing. Retained 14 local software icons, the four new poster URLs and scoped viewport autoplay. No production changes.

## Dec 1 meeting reconciliation
- Fixed the CTA hover conflict (shared !important ink text + local black background) by returning to Away dune/ink hover, with touch and keyboard states.
- Replaced the inherited homepage .os layout with a namespaced, responsive daily-update mock; still illustrative. Admin/client/talent screenshots remain hidden until supplied.
- Restored Why use away Pods before the nine jobs; restored 'One hire to any number'; named the three workspace members as discussed (not testimonials; confirm publicity permission before production).
- Added verified India evidence: Zinnov–Nasscom FY2026 GCC data, UN median age, Ministry of Education AISHE enrolment, World Bank GDP per capita 2022–25 and high-income comparison, plus publicly sourced Target enterprise example. Deel $599 checked 2 Dec 2026. Small and mid-market case studies, metropolitan English and urban middle-class evidence remain pending.
- Remaining launch dependencies: actual screenshots and photos, AI rep demo, final pricing/guarantee validation, security and legal claims, Apps Script existing sheet deployment, GA4/Clarity/Search Console IDs and final privacy/consent, live form test and browser visual QA. Client portal changes and VAT research are separate workstreams. Production release remains withheld.

## December 2 color and logo refinement
- Paper-led palette: off-white, very light Seashell-derived bands, Midnight Teal for the nine jobs section, Periwinkle confined to subtle tints and selected content, orange restricted to primary calls to action and savings emphasis. Existing brand fonts/tokens and CTA hover behavior preserved.
- Full-width 14-tool grid, representative brand colors; original multicolor Google/Slack Devicon marks stored locally. Notion stays black by brand design.
- Profound and Ollive actual vector shapes taken from their public official website headers; Mandrake Bio uses its official public symbol URL with fallback to the company name. These identify Bangalore workspace members, not Pods customers or endorsements. Confirm logo-use permission before production. No new case-study claim.
- Static code and asset checks only; rendered QA still pending. Preview only.

## Owner-provided Bangalore workspace photos
- Integrated the two exact public Vercel Blob PNG URLs supplied by the owner (Workspace Images BLR/7.png and 8.png) as a compact, responsive two-photo gallery inside the existing workspace section. No build download, new section or production deployment. Both link to the original at full size and have lazy loading and existing error fallbacks. Actual image bytes and rendered crop have not been independently inspected in this environment.

## EOR comparison logos
- Added official Deel, Rippling, Multiplier and existing away Pods brand marks to the same comparison column headers; no pricing or comparison rows changed. Compact brand strip above responsive mobile comparison cards. Rippling and Multiplier SVG shapes sourced from official website navigation and stored locally; Deel references the official CDN SVG with a text fallback. Away uses the existing local brand asset. Verify rendered sizes and remote Deel image before production; third-party logos are for identification, not endorsement.

## December 2 requested final edits
- Updated the savings qualification verbatim; removed the marked hero scale line and visible Deel source footnote (source retained in HTML comment and this note: https://www.deel.com/pricing/). Capitalized Pods OS consistently throughout visible /start copy.
- Replaced workspace photograph 2 and its full-size link with the owner-supplied ADE_AwayCentre_0019.jpg Blob URL; first photo unchanged.
- Converted seven role-selection buttons into informational rows, retained role names/descriptions/icons, and added one standard booking CTA beneath Nirvaan's second video (roles_book). Booking form role choices remain unchanged. CTA identifiers now total 11.
- Replaced the 14-logo grid with a continuously scrolling, single-row logo carousel; it pauses on hover, keyboard focus, manual pause and reduced-motion preference, with native touch scrolling and no duplicate screen-reader content. Carousel and replacement image need rendered browser verification.
- Preview only. No production or homepage changes.

## Four ways to begin / non-engineering scope
- Replaced the verbose roles list with the four approved service models, restored the old card-based presentation with the current color palette, and kept concrete role examples as non-clickable chips to the left of the second video. Existing standard CTA, role-selection form and scrolling tools remain.
- Removed engineering from the visible /start hero orbit, including cycling Engineer/QA/DevOps labels; substituted Finance Ops, Bookkeeping and Admin. Removed AutoCAD/Autodesk from the visible tool carousel to avoid implying an engineering offer (underlying asset retained). Homepage and production are untouched. Nano GCC uses 'India team', not 'India cell'.

## Editorial clean-up
- Applied a consistent spacing scale, hierarchy and a restrained Away palette: warm paper, subtle Seashell-derived sections, teal headings/one dark section, orange CTAs and small secondary accents. Reduced decorative borders, chips, captions and metadata emphasis; kept readable supporting copy.
- Removed duplicated workspace/role/tool captions, the decorative shortlist avatars in the nine-jobs section, and the redundant second hiring comparison table; retained the main EOR comparison, hiring timeline and illustrative candidate card. Removed repeated lead-in copy; kept all material commitments, pricing, savings qualification, four models, non-engineering role chips, photos, software carousel and FAQs. India references remain available in an expandable disclosure. Pods OS fictional-data disclaimer remains.
- All 11 existing booking CTA IDs, 3 video slots, 2 workspace photos, 13 software marks, 4 model cards and 9 role chips preserved. No shared styles, homepage, backend or production changes. Static structural verification; real browser screenshots still need verification.
