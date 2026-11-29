# AI usage

> Before submitting, edit this file so it matches what **you** actually did. Delete this note.

## Tools

Claude (Anthropic).

## What it was used for

Claude generated the initial design, the Django API and API tests, the React UI, the Playwright tests,
and drafts of these documents, from the assessment brief.

## Checks made during AI generation

- Python files passed a syntax check. Django was not installed there, so **the Django code, migration and API
  tests were not executed** during generation.
- The sample data was checked by script for overlapping stays in one location.
- The UI was bundled with esbuild, not Vite. A full TypeScript type check was not run (React type
  packages were unavailable).
- The 11 Playwright tests ran against a **temporary stand-in API**, not Django. This checked UI behaviour and
  selectors only. It is not evidence that the real system works.
- Screenshots were checked at 1200 px and 360 px widths.

## Corrections made during generation

- The Role dropdown's accessible name included its option text, which a Playwright test exposed. An explicit
  label was added.
- Review found that the generated test password shared a timestamp with the username, so Django's similarity
  validator could reject it intermittently. The password generation was changed.

## My verification

> Fill in only what you really did: commands run, results, manual checks, bugs you found and fixed,
> code you changed.

- …

## Remaining uncertainty

> Update after your own testing.

- Behaviour against real Django, SQLite and PostgreSQL until the steps above are completed.
- Truly simultaneous requests are protected by database constraints but have no load test.

- My first local run of the API tests passed 7 of 8. The access-removal test crashed because
  `force_authenticate(None)` needs Django sessions, which this project does not use. The AI changed
  the test to use a separate admin client. After the fix, all 8 tests passed.
