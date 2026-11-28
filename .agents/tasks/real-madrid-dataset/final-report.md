# Final report: Real Madrid dataset on Sophi

Date: 2026-11-28. Companion files: `pass-fail-checklist.md`, `nutrition-medication-test-plan.md` (with results in section 10), `entity-id-log.md`, `phase-notes.md`, `source-manifest.md`, `real-madrid-dataset.json`, `recon.md`, `clinical-scenarios.md`, `manual-profile-checklist.md`. Screenshots: `screenshots/` (138 files; the `final-*` files are the live re-check of 2026-11-28).

## 1. Environment

- Main app: Vercel branch preview `aura-ai-git-feat-injury-characterization-and-861719-aura-ai-fpp.vercel.app`, logged in with the test account (SOPHI_TEST_*, an owner of the FPF organization).
- Admin portal `aura-ai-admin.vercel.app`: opened read-only during recon.
- The admin portal, the preview and the local `.env.local` all use the same Supabase project (ref `snifyosgqylnrifjdhij`). There is no separate test database. Every write below landed in that shared project.
- Driven with Playwright (Chromium, 1400 px wide). Scripts live in `/tmp/rm` and `/tmp/nm` and are not committed. No repo code was changed by the data steps.

## 2. How the team was created (UI versus direct DB access)

- **The team was not created through the admin portal.** The admin portal can only create an organization (name, type, plan, modules) and invite users by email, which sends a real email. In recon the user chose Path B instead (`recon.md`, "User decision"): create the squad "Real Madrid" (male) inside the existing FPF organization with the test login. No organization was created and no invitation was sent. The request to use the admin portal is therefore unmet (checklist item 1: FAIL). A "Real Madrid" club organization and an owner invited with an email the user controls would still need to be done by the user.
- Squad, players, calendar, profile data, occurrences, diagnoses, rehab plans, nutrition and medication records were all created through the main-app UI.
- **Direct database access was used once**: the 10 rehab protocol sessions (`rehab_sessions`). No UI in this build creates them (`RecordInjuryModal` is not imported anywhere). They were inserted with an authenticated Supabase client (test user login, same row-level-security path as the unused modal). A few DB-level rule checks (second active plan, cross-athlete occurrence link, second RTP phase) were also made with that client and were rejected, so they changed nothing.
- No service-role key, no SQL console and no admin-portal write was used.

## 3. What each phase created

| Phase | Created | Live count 2026-11-28 |
|---|---|---|
| Squad and roster | Squad "Real Madrid", male, season 2026-2027, 26 players (position, shirt number, date of birth, nationality, club) | 26 |
| Calendar | 62 events on `/team-calendar`: 47 official, 11 internal test events, 4 placeholders | 62 (47 / 11 / 4) |
| Profile | Height and one public bio line for each of 26 players | 26 of 26 read back earlier |
| Occurrences | 41 occurrences for 18 players, all four types, openings "Disponível" and "Em Avaliação" | 41, 18 players |
| Diagnoses | 25 diagnoses for 18 players (15 injury, 10 disease), 16 injury characterizations, 1 resolved | 24 visible on screen (the resolved one is hidden) |
| Rehab plans | 20 plans (16 auto-created by injury diagnoses and edited with 3 phases, 2 RTP criteria, 2 plan days; 4 manual and empty) | "Ativos (20)" |
| Rehab protocols | 10 gate-based sessions for 10 players (DB insert) | "10 atletas em protocolo" |
| Nutrition and medication | Plan with 60 cases, executed through the UI: 43 PASS, 2 FAIL, 15 NOT RUN. 3 daily weights, 2 assessments and one 55 mm skinfold limit remain. Test supplements and medications were deleted | weights 3, assessments 2 |

First-team roster re-verified on 2026-11-28 against realmadrid.com: 26 players, same names and numbers as the dataset.

All clinical records are fictional. Occurrences, diagnoses, rehab plan titles, protocol notes, medication notes and supplement notes carry "FICTIONAL TEST DATA - NOT A REAL MEDICAL RECORD". The 3 weights, 2 assessments and the skinfold limit cannot carry text. The user chose to keep them (review nutmed B1, option B). The FPF squads and other records already in the org were not touched.

## 4. Source conflicts and unavailable sources

Full list: `source-manifest.md` (16 conflicts, 1 data-quality flag group, normalizations).

- FBref returned HTTP 403 to automated fetch. Its figures were read only through the Wikipedia credit line.
- realmadrid.com calendar pages (`/football/calendar`, `/football/first-team/calendar-results`) returned 404. No official-site fixture confirmation was possible. Fixtures come from Transfermarkt and were cross-checked against Wikipedia (all 46 LaLiga and Champions League dates agree).
- The Supercopa semi-final (3 Feb 2027) comes from Wikipedia only. It is kept as official with a single-source note.
- Brahim Díaz: the club page lists him under Midfielders with the label Forward. Stored as FWD.
- Nine heights differ by 1 to 4 cm between Transfermarkt and Wikipedia. Transfermarkt is used, Wikipedia is kept in the manifest.
- LaLiga matchday numbers differ between sources for 10 matches. Calendar titles carry no matchday number.
- Three players carry a public injury flag on Transfermarkt (Asencio, Rodrygo, Endrick). It is stored in the manifest only. The fictional clinical data is not based on it.
- Carlos Espí's 62 minutes in 12 appearances looks low. Stored as published.
- Seven non-first-team players on the statistics page were excluded.

