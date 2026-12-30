# Shared Google Calendar — RiceFlow logistics

## Model
- One private company calendar shared with a dedicated Google service account. No individual staff Google accounts required.
- When connected, Google is the authoritative store for synced calendar events. RiceFlow can create, edit and delete standard events from that calendar; events changed directly in Google are refreshed whenever the module is opened, the window regains focus, on demand, or every 30 seconds while visible.
- Editable common fields: title, all-day or timed schedule in Asia/Jakarta, description and location. Attendees, recurrence rules, Google-specific event types and notifications are not created/managed by RiceFlow; non-default types are read-only. Existing event fields not managed here are preserved on PATCH. Google invitations are not sent by this integration.
- Existing local RiceFlow entries remain local until explicitly published. Publishing only sends material, tonnage and day, not driver/vehicle/client details. The link registry prevents duplicate events and prevents linked records resurrecting after a Google-side deletion. Connected-calendar events typed by staff share the entered title, time, description and location with that calendar.
- Unconfigured or inaccessible Google connection never claims to be connected. Local calendar entries remain available (unlinked edits are restricted while a configured calendar cannot be reached). Google event edits use ETags; stale edits and deletes must be refreshed and retried.
- Admin, manager and kasir have the existing logistics permission; operator cannot use integration endpoints. Google credentials and tokens stay in the Worker. No user credentials are needed in the frontend.

## Configuration (required before live activation)
1. Create a dedicated non-public Google Calendar for company logistics. Do not use a personal calendar or enable public sharing.
2. In Google Cloud Console, enable Google Calendar API in an appropriate company-owned project. Create a service account and obtain a permitted service account key (if organizational key policy disallows this, use an approved organization credential mechanism instead). Avoid domain-wide delegation. 
3. In Google Calendar settings, share the dedicated calendar with the service account client email and grant "Make changes to events". Obtain the calendar ID from Integrate calendar settings.
4. In the **staging** Worker dashboard, add secrets `GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON` (the entire JSON service account key as a secret) and `GOOGLE_CALENDAR_ID`. Do not commit or paste keys in chat, source, browser variables or public repositories. Keep access tightly scoped and rotate keys if exposed.
5. Apply the additive SQL migration `worker/migrations/0001_google_calendar_links.sql` to the staging D1 database (or apply updated schema.sql in an empty staging DB). This creates only the calendar link table.
6. Deploy the modernization frontend and Worker together to staging, verify exact approved CORS origin, test Google-side create/edit/delete and RiceFlow-side changes on an isolated shared test calendar. Review access and Google event details before production rollout.
7. After staging acceptance, repeat the secrets/migration and coordinated deploy to production. No live secrets or database modifications are performed by this branch.

## Layout
- Phone (<768 px): bottom navigation, week strip, selected-day agenda, touch-friendly editor.
- Tablet (768–1199 px): compact left rail, week strip, selected-day agenda and week summary.
- Desktop (>=1200 px): full sidebar, month grid and day agenda, keyboard module search.
- Responsive design depends on available width, not user-agent detection.

## Validation
Tests use a mocked Google REST API and generated test key, not live calendar access. Google Calendar authorization, actual organization share policy and production CORS must be verified before activation.

Official references: https://developers.google.com/identity/protocols/oauth2/service-account and https://developers.google.com/workspace/calendar/api/v3/reference/events.
