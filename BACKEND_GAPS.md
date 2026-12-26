# Backend gaps and decisions

> Updated on 26 December 2026: with migration 008 the backend also has box codes, permissions for each person, assignment, cash made of entries, month closing and phone notifications. The API is described in the backend's `docs/staff-api.md`. The points below that are not mentioned there still apply.

The working tree includes migration 007, report summary, audit, role guards, password change and category-aware receipts. Earlier roadmap gaps are not automatically current defects. Verify deployment separately.

## Dashboard

- No aggregate active donor or unassigned count. The Dashboard omits these figures to avoid fetching complete donor and Galla lists.
- Dashboard eligibility uses currently active Gallas and donors issued by the month. Monthly recorded rows can include subsequently retired boxes. If totals disagree, show the raw counts and flag reconciliation instead of displaying an unreliable percentage. Pending means no row. Closed is a separate revisit. Completed = collected + empty.
- Staff assignments are current. Collections are credited to the recorder. No month-end assignment history exists. The Dashboard shows cash reconciliation per collector and omits assignment completion percentages.
- Open issues and pending handover counts are global on /dashboard. Use selected-month handover items for the period alert. Outstanding is the sum of per-collector balances. Pending submissions do not count as cash received.
- Audit is Admin only, best effort, and not period-filtered. The Dashboard does not request an activity feed. No staff unread inbox or global search. Use dashboard-local search and operational alerts.
- There is no historical active donor trend. Current counts must be identified as current. History comparisons require a prior nonzero month.

## Later screens

- Donor list lacks address/area and lifetime contributions. Use Galla address and detail stats where available. No generic sort parameters. Avoid presenting the first page as a complete export.
- No standalone staff issue detail, priority or routing API. Use returned issue fields and collection details. No supported unretire or arbitrary owner-history edit.
- No full announcement editing, targeting, scheduling, delivery receipts or staff notification read state. Donor notification rows do not prove push delivery.
- No bulk import, receipt delivery, full donor-ranking report or general file-export route. No invented mutations. Prefer local print or scoped export only when approved.
- Confirm deployed migration 005–007 parity before shared-number rollout. New receipt suffixes distinguish categories. Older stored numbers must stay intact. Review exceptional category changes and duplicate receipt errors before enabling writes.
- No general profile editing or explicit logout-everywhere route. Password change revokes other sessions. Production operator should confirm credential rotation and rate-limiter configuration before real donor use.
