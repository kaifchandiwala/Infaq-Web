# Implementation progress

## MVP pages and role-based access · 24 December 2026

The sidebar now opens every MVP page. Pages and actions follow the backend's three fixed roles. See `src/lib/routes.ts` for page access and `src/lib/roles.ts` for the role summaries shown in the portal.

| Page | Path | Who | What it does |
|---|---|---|---|
| Team | /team | Admin | Add staff with a generated password. Change roles, reset passwords, deactivate or reactivate accounts, and permanently delete accounts that have no records. The backend blocks removing your own Admin role, removing the last Admin, deleting yourself, and deleting anyone with boxes, collections or audit history (deactivate them instead). |
| My Profile | /profile | All staff | Account details, what the person's roles allow, and password change. A password change signs out the person's other devices. |

A page outside the person's role shows No access. Every API call is still checked by the backend.

Changes made later on 24 December 2026, at the user's request:

- **Removed pages.** Pending Collections and Cash Handovers were built and then removed. Pending boxes are followed up in the Collections page's "Boxes to follow up" list, which has a search by box, donor or area. The sidebar shows the pending count on Collections.
- **No box assignment.** Boxes are not tied to a collector. Any staff member can record a collection on any active box. A Collector sees only the collections they recorded. Admin and Head see everything. The Team page no longer assigns boxes or shows box counts. A collector can be deactivated even if old data links boxes to them.
- **Mark closed.** The counting form records Collected, Empty or Closed. Only a Closed entry can be recorded again later.
- **Donors.** Donors are deactivated or activated, never deleted. A donor with an active Galla cannot be deactivated.
- **Dashboard.** The fourth card, Current Month Cash, always shows cash collected in the running calendar month, whatever month is selected. Outstanding Cash, Unverified Handovers and Collector Reconciliation still read handover data, which the portal no longer creates. Whether to keep them is still open.

Verification: TypeScript, lint and production build passed. Backend unit tests 40/40 and integration tests 26/26 passed. The web Playwright suite passed (35 passed, 5 live-backend tests skipped without `TEST_ADMIN_*` and `TEST_COLLECTOR_*` variables).

**Management → Donors ready for review.** The directory and Add Donor dialog are available at `/donors`. The development example is `/donors?preview=1`. Access is restricted to Admin and Head. The Dashboard shortcut opens the create dialog. Staff can search, filter, page, sort and export the current page, expand a record and view its active Galla addresses on demand. The registration flow shows the issued PIN once.

The separate Donor Detail page and changes to existing accounts await approval. Review the directory on [desktop](review/donors.png), [phone](review/donors-mobile.png) and [tablet](review/donors-tablet.png).

Each [assigned Galla](review/donor-assignments.png) shows its number, category, area and collector. Open Fatima Shaikh in the preview to check [two locations under one number](review/donor-assignments-mobile.png). Each address opens independently. The [Add Donor dialog](review/add-donor.png) pairs the mobile numbers on wide screens and stacks them on [phones](review/add-donor-mobile.png).

### Staff sign-in

The dedicated page replaces the inline form. It supports password visibility, mobile validation, staff authentication, session expiry, account restrictions, and lockout feedback in IST. Staff return to the Dashboard after authentication. Signed-in visitors to `/login` resume their session. The sample preview is available only in development when enabled.

Review the [desktop](review/login.png), [tablet](review/login-tablet.png) and [mobile](review/login-mobile.png) layouts. The isolated backend tests cover Admin, Head and Collector sessions, token renewal and sign-out. No live staff credentials or donor records were used.

### Simplified Dashboard · 23 December 2026

The organization view now has four totals, monthly progress, animated collection trends, a fund breakdown and a cash table ordered by outstanding balance. The sidebar carries the alert counts. Add Donor is available from Quick Actions. The other three shortcuts await approval of their workflows. See the [phone](review/dashboard-mobile.png) and [tablet](review/dashboard-tablet.png) layouts.

The default page opens staff sign-in. The development example is opt-in at `/?preview=1`. Month changes keep the old period and figures together until the new response arrives. Presets use the rolling 12-month report in memory. Only custom ranges outside the loaded period request another report. A test with delayed responses checks that the Dashboard stays mounted. Reduced motion disables chart and value animation.

Verification passed for TypeScript, lint, the production build, 16 Chromium Dashboard tests and three staff session tests. Checked the production build with an isolated PGlite instance, including an older custom range and the effect of pending and verified cash on the table and cards.

### Original milestone · 22 December 2026

| Milestone | Outcome |
|---|---|
| Workspace and documentation | Read the requirements, plan, PDF specifications and category amendment. Checked Git status before changes. Mapped local staff contracts and backend gaps. |
| Project foundation | New standalone npm project in Infaq-Web. Next 16, React 19, strict TypeScript, Tailwind 4, local Inter, Radix primitives, Lucide, TanStack Query, Axios, Zod, Recharts and Playwright. |
| Dashboard UI | Responsive rail/drawer, illustrated organization banner, six KPIs, progress, trend filters, dynamic funds, collector details, timeline, attention items and disabled future shortcuts. Light and dark themes. English UI. |
| Staff integration | Same-page sign-in, HTTP-only cookies, rotated sessions, role-scoped reads and sign-out. Admin audit events, Head recent collections and personal Collector worklist. No production data used. |
| Verification | ESLint, TypeScript and production build passed. All 11 Chromium tests passed including all three roles on the actual local backend with disposable PGlite. Checked layout at 320, 390, 820, 1024, 1280 and 1440 pixels, plus a visual comparison at 1328. Production smoke check required sign-in with the preview flag enabled. |
| Review status | Awaiting user approval. The only application page is /. Further screens and write workflows are deferred. |

See [light preview](review/dashboard.png), [dark preview](review/dashboard-dark.png), [plan](ADMIN_IMPLEMENTATION_PLAN.md), [integration matrix](API_INTEGRATION_MATRIX.md) and [known gaps](BACKEND_GAPS.md). The local preview starts on December 2026 and labels illustrative values. Revisits stay separate from pending in the calculations. The progress panel displays Collected, Empty and Pending. The Outstanding Cash summary card was removed, and the per-collector balances remain in the table. The example has 80 pending Gallas and 20 closed, with 400 of 500 completed.

The test API was stopped after verification. See README.md for starting the frontend or connecting to a staff API. Production credentials, external deployment, other browser engines and translations were outside this review.

## 23 December 2026 · Dashboard review fixes

Corrected the collapsed navigation overflow and drawer controls. Verified the 68 px icon rail and the full Quick Actions row at 1905 × 952 in dark mode. See [collapsed view](review/dashboard-collapsed.png). Added an opt-in LAN development command for device review. The 11 Dashboard browser checks passed through the LAN address, including simulated phone and tablet taps. TypeScript and ESLint passed. Physical device connectivity remains unverified. No additional page started.

## Dashboard refresh loader

Replaced the placeholder grid with a centered mosque emblem, rotating emerald and gold ring and visible loading status. The route fallback and client request use the same component. A Chromium reload test held the response open, checked reduced motion and verified dismissal on success. Also checked the [mobile loading view](review/dashboard-loader.png) at 390 × 844 through the LAN address.

## Desktop view on mobile

The Dashboard now distributes spare height across the chart and activity rows. At 1058 × 864 and 1144 × 864, the bottom gaps dropped from 148 and 145 px to 12 px. See the [desktop view screenshot](review/dashboard-desktop-view.png). Verified resizing, portrait layout and short-screen scrolling. All 13 Dashboard browser tests passed through the LAN URL, along with TypeScript and lint for the updated tests.
