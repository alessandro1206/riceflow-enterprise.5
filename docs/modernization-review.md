# RiceFlow Enterprise — modernization candidate

## What changed
- New responsive ERP shell, brand-led forest/ivory visual system, mobile-friendly navigation, command search (Ctrl/Cmd+K), visible save status and retry.
- Login redesigned around the existing Beras Busur harvest image; removed simulated operational records from the login, cash-flow chart and calendar. Existing routes and role navigation retained.
- Shared theme, larger small labels, focus indicators, reduced-motion support, improved form spacing and print CSS across existing modules.
- Tailwind compiled by Vite/PostCSS instead of loading executable CDN JavaScript at runtime.
- Lazy-loaded ERP modules and stable dashboard navigation callback to reduce unnecessary loads.
- Cloud read must complete before editing; snapshots saved only when changed. Saves serialized in the browser; revision headers and compare-and-swap SQL prevent stale snapshots replacing newer ones. Conflicts stop editing and require explicit reload. No persistent ERP state cache or simulated initial stock.
- Server rechecks account and role per authenticated request, requires token expiry, limits streamed request bodies, removes wildcard Vercel CORS pattern, prevents concurrent demotion of the last admin, adds no-store headers for API routes.
- Operational validation: missing/invalid delivery items, invalid weighing inputs, impossible production output, finance connection errors, and empty calendar handling. Error screen no longer exposes stack traces.

## Architecture and security audit
Severity is relative to production data integrity, based on source inspection, not penetration testing.

| Priority | Finding | Action / next step |
|---|---|---|
| Critical | Shared JSON snapshot was written on initial mount and after concurrent edits. | This branch adds a revision contract and transactional conditional writes. Verify two clients against a staging D1 database. |
| High | Token roles outlived role changes. | Current database role is used for authorization. |
| High | All roles can read and write the shared operational snapshot, including related fields outside their UI. | Remaining: define field-level data permissions, split snapshot into typed domain endpoints, enforce record-level authorization and append-only accounting entries. Do not treat the UI tab filter as a security boundary. |
| High | Production and trading operations write business snapshots and finance tables separately. | Remaining: use atomic domain transaction endpoints, idempotency keys and reconcile existing rows; do not blindly copy data or change financial formulas. |
| High | D1 projection tables are rebuilt for each snapshot change. | Guarded against stale revisions here; next stage replace full rebuild with normalized incremental operations, indexed keys and explicit migrations. |
| High | Weighbridge desktop and webhook are separate trust boundaries; replay and duplicate detection not fully established. | Review desktop IPC, camera credential storage, webhook idempotency, and authorization in staging; hardware is out of scope for this branch. |
| Medium | JWT remains browser-readable due to legacy architecture. | Remove CDN JS here; plan same-origin HttpOnly/Secure cookies + CSRF defenses, token rotation and revocation policy with coordinated rollout. |
| Medium | Broad frontend-origin pattern allowed unlisted Vercel deployments. | Now exact configured origins only. Add approved staging/production domains explicitly before rollout. |
| Medium | Finance reporting fetched full lists and could display fake trend data. | Remove fake data and stabilize fetch trigger; server-side aggregate endpoints and pagination remain future work. |
| Medium | Password login rate-limit counters and AI requests need concurrency/cost review. | Test burst behavior, rate-limit AI endpoints per account and apply monitoring. |
| Medium | Public repo contains configuration files and historical assets. | Verify no live credentials in history, rotate any exposed secrets; do not delete history automatically. |
| Medium | Backend has both Worker and legacy Python implementation. | Worker is documented production runtime. Confirm Python usage before decommissioning. |

## Validation
- Node 24 tests: mock worker D1 binding backed by in-memory SQLite. Tests cover current role enforcement, expired/deleted account JWT rejection, state revisions, stale/malformed snapshots, and exact CORS origin allowlist.
- Worker, Tailwind config and PostCSS config syntax checked.
- GitHub Actions successfully installed dependencies, passed `npm run check`, and completed `npm run build` on the initial modernization commits. The local environment could not install dependencies.
- Browser smoke checks are wired to use a mocked API, including role-aware navigation and initial cloud-load safety. Live Worker/D1 integration, manual visual/accessibility validation and desktop tests remain necessary.
- Existing real database was not accessed, modified, reset or migrated.

## Deployment contract — important
This branch changes the /api/state contract: GET sends X-RiceFlow-Revision, POST requires that header and replies with the new revision. Frontend deliberately refuses a legacy backend; old clients must reload when upgraded. Test frontend and worker together against a staging database; schedule a coordinated release, verify exact CORS origins and preserve/verify a D1 recovery point. No schema migration is required for these changes. Do not deploy the Worker alone to live users. If rollback is needed, restore both frontend and Worker together after verifying database compatibility.
