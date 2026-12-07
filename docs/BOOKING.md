# Away Pods meeting booking

## Build prompt

> Build a booking flow in the existing Away Pods website for leads who want a 30-minute inquiry or exploratory call. Add a shareable `/book/` link and advance website leads to scheduling after their enquiry is saved. Let leads browse a combined calendar or choose a named host, then confirm a time in their own time zone. Use Cal.com event types backed by two or three team members’ Google Calendars, starting with Udbhav Jalan. Preserve the existing lead delivery and campaign attribution. Match the Away Pods wordmark, teal and off-white palette, and typography. Use a responsive calendar with accessible controls. Verify booked and busy slots, the 30-minute duration, one confirmation per successful request, and a clear recovery path when a slot is taken or a provider response is uncertain. Demonstrate the flow in preview with sample slots. Activate live bookings after the real host event types and authorization are available.

## Google Calendar and Cal.com

1. In each host’s Cal.com account, connect their Google Calendar. Add all calendars that should block time under conflict checks. Choose the host’s calendar to receive new bookings.
2. Add a single-host, 30-minute event for each person. Use Google Meet as the location and set their working hours, booking window, and minimum notice. Use a regular event without seats, recurrence, or additional required questions. Set up individual child events under a Cal.com managed team event or single-host team events if the team needs shared booking access. Cal.com sends the invitation and provides rescheduling and cancellation.
3. Record the numeric event type ID for each host. For a managed event, use each assigned host’s child event ID. Verify the event ID shows slots for that host and that the team can see a sample booking in Cal.com.

See [Google Calendar conflict setup](https://cal.supportpages.io/calendars-integrations/how-to-connect-google-calendar-to-cal-com), [managed events](https://cal.com/help/event-types/managed-events), [Slots API](https://cal.com/docs/api-reference/v2/slots/get-available-time-slots-for-an-event-type) and [Bookings API](https://cal.com/docs/api-reference/v2/bookings/create-a-booking).

## Vercel setup

Set the following variables on the Pods Vercel project for **Production**.

| Variable | Value |
| --- | --- |
| `PODS_CAL_HOSTS` | JSON array of hosts. Each `id` is an Away Pods slug. Each `eventTypeId` is a different Cal.com event ID. |
| `PODS_CAL_API_KEY` | Cal.com key with access to check availability for the configured event types. Keep it server-side. |
| `PODS_BOOKING_SECRET` | New random secret of at least 32 characters. Use it only for signing short-lived booking receipts. |

Example host configuration with placeholder event IDs and a placeholder second host.

```json
[
  {"id":"udbhav","name":"Udbhav Jalan","role":"Founder","eventTypeId":111111},
  {"id":"team-host","name":"Second host name","role":"Away Pods team","eventTypeId":222222}
]
```

Production uses the existing enquiry endpoint and signature. The booking endpoint receives a signed receipt only after the lead is recorded. The corresponding Cal.com booking includes the opaque `pods_submission_id` metadata field for reconciliation. The analytics event `pods_booking_confirmed` fires for an accepted live booking. The standalone link is `https://pods.away.center/book/`. A WhatsApp link can use `?cta_source=whatsapp`.

The Vercel preview and local preview use sample slots. Test the full enquiry-to-booking flow locally with `npm run preview`. The local Sheet double and booking demo do not send external invites. On Vercel preview, the standalone route works with sample slots and the existing landing forms use their existing preview enquiry configuration.

Before sharing the live link, verify both hosts’ real availability. Add a busy event to one test calendar and check that it blocks the corresponding slot. Book one test call and verify the selected host’s calendar, the lead’s calendar invitation, the Google Meet link, and the shared bookings view. Confirm the existing lead and its booking carry matching submission IDs.
