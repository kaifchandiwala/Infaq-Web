# Changes of 26 December 2026

Backend (`infaq/backend`) and staff portal (`infaq/web`), based on the two zips of 26 December.
The design of the portal is the same; the new pages use the existing styles.

## Deploy in this order

1. **Take a backup of the database.**
2. **Backend first.** Deploy it and run `npm run migrate` (new file: `migrations/008_*.sql`).
   The migration keeps old numbers, receipts and history.
3. **Portal after that.** The new portal needs the new backend: it reads `permissions` from
   `GET /v1/staff/me` and other new fields. It does not work with the old backend.
4. Optional: set `FIREBASE_CREDENTIALS` on the backend to switch phone notifications on.

New environment variables: only `FIREBASE_CREDENTIALS` (backend, may stay empty).

## What is new

| Part | Backend | Portal |
| --- | --- | --- |
| Box codes `25A`, `25B`: one number per donor, any number of boxes, two shops possible | `donors.number`, `gallas.letter`, `gallas.code`, `GET /gallas/next-code` | Everywhere instead of `25/HOME` |
| Access for each person, set by the Admin | `users.permissions`, `requirePermission()` on every route | Team > Edit; menu and buttons follow it |
| Collectors see and record only their own boxes | Checked in lists, details, entries and pending | Gallas, Collections, Dashboard |
| Assign boxes one by one or by number range | `POST /gallas/assign`, `GET /areas` | Gallas |
| Cash given / received, made of whole entries | `cash_handover_items`, `GET /cash`, verify, cancel | Cash Handovers |
| Month closing and reopening | `month_closures`, `GET /months`, close, reopen | Reports |
| Complaints, announcements, reports, settings, activity log | Existing routes, now by permission | New pages |
| Correct an entry with a reason, reset a donor's PIN | `PUT /collections/{id}`, `POST /donors/{id}/reset-pin` | Entry details, Donors |
| English, Hindi and Hinglish | – | Sign-in page, account menu, My Profile |
| Phone notifications | `src/jobs/pushSender.ts` (off without Firebase) | – |

Rules to know:

- Nobody confirms their own cash or corrects their own entry, the Admin included. So at least two
  people need `RECEIVE_CASH` and `CORRECT_ENTRIES` (the Admin and one Head).
- A month can be closed only when it is over and all of its cash is received.
- Donors can sign in with `25`, `25A` or their mobile number. `25/HOME` still works for installed apps.

## Fixed in the portal

- Phones: the header no longer breaks into two rows; the three save buttons have the same height;
  small links and buttons are easier to hit; long lists in dialogs scroll inside the dialog.
- Tablets and small laptops: words in tables were cut in the middle ("Collecte-d"); columns now fit.
- The dashboard was wider than the window for a moment while loading or after turning a tablet.
- Sign-in: a number typed or filled in by the browser before the page was ready was lost.
- An expired session returns to the same page after sign-in.

## Demo on one computer

Two terminals, no database needed. Everything is made up and gone after a stop.

```
cd backend && npm run demo
cd web && npm run build && npm start -- -H 127.0.0.1 -p 3001
```

Then open http://127.0.0.1:3001. `web/.env.local` needs `INFAQ_API_BASE_URL=http://127.0.0.1:4000/v1`.
Accounts: `backend/docs/test-accounts.md`.

`dev:pglite` and `demo` use one database connection. With more, the in-memory database sometimes
failed with `portal "" does not exist`, and the portal showed "Dashboard unavailable".

## Checks

- Backend: `npm test` and `npm run test:integration`.
- Portal: `npm run lint`, `npm run check:texts` (finds texts without a translation), `npm run build`,
  Playwright tests in `tests/`. For the role tests set `TEST_ADMIN_MOBILE`, `TEST_ADMIN_PASSWORD` and
  the same for `HEAD` and `COLLECTOR`, with accounts from the local seed.

API details: `backend/docs/staff-api.md`.
