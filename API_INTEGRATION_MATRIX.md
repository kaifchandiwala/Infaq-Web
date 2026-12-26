# API integration matrix

> Written before migration 008. Access is now decided by `permissions`, not only by role. The current list of routes is in the backend's `docs/staff-api.md`.

Source of truth is the local Infaq-backend/src/modules/staff router and its implementations. All relative paths below start at /v1/staff. A = Admin, S = Admin or Head, T = any staff role with collector scoping where applicable. Roles are additive booleans under roles.admin, roles.head and roles.collector. The backend rechecks the session and active user in PostgreSQL. Success is direct JSON or 204. Errors use error.code, message and optional details. List cursors are opaque.

The organization Dashboard uses /me and four reads in parallel. These are /dashboard, /reports/summary, /fund-types and /handovers. Trend presets reuse the rolling 12-month summary. A custom range outside that period requests /reports/summary separately after identity verification. The collector-only view uses /me, /pending-gallas and /handovers. The broader inventory below covers future pages too.

| Area | Implemented local contract | Access and web use |
|---|---|---|
| Session | POST /auth/login {mobile,password}, /auth/refresh {refreshToken}, /auth/logout {refreshToken} | Session bootstrap and rotation. Login returns staff and tokens. Logout 204. |
| Identity | GET /me, POST /auth/password {currentPassword,newPassword} | T. /me returns id, name, mobile, status, roles. Password UI deferred. |
| Dashboard | GET /dashboard?month=YYYY-MM | S. counts.activeGallas, collected, empty, closed, pending, totalAmount, verifiedCash, funds, collectors. openIssues and pendingHandovers are global. |
| Trends | GET /reports/summary?fromMonth=YYYY-MM&toMonth=YYYY-MM | S. months, totals, funds, areas, categories, collectors and topGallas. Fill missing months only for successful responses. |
| Donors | GET /donors?q&status&limit&cursor, POST /donors, GET and PATCH /donors/:id, POST /donors/:id/deactivate, /reactivate or /reset-pin | S. Supports status filtering and pagination. Detail includes stats, ownership, recent collections and issues. |
| Gallas | GET /gallas?number&area&collectorId&status&placeType&q&unassigned&limit&cursor, POST /gallas, GET and PATCH /gallas/:id, POST /gallas/assign, /gallas/:id/transfer or /retire | T read, S write. Supports unassigned filtering and pagination. Each item carries displayCode. Detail includes owners and up to 36 collections. |
| Collections | GET /collections?month&fromMonth&toMonth&q&donorId&gallaId&collectorId&status&limit&cursor, POST /collections, GET /collections/:id, PUT /collections/:id | T scoped list, detail and record. S correct. items, summary and nextCursor. Detail returns collection, revisions, issues. |
| Pending | GET /pending-gallas?month&collectorId | T scoped. items include monthStatus PENDING or CLOSED. Count separately. |
| Reconciliation | GET /handovers?month&collectorId, POST /handovers, POST /handovers/:id/verify | T scoped summaries and items, S verification with VERIFIED or REJECTED and verificationNote. Sum summaries.outstandingCash per collector. |
| Complaints | GET /issues?status&limit&cursor, POST /issues/:id/review or /resolve | S. OPEN or IN_REVIEW can resolve to RESOLVED or REJECTED with headResponse. |
| Broadcast | GET and POST /announcements | S. Latest 50 and immediate title/body broadcast. Partial lifecycle. |
| Users | GET and POST /users, PATCH /users/:id | S read assignedGallas and account metadata, A write. |
| Funds and places | GET and POST /fund-types and /galla-categories, PATCH each /:code | T read items with labels, sortOrder, active. A write. Historical fund codes may be inactive. |
| Configuration | GET and PATCH /settings | S read, A write. Public /v1/app/config is separate. |
| Recent activity | GET /audit-logs?entityType&entityId&actorId&limit&cursor | A only. Latest operations across months. Head activity limited to accessible collections. |
| Receipts, stickers and exports | Derived from collection and Galla reads | No standalone staff endpoints. Respect the underlying access scope. |
| Staff inbox, month closing and imports | Missing | No staff routes. See BACKEND_GAPS.md. |

The Donors directory checks /me before each request. GET /donors provides the newest registrations first, without total count or sort parameters. Sorting and CSV download cover the displayed page. Row expansion reads lifetimeTotal and currently owned active Gallas from GET /donors/:id. Show address reads GET /gallas/:id and verifies that the assignment still matches. POST /donors returns the created donor and temporaryPin. The confirmation holds the PIN only until dismissal.

The donor app uses /v1/auth, /v1/me, /v1/gallas and /v1/collections with a different token audience. Staff screens must not reuse donor sessions. New receipt numbers include category. Always render the API value, including legacy formats.
