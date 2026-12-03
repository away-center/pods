# Campaign measurement and production release checklist

## Current website code
- `enquiry.js` captures UTMs and ad click IDs: gclid, gbraid, wbraid, dclid, twclid, li_fat_id, fbclid, msclkid, rdt_cid, ttclid. Values are session-scoped and forwarded on same-origin CTA navigation. The shared handler removes legacy hidden attribution inputs; no form contact data is stored in session storage.
- All forms share a single acknowledged-success event: `pods_lead_saved`. It fires only when the server responds with ok=true and the matching submission ID. Retries reuse the ID; repeated successful sends do not fire another event. The Sheet adapter stores these IDs under a lock and uses a new Enquiries v2 tab and separate QA Enquiries tab, preserving the legacy tab. The original 19 fields are followed by campaign click IDs, role, company, QA and environment columns; details_json retains the complete payload.
- Data-layer fields: event, pods_page, pods_environment, pods_is_qa, pods_event_id, optional pods_cta. Non-conversion events: pods_cta_click, pods_form_open, pods_form_start, pods_video_play, pods_scroll_depth. No name, email, phone, free-text brief, or raw click ID is pushed to the data layer.
- No third-party tags or tracking scripts are loaded by the new code. A reviewed consent-management solution, legal notice and actual GTM container must be configured before enabling vendor tags.

## GTM configuration (not yet installed)
Use one shared GTM container on both production pages. Require affirmative applicable consent before tags load (basic consent mode); every custom event conversion trigger requires hostname pods.away.center, event pods_lead_saved, pods_environment=production, pods_is_qa=false and the required consent. Disable automatic form-submission conversion triggers, data scraping, automatic advanced matching/user-provided data, and duplicate Google Ads conversion imports. Use pods_event_id as a deduplication ID where the vendor supports it. Never pass contact details to pixels. Test each destination in its diagnostic tool before activating campaigns.

| Destination | Event/action | Required verified account data |
|---|---|---|
| GA4 | generate_lead, key event | Measurement ID and correct property |
| Google Ads | Pods — Website Enquiry, primary lead; count One | Conversion ID and label; auto-tagging; conversion linker |
| X Ads | website Lead conversion | X Pixel ID and conversion event ID |
| LinkedIn Ads (later) | event-specific website conversion | Insight Tag partner ID and conversion ID |
| Meta Ads (later) | Lead standard event | Dataset/Pixel ID |
| Apollo email and LinkedIn outreach | UTM-tagged visits + Sheet submissions | Approved sequence links; no pixel needed for source attribution |

Use GTM Preview and each vendor diagnostics. Do not treat a CTA click, validation error, form open or page view as a lead. Do not turn on campaigns during tests. Exclude test/QA rows and test events from live marketing reports. For any QA test use a synthetic address and utm_source=qa&utm_medium=internal&utm_campaign=qa_launch; never reuse customer data.

## Example campaign URL taxonomy
Target: https://pods.away.center/start/
- Google Search: utm_source=google&utm_medium=cpc&utm_campaign=pods_us_search&utm_id={campaignid}&utm_term={keyword}&utm_content={creative}; enable auto-tagging.
- X: utm_source=x&utm_medium=paid_social&utm_campaign=pods_us_founders; assign utm_content per creative; preserve twclid.
- Apollo: utm_source=apollo&utm_medium=email&utm_campaign=pods_us_founders&utm_content=sequence_01_step_01
- LinkedIn outreach: utm_source=linkedin&utm_medium=outreach&utm_campaign=pods_us_founders
- LinkedIn Ads: utm_source=linkedin&utm_medium=paid_social&utm_campaign=pods_us_founders
- Meta: utm_source=meta&utm_medium=paid_social&utm_campaign=pods_us_founders
Use channel-specific campaign names/IDs; never put an email, name or phone number in a URL.

## Production gates
1. Confirm the existing lead spreadsheet. Create the two new intake tabs using setupIntake; never overwrite the legacy Enquiries tab.
2. Inspect Vercel Production variables PODS_ENQUIRY_ENDPOINT and PODS_ENQUIRY_SECRET (do not expose secrets). New code requires Apps Script acknowledgement of the exact submission ID; the original live endpoint may return only ok=true. Install Code.gs in a new standalone Apps Script project. Set SHEET_ID in Script Properties, run setupIntake as owner, authorize the requested Sheets access, and deploy a versioned web app executing as the owner with Anyone access. Copy the URL and the appropriate generated secret directly into the corresponding Vercel environments. Never reveal the secrets in logs or chat. Both environments may use the same endpoint but must use different secrets; the adapter selects the tab using the matched secret. Keep the legacy Apps Script deployment untouched. Preview uses separate PODS_TEST_ENQUIRY_ENDPOINT / PODS_TEST_ENQUIRY_SECRET.
3. Run an end-to-end preview test against the authorized test destination, verify one row and all attribution, including cross-page navigation. Check the real live endpoint before promotion; verify one QA row each for homepage and /start immediately after promotion. Roll back if either fails.
4. Confirm production branch main and custom domain; deploy approved commit without force. Check both live paths, mobile navigation, videos, OS screenshots and legal pages. Legal/terms are still drafts and founder-calendar URL is blank; resolve before paid campaigns.
5. Verify GTM/GA4/Google/X tags and consent in diagnostics; later LinkedIn/Meta. Do not buy traffic until the lead delivery and actual conversion receipt are confirmed.
