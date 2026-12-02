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