## 5. Data kept only in the manifest

The app has no field for: appearances, goals, assists and minutes 2026-27; career clubs, national teams and caps; contract expiry; preferred foot; place of birth; other citizenships; public injury flags; team facts (stadium, president, coach, staff); calendar intensity, results, kick-off time and stadium. They are in `real-madrid-dataset.json` and `source-manifest.md`. The calendar category (official, placeholder, internal) is kept only as a label prefix. Placeholders have the default venue "Casa" because the editor requires a venue.

## 6. Defects found in the app

Not fixed (out of scope). Severity is my own reading.

| ID | Defect | Where | Severity |
|---|---|---|---|
| D-1 | Supplement end date before start date is accepted | Nutrição tab | Low |
| D-2 | Invalid medication time shows English "Invalid time value" | /medication | Low |
| D-3 | Medication time in the future is accepted | /medication | Low, may be intended |
| D-4 | Height accepts 0, -1 and 400 cm | Ficha Clínica | Medium |
| D-5 | Resolving an injury diagnosis returns HTTP 500 (generic error). Blocks the recurrence flow | Diagnosis "Resolver" | High |
| D-6 | Server errors are masked ("An error occurred in the Server Components render...") instead of the Portuguese rule message. Seen for one active diagnosis per occurrence, one active injury per athlete and one active plan per athlete | Several modals | Medium |
| D-7 | A second injury diagnosis for a player with an active injury returns HTTP 500 | Diagnosis modal | Medium (rule may be intended, the message is missing) |
| D-8 | No UI creates rehab protocol sessions (`RecordInjuryModal` unused). Insert needs `session_date`, which that modal does not send | /rehab-protocol | High |
| D-9 | Protocol detail page fails for keys other than hamstring and ankle (3 of 10 sessions) | /rehab-protocol/[id] | Medium |
| D-10 | RTP criterion checkbox on the protocol list card did not persist and the list and detail views disagree | /rehab-protocol | Medium |
| D-11 | An existing diagnosis cannot be linked to an occurrence. Athlete-page diagnoses stay unlinked | Athlete page | Low |
| D-12 | Resolved diagnoses disappear from the occurrence row | /occurrences | Low |
| D-13 | Calendar editor has no intensity field and forces a venue on matches | /team-calendar | Low |
| D-14 | Athlete badge shows the most restrictive status across sources, so it can disagree with the latest diagnosis | Occurrence rows, athlete page | Low |
| O-1 | Assessment summary shows "SEM AVALIAÇÃO" until a skinfold limit exists | /nutrition | Observation |
| O-2 | Supplement removal has no confirmation | Nutrição tab | Observation |
| O-3 | The first live calendar pass undercounted (56 instead of 62) because months render slowly; a longer wait gave 62 | /team-calendar | Observation |

## 7. Gaps in this run

- Not run: second-user and read-only-role tests, audit-log checks, axe accessibility spec, forged server-action calls (15 of 60 plan cases).
- Not tested: recurrence of a diagnosis (needs a resolved injury, see D-5); "Concluir" and "Arquivar" on rehab plans (plans were kept active).
- Live re-check on 2026-11-28 re-read squad, roster, calendar, occurrences, diagnoses (occurrence rows and athlete pages), rehab plans and protocol list. Profile fields, injury characterization fields and the rule tests were not re-opened and rest on the earlier logs and screenshots.

## 8. Screenshots and test plan

- Test plan and results: `nutrition-medication-test-plan.md` (cases in sections 4 to 6, results in section 10).
- Checklist: `pass-fail-checklist.md`.
- Live re-check: `screenshots/final-01-settings-squads.png`, `final-02-squad-roster.png`, `final-03-athletes.png`, `final-04-calendar-2026-08.png` to `final-04-calendar-2027-06.png`, `final-05-occurrences-expanded.png`, `final-06-orphan-*.png`, `final-07-rehab-plans.png`, `final-08-rehab-protocol.png`.
- Earlier steps: `01` to `04` squad and roster, `05-calendar-*`, `06-profile-*`, `07` to `09` occurrences, `10` to `17` and `27` diagnoses, `18` to `21` and `25`, `26` rehab plans, `22` to `24` rehab protocol, `28` occurrences (41), `nm-*` nutrition, medication and profile.

## 9. Recommendation: rotate the live keys

The live keys in `/Users/talpimentel/tpimentel_repos/aura-ai/.env.local` (the test account password and the Supabase keys) were exposed to agents during this work. Rotate them: change the SOPHI_TEST password, regenerate the Supabase anon and any service keys, and update Vercel and local settings. Also review the shared Supabase project: it is not isolated from the production admin portal, so a separate test project is advisable.
