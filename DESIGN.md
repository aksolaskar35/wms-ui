# Design

## Interpretation

The application is the record of what is stored where. A "load" means a pallet was palletised at A1 and
moved to a storage cell; an "unload" means it returned to A1 and left stock. Both complete immediately,
so there is no in-transit state.

## Architecture

```
React SPA  --HTTPS, JSON, token-->  Django REST Framework  -->  SQLite (local) / PostgreSQL (hosted)
```

API layers: `views.py` (HTTP), `serializers.py` (input rules), `services.py` (stock rules and history),
`models.py` (data and constraints). UI: one component per page, `api.ts` for requests, `usePolling.ts` for
live data. Hash links replace a router library, and plain CSS and native `<dialog>` replace a component
library, to keep dependencies small.

## Data

- **User**: Django user plus `role` (`admin`, `auditor`, `technician`).
- **Pallet**: one *stay* in the warehouse: number, barcode, product, quantity, location, loaded time and user,
  unloaded time and user. `unloaded_at IS NULL` means in stock.
- **Shuttle**: identifier, status, battery percentage.
- **Token** (DRF): one per user.

The 25 locations are fixed by the brief, so they are constants in `grid.py`, not a table.

Database constraints: one active pallet per location; active pallet numbers unique; active barcodes unique;
location must be one of the 24 storage cells; quantity at least 1; battery at most 100.

## Validation

| Field | Rule |
|---|---|
| Pallet number | 1–32 letters, digits, hyphens; starts with a letter or digit; stored upper case |
| Barcode | 4–64 letters, digits, hyphens; case-sensitive; no symbology or checksum is assumed |
| Product name | 1–120 characters, trimmed |
| Quantity | whole number, 1–100,000 |
| Location | B1–E5 or A2–A5; never A1 |

A number or barcode may be used again after that pallet leaves. It creates a new stay.

## Permissions

| Action | Admin | Auditor | Technician |
|---|---|---|---|
| Map, pallet details, shuttle | yes | yes | yes |
| Load, unload | yes | no | yes |
| Dashboard | yes | yes | no |
| User administration | yes | no | no |

The API enforces this on every request; hiding controls in the UI is only for usability. Admins create only
auditors and technicians. Admin accounts come from seeding and cannot be demoted or disabled through the API
(an admin may reset only their own password), which prevents locking everyone out. "Remove access" disables
the account and deletes its token instead of deleting the row, so stock history keeps its author.

## Authentication

DRF token in the `Authorization` header, expiring 12 hours after issue. Logout, password reset and access
removal delete it. Role is read from the database on each request, so role changes apply immediately.

Trade-offs: one token per user means logging out ends that user's sessions on all devices. The UI keeps the
token in `sessionStorage`, which a cross-site scripting bug could read. React escapes rendered text and no
raw HTML is used. HttpOnly cookies would protect better but need CSRF handling across two origins.

## Failure handling

| Situation | Behaviour |
|---|---|
| Two loads for one location, number or barcode | Checked first for a clear message; the unique index decides any race; loser gets 409 |
| Two unloads of one pallet | A single conditional `UPDATE`; only one succeeds |
| Stale screen unloads a location that now holds another pallet | Unload names the pallet ID, so the newer pallet is safe (409) |
| Accidental unload | Confirmation dialog; there is no undo |
| Destination filled while the form is open | Polling marks it unavailable; the server also rejects it |
| No response to a write | UI says to check current state; it does not retry automatically |
| Polling fails | Last data stays visible with an out-of-date warning |
| Slow old poll arrives late | Ignored |
| Expired or revoked login | Return to the login screen |

## Live updates

The UI polls every 3 seconds while the tab is visible and refreshes at once when it becomes visible again.
The next request is scheduled after the previous one finishes. This meets the 5-second requirement when
requests take well under 2 seconds. WebSockets were not worth the extra infrastructure at this size.

## Historical chart

Seven calendar days in the warehouse time zone (`Asia/Kolkata`), including today.

- **Past day:** pallets in stock at midnight at the end of that day (loaded at or before that moment and not
  yet unloaded).
- **Today:** pallets in stock now.
- **Free** = 24 − occupied.

It is a snapshot, not a daily peak or average: a pallet loaded and unloaded within one day does not appear.

History and current stock are calculated from the same `Pallet` rows, so today's value matches the map.
There is no separate statistics table to drift out of step. The seed adds 12 synthetic stays dated 1–10 days
before the first seeding; some have ended and the rest are current stock. Seeded rows have `is_sample=True`.
They behave like normal stock and can be unloaded. Costs: seven queries per dashboard request, and history is
only correct while rows are never deleted or backdated.

## Assumptions

One warehouse and one shuttle; a pallet holds one product line; stored pallets cannot be edited or moved
(unload, then load again); shuttle status does not block operations because the brief defines no status rules.

## Deferred

Moving pallets, correcting entries, user-administration audit log, per-device sessions, HttpOnly cookie
authentication, pagination, push updates, barcode scanning, and CI.
