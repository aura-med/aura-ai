# Injury lifecycle e2e specs

Two spec files, both in the existing `chromium` and `mobile-chrome` projects of `playwright.config.ts`.

| File | What it covers | Writes data? |
|---|---|---|
| `sidebar-and-layout.spec.ts` | 10 sidebar pages in pt, en and es, language toggle, disabled "em dev." items, athlete tabs, horizontal overflow | No |
| `lifecycle.spec.ts` | Doença lifecycle, diagnosis without an occurrence, injury characterization, edit of a saved diagnosis, auto-created rehab plan, two documented bugs | **Yes** (desktop only) |

> Status: these specs were written from a manual run and reviewed independently, but **have not been executed yet**.
> The first real run will probably need selector tweaks. Run the read-only file first.

## Running

```bash
# Read-only checks, desktop and mobile (safe on any environment)
PLAYWRIGHT_BASE_URL=<url> E2E_USER_EMAIL=<email> E2E_USER_PASSWORD=<password> \
  npx playwright test tests/e2e/injury-lifecycle/sidebar-and-layout.spec.ts

# Tests that create records. All five E2E_* write variables are required.
PLAYWRIGHT_BASE_URL=<url> E2E_USER_EMAIL=<email> E2E_USER_PASSWORD=<password> \
E2E_ALLOW_WRITES=1 E2E_RUN_ID=<same value for the whole run, e.g. 20261127-1> \
E2E_SQUAD_ID=<squad id> E2E_WRITES_TARGET=<host of PLAYWRIGHT_BASE_URL> \
  npx playwright test tests/e2e/injury-lifecycle/lifecycle.spec.ts --project=chromium
```

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` come from the environment or `.env.local`, as for `auth.setup.ts`.
The `setup` project runs automatically through `dependencies`.

## Data safety

- Write tests are skipped unless `E2E_ALLOW_WRITES=1`. When it is set, the run **fails at once** unless `E2E_RUN_ID`, `E2E_SQUAD_ID` and `E2E_WRITES_TARGET` are also set, and `E2E_WRITES_TARGET` must equal the host of `PLAYWRIGHT_BASE_URL`. This stops a stray flag from writing to the wrong environment.
- Every record is named `[E2E-<run id>]`. The athletes created by the tests stay in the database; search the squad for `E2E-` to clean up.
- Do not point write tests at a production database. The preview used while building these specs appeared to share the production Supabase project.
- The tests never press "Apagar" or "Remove".

## Known bugs asserted as current behavior

Each of these tests asserts the **bug itself** (a specific status code, a message, a width), so it passes while the bug exists and fails when someone fixes it. When that happens, update the assertion.

| Test | Bug asserted |
|---|---|
| tab strip width (read-only file) | F30: below 1440 px the athlete page scrolls sideways (about 1397 px wide tab strip) |
| a phase with no criteria cannot be left | F11 and F6: advancing returns HTTP 500 and the page shows Next's raw "Server Components render" message |
| Resolver diagnóstico for an injury | F16: HTTP 500 and the diagnosis stays open |
| after F16 is fixed (2 tests, `test.fixme`) | return to Disponível, and the recurrence checkbox (needs a resolved injury) |

Other documented behavior asserted as-is: saving an injury diagnosis makes the athlete Indisponível (F1: an empty rehab plan is auto-created), and the occurrence row badge shows the athlete's status, not the diagnosis status (F23).

## Not covered yet

Reavaliar to Indisponível with the inline diagnosis, advancing a plan to the RTP phase and discharge (blocked by F10, F12, F16), the mobile write flows, and the admin and non-owner roles.
