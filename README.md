# Warehouse Management System

A 5×5 warehouse with 24 storage locations. Technicians load and unload pallets, auditors inspect
occupancy and history, and admins manage users. React + TypeScript UI, Django REST Framework API.

- UI repository (this one): `<https://github.com/aksolaskar35/wms-api.git>`
- API repository: `<https://github.com/aksolaskar35/wms-api.git>` ([setup README](<API_REPO_URL>#readme))
- Hosted UI / login: `<https://wms-ui-d3c9.onrender.com>`
- Hosted API: `<https://wms-api-dr83.onrender.com>`

Design decisions: [DESIGN.md](DESIGN.md). AI workflow and verification: [AI_USAGE.md](AI_USAGE.md).

## Runtimes

Node.js 20.19+ or 22.12+. Python 3.10 to 3.13.

## Run locally

1. Start the API by following its README (install, set the six `EVAL_*` variables, migrate, seed, run on port 8000).
2. In this repository:

```bash
npm install
npm start          # http://127.0.0.1:5173
```

`HOST` and `PORT` change the development server address. The API address is taken from
`VITE_API_BASE_URL`, then `API_BASE_URL`, then `REACT_APP_API_BASE_URL`, and defaults to
`http://127.0.0.1:8000`. If the UI runs on another address, add it to the API's `CORS_ALLOWED_ORIGINS`.

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician`. Passwords are not published.

## Tests

With the API and UI running, and the six `EVAL_*` variables set in this shell:

```bash
npx playwright install chromium    # first time only
npm test
```

Tests also read `API_BASE_URL` and `UI_BASE_URL` (or `BASE_URL`). The JSON report is written to
`PLAYWRIGHT_JSON_OUTPUT_FILE`, or `test-results/report.json`.

Run them only against a local or disposable database. Test pallets (prefix `E2E-`) are unloaded afterwards
but remain in history, and each run leaves one disabled `e2e_user_*` account.

### Coverage (11 tests)

Load and unload with saved-data checks; duplicate rejection; API validation and conflict; visibility of
another session's changes within 5 s; stale unload protection; wrong password; auditor and technician
restrictions (UI and API); dashboard consistency; shuttle values; user creation and access removal.

Not covered: password reset, role change, restore access, token expiry, truly simultaneous requests,
mobile viewport, polling failure.

### Recorded results

> **TO FILL IN after your own run against the real Django API.**
> Date: … · Commit: … · Command: `npm test` · Passed: … · Failed: … · Skipped: …
> API tests (`python manage.py test warehouse`): …

## Known limitations

- Updates use 3-second polling. A sleeping free server (about a minute to wake) exceeds the 5-second target.
- Sample history is dated relative to the day of first seeding. As days pass without activity the chart flattens.
- The shuttle record is display-only and does not restrict stock operations.
- No audit trail for user administration, no self-service password change for non-admins, no pagination.
- Login throttling is per server process and is not a strong defence against a determined attacker.
