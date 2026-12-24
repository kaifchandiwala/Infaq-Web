# Infaq Web • delivery plan

**Scope agreed on 22 December 2026** — Use Infaq-Web only. Build the foundation and Dashboard first. Stop for visual and functional approval. Every later page, including detail pages, gets a separate review. The order below is a proposal, never authorization to start another page. No edits to the other applications, migrations or deployment.

## Discovery

Read the workspace master plan, project requirements, donor specification (20 pages), backend roadmap (27 pages) and category amendment. Checked the current Express router, guards, schemas, controllers, service queries and migrations 001–007. The working tree has newer staff features than the planning documents. API_INTEGRATION_MATRIX.md tracks local contracts. Deployment parity has not been assumed.

The donor app separates PIN login from staff access, shows ownership-specific receipts, allows collection issues, and generates JSON QR codes. Keep displayCode plus UUID throughout, use historical donors for receipts, and never use donor credentials in the staff portal. The backup combines closed and pending in places. The newer admin has cursor helpers, additive roles and refresh coordination. Use those business lessons with a new layout and server-side token handling. Other working trees contain existing changes. Leave them intact.

## Foundation and Dashboard • current milestone

1. Initialize npm, Next 16 App Router, React 19, strict TypeScript, Tailwind 4, ESLint, Playwright and local Inter typography. Use feature folders, reusable accessible primitives, Lucide icons, Recharts, Axios, Zod and TanStack Query. Introduce Table and form libraries when approved list and form workflows need them. No global store until needed.
2. Keep the Dashboard at / with an inline staff session gate. Use server-only API configuration, HTTP-only session cookies, refresh rotation and logout. Verify /me before protected reads. Admin and Head see the organization. A collector-only account sees personal work on the same page. Never load audit events for Head. Clear sensitive cached views on logout and session loss.
3. Match the reference with a deep emerald collapsible rail, utility header, ivory and gold mosque banner, four tinted KPIs, three charts, a collector reconciliation table and four future quick actions. Preserve a compact desktop composition. Reflow grids for tablet and mobile, add a drawer, visible focus, reduced motion, accessible chart text and dark mode. Use logical spacing, an explicit language/direction mapping and locale-aware formatting. Start in English. Plan Hindi, Gujarati and RTL Urdu review before release.
4. Fetch monthly totals, Galla counts, handovers, dynamic funds and the last 12 months of report totals. Only collector-only accounts need the pending visits worklist. Use Asia/Kolkata periods and whole rupees. Separate current counts from historical measures. Never turn a request failure into zero. Expose unavailable states for partial results.
5. Enable period selection, trend filters, chart detail, collector balance details, dashboard search, sidebar badges, in-place chart transitions and account/theme controls. Keep future destinations clearly marked unavailable. No financial mutations. A local opt-in preview may illustrate the reference, visibly labeled and excluded from production operation. API errors never switch to examples.
6. Verify type checks, lint, production build and browser flows at phone, tablet and desktop widths. Check empty months, invalid sessions, roles and reconciliation with the isolated backend where available. Present review URL, known limitations and verification results. **Stop here for approval.**

## Subsequent review sequence

Each row is an independent checkpoint. Implement only one approved screen at a time. Enable its navigation and shortcuts only after it exists.

| Order | Screen | Work and acceptance criteria |
|---|---|---|
| 1 | Staff sign-in | Dedicated sign-in using the session foundation, lockout feedback, password visibility, protected return path and forbidden/expired states. |
| 2 | Donors | Cursor list, status and text filters, supported sorting, create, show temporary PIN once, field validation and duplicate handling. |
| 3 | Donor detail | Profile, Gallas, historical totals, collections, receipts and complaints. Edit, reset PIN, deactivate/reactivate with confirmation and cache refresh. |
| 4 | Gallas | Search by category, number, holder, collector, area and status. Create with donor lookup, assign singly or in bulk and validate shared numbers. |
| 5 | Galla detail | Current holder, owner timeline, collection grid, QR, edit, transfer and retire. Preserve past ownership. Distinguish missing history from pending. |
| 6 | Collections | Paged filters and server totals, fund splits, status, issue flags and safe CSV export for a defined scope. |
| 7 | Record collection | Assigned boxes only for collectors. Dynamic unique positive fund lines, live total, IST date checks, empty/closed visits, revisit closed boxes, prevent duplicate submissions. |
| 8 | Collection detail | Receipt, donor at collection, issue links and revision timeline. Supervisor correction with reason, changed amounts and refetch. Never overwrite history locally. |
| 9 | Pending collections | Month and collector filter, local area/category filter, separate pending and closed revisit queues with recording links. |
| 10 | Cash handovers | Collector reconciliation, outstanding, pending, submitted, verified and rejected states. Confirm submissions and disallow self-verification. |
| 11 | Receipts | Use server-issued numbers, search collections, preview and print. Verify shared-number and retained legacy receipts. |
| 12 | Complaints | Status tabs, detail drawer, recorded vs claimed amounts, review, resolve or reject and correction link. |
| 13 | Announcements | History, compose, preview and explicit send confirmation. Show actual recipients. No simulated scheduling or delivery. |
| 14 | Notifications | Implement staff inbox only with a staff contract. Keep donor inbox private. |
| 15 | Reports | Date range, annual and monthly charts, funds, collector, area, category, donor and Galla summaries within API limits. Reconcile with handovers. |
| 16 | Import / Export | Permission-aware scoped downloads, escape spreadsheet formulas. Import needs validated template, dry run, row errors, deduplication and approved persistence API. |
| 17 | Staff & Roles | Supervisor read, Admin write. Role combinations, assignments, password reset, status, lock and last-admin safeguards. |
| 18 | Fund management | Dynamic multilingual labels, order, create, update and toggle. Retain historical labels. |
| 19 | Galla categories | Same controls for place codes. Verify unique number/category pairs and four languages. |
| 20 | QR & Sticker Generator | Match mobile QR payload, select boxes, preview SADKA BOX labels and verify print size and scan on A4/thermal layouts. |
| 21 | Audit logs | Admin only. Cursor filters by actor and entity, safe event detail and IST timestamps. |
| 22 | Settings | Organization, helplines and supported version settings. Local appearance and languages. Keep PIN policy fixed. |
| 23 | My profile | Verified identity, role, change password, logout and session feedback. |

## Quality gates throughout

- Forms use schema validation, disabled submission while pending, server field errors, and explicit success before cache invalidation. Keep query keys scoped by authenticated identity, period and filters.
- Test direct access and actions across role combinations, revocation, timeouts, retries, empty data and server validation. Exercise shared 25/HOME and 25/SHOP, ownership changes, correction history, closed revisits, issue transitions and dual-control cash verification on disposable data.
- At each review check keyboard operation, phone reflow, contrast, large rupee amounts, long names and error recovery. Update progress, gaps and API matrix with each approved screen.
- Before production confirm deployed migrations, HTTPS and cookie settings, secrets rotation by the operator, production rate limits, translation review, backup/restore and monitoring. Backend changes, broadcasts and deployments require separate authorization.
