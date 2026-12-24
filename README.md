# Infaq Web

Staff sign-in, Dashboard and Donors for Ikhlas E Khidmat Charitable. Open `/login` for staff access, `/` for the Dashboard and `/donors` for the donor directory. Other navigation labels show the intended information architecture. They are marked unavailable until their screens are approved. Admin and Head staff can register donors. Changes to existing donors, financial entry and broadcasting remain deferred.

## Start locally

Use Node 24+ and npm. From Infaq-Web run `npm ci` on a clean checkout, then `npm run dev`. In Windows PowerShell use npm.cmd if needed. Open http://127.0.0.1:3000.

The current workspace has a private .env.development.local for this review. For a new checkout, copy .env.example to .env.development.local and choose the settings below.

### Phone and tablet review

Run `npm run dev:lan` instead of the loopback command to serve port 3010 on all IPv4 interfaces. Connect the devices to the same trusted local network. Open `http://<computer-LAN-IP>:3010` using the computer's active IPv4 address. The computer can still use `http://127.0.0.1:3010`. Restart after changing networks so the development origin list refreshes. Use sample data over HTTP and stop the LAN server when review is finished. No backend port needs to be exposed.

- `/` sends signed-out users to `/login` or resumes a signed-in session. With INFAQ_PREVIEW=true, a signed-out developer can open `/?preview=1` or choose **View sample dashboard** for the December 2026 example. Preview figures are isolated in src/features/dashboard/preview.ts. They are never a fallback when the API fails.
- INFAQ_PREVIEW=false hides the sample preview. Sign in with the registered 10-digit staff mobile number and password. Successful sign-in returns to `/` or `/donors` for a protected directory visit. The portal ignores external redirect targets.
- INFAQ_API_BASE_URL is the server-only URL including /v1, without /staff. The local example targets http://127.0.0.1:4000/v1. For disposable seeded data, start the sibling backend's dev:pglite script with PORT=4100 and point INFAQ_API_BASE_URL at http://127.0.0.1:4100/v1. Do not use seed accounts against a deployed database.
- Production requires an approved API URL and HTTPS for secure cookies. Build with `npm run build`, then `npm start`. The preview flag is ignored in production. No deployment is included.

## Review the Dashboard

Use the month control to compare December and November 2026. Change the chart to 6 months, 12 months, year to date or a custom range up to 12 months. The three presets use the last 12 months already loaded. Custom periods outside that window request a separate report. Month and filter changes keep the page visible. Charts respect reduced motion. Click a collector to review submitted, verified and outstanding cash. Search focuses on Dashboard metrics, funds and collectors. The bell opens operational alerts. View All expands the current results. The theme switch applies to the current view. The rail collapses on desktop and becomes a drawer on smaller screens.

Admin and Head use the organization view. Four summary cards, monthly progress, trends, fund totals and collector reconciliation cover the organization. The sidebar shows the pending Gallas count on Collections. Collector-only users get their own visits and the collections they recorded. Server functions verify identity before loading scoped data. Tokens stay in HTTP-only cookies. Request logging of server function arguments is disabled. API contracts, metric definitions and limitations are recorded in API_INTEGRATION_MATRIX.md and BACKEND_GAPS.md.

## Review Donors

Open `/donors?preview=1` when signed out and development preview is enabled. Examples and new sample records are temporary. The sample PIN is illustrative. In a staff session, Add Donor creates an actual record through the staff API. Give the temporary PIN privately to the donor before closing the confirmation. It is never persisted by the web client or added to CSV exports.

Use the sidebar or Dashboard shortcut. Search across records by name, primary or alternate mobile, Galla number or holder name. The server returns newest registrations first and supports active and inactive filters. Its cursor supplies the next page without a global count. Column sorting and CSV export apply only to the displayed page. Expand a row to see the full ID, account access, lifetime contribution and active Gallas. Address lookup is specific to a Galla.

## Checks

- `npm run typecheck`, `npm run lint`, `npm run build`
- `npx playwright install chromium` if Chromium is not present, then `npm run test:e2e`. Preview checks use the local development server on port 3010.
- Integration tests use a local frontend with a disposable backend. Supply TEST_ADMIN_MOBILE and TEST_ADMIN_PASSWORD, and equivalent TEST_HEAD_* and TEST_COLLECTOR_* variables only in the test process. Tests for accounts without supplied credentials skip. No credentials are embedded in the tests. tests/workspace.spec.ts also needs the Admin and Collector variables for its role-based access checks.
- ADMIN_IMPLEMENTATION_PLAN.md lists the full page sequence. IMPLEMENTATION_PROGRESS.md records the approval boundary.
