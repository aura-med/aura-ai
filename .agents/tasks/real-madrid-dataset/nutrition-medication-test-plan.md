# Test plan: nutrition, medication and player profile information

Marker on every record and page note: `FICTIONAL TEST DATA - NOT A REAL MEDICAL RECORD`.
Prepared 2026-11-27. Scope covers existing features only. No app features are added.

## 1. Scope

In scope:
- Nutrition: daily weight (create, same-day upsert), nutrition assessment (create, view, and the absence of edit), supplement assignment (add, view, and the absence of edit).
- Medication: administration record (create, view, edit, delete), validation, and the identity freeze on edit.
- Profile information: the public biographical data entered on each Real Madrid athlete page.

Out of scope: real players' health or medication, diagnoses and rehab (covered by clinical-scenarios.md), calendar, any new feature.

Code facts the cases rely on:
- Weight on `/nutrition`: server action `registerAthleteWeight` (`app/(dashboard)/nutrition/actions.ts`) upserts `athlete_daily_weight` on `athlete_id,measurement_date`. The athlete page Nutrição tab (`components/athlete-profile/NutritionTab.tsx`) upserts with the same conflict key straight from the client and shows "Peso inválido" when the value is empty, not a number or <= 0. The server action has no such check.
- Assessments: `nutrition_assessments` insert only, from the `/nutrition` "Nova Avaliação Nutricional" modal and the athlete tab. No update or delete in the UI.
- Supplements: `athlete_supplements` insert and delete from the athlete tab ("Novo Suplemento"). No edit in the UI. Table columns: name (required), dosage, frequency, start_date, end_date, notes. Write RLS: owner and nutritionist only.
- Medication: `administerMedication`, `updateMedicationAdministration`, `deleteMedicationAdministration` in `lib/actions/clinical.ts`. `administered_by` and `administered_by_name` are set from the session on insert. The update action does not send athlete or administrator, and triggers (020/025) freeze them. The edit modal disables the athlete select. Only `medication_name` is validated in the UI ("Nome do medicamento obrigatório").
- Medication has no link to an occurrence or diagnosis. The `medication_administrations` form has no such field (Atleta, Medicamento, Dose, Via, Data e hora, Notas).
- Write roles: weight = owner, doctor, physio, masseur, nutritionist. Assessment = owner, doctor, nutritionist. Supplement = owner, nutritionist. Medication = owner, doctor, physio, masseur.

## 2. Environment

- Base: the testing preview (`aura-ai-git-feat-injury-characterization-and-861719-aura-ai-fpp.vercel.app`) or a local `PLAYWRIGHT_BASE_URL`. Do not run against production.
- Squad: Real Madrid (26 athletes, see real-madrid-dataset.json).
- Accounts (credentials come from `.env.local`; never copy values into artifacts):
  - Physio session `tests/.auth/fisio.json` (the only stored Playwright session). Can do weight and medication. Cannot write assessments or supplements.
  - Owner or nutritionist session: needed for assessments and supplements. No stored session exists. Create one with a second auth setup, or run those cases manually.
  - A read-only role (for example a staff role outside the write lists) for the permission negatives.
- Browser: Chromium desktop first. Mobile Chrome (Pixel 7) as a second pass for the modals.
- Language: UI text is Portuguese. Assertions use the labels quoted below.

## 3. Test data rules

1. Every free-text field written by a test (medication Notas, supplement notes, profile notes) ends with `FICTIONAL TEST DATA - NOT A REAL MEDICAL RECORD`. Fields without free text (weight, skinfolds) cannot carry the label. Mark them by using only the test athletes in section 3.3 and listing the ids in entity-id-log.md.
2. Medication names, doses, weights and skinfold values are invented. They are not prescriptions or measurements of the real players. Use generic placeholders such as `TESTMED-A 10 mg`, not brand-name drugs.
3. Test athletes: use five players, two of them (A, B) for create and edit, one (C) for the cross-athlete and permission checks. Suggested: Militão, Rodrygo, Valverde. State in the report that the data is fictional.
4. Weight test values: 70.0 to 85.0 kg, written on dates inside the 2026-27 season window only. Reuse one fixed date per test (`2026-11-27`) so the upsert is observable. Clean up after (see 3.5).
5. Prefix medication names with `TEST-` to find and delete them.
6. Do not use real prescribing detail, doping-relevant substances or diagnostic claims.
7. Cleanup: delete test medications through the UI delete button. Supplements through their delete button. Daily weights and assessments have no UI delete, so keep a list (athlete, date) in entity-id-log.md and remove through an authorised DB step, or leave them and flag them as test records.

## 4. Nutrition test cases

Feasibility legend: UI = executable now through the UI with the stored fisio session. UI* = executable through the UI but needs an owner or nutritionist session that is not stored. Manual = manual only.

| ID | Title | Preconditions | Steps | Expected result | Feasibility |
|---|---|---|---|---|---|
| N-01 | Daily weight create on /nutrition | Physio/nutritionist logged in. Athlete A has no weight for 2026-11-27. | 1. Open `/nutrition?squadId=<Real Madrid>`. 2. Open the weight modal. 3. Choose athlete A, date 2026-11-27, Peso (kg) `78.4`. 4. Save. | Modal closes. Weight 78.4 appears for A on that date. A row exists in `athlete_daily_weight` with `recorded_by_name` set to the logged-in user. | UI |
| N-02 | Same-day upsert, same athlete and date | N-01 done. | 1. Repeat N-01 with weight `78.9` for the same athlete and date. | No error, no duplicate. The weight for A on 2026-11-27 reads 78.9. Exactly one row for (A, date). | UI |
| N-03 | Same date, different athlete | N-01 done. | 1. Save `80.2` for athlete B on 2026-11-27. | New row for B. A still reads 78.9. | UI |
| N-04 | Same athlete, different date | N-01 done. | 1. Save `78.0` for A on 2026-11-26. | Two rows for A (11-26 and 11-27), each with its own value. | UI |
| N-05 | Weight upsert from the athlete page | A has a weight for the test date. | 1. Open the athlete page, Nutrição tab. 2. "Registar Peso", same date, `79.1`. 3. Save. | Tab list shows 79.1 for that date. `/nutrition` shows the same value after reload. One row only. | UI |
| N-06 | Weight validation on the athlete page | On the athlete Nutrição tab. | 1. Open "Registar Peso". 2. Leave Peso empty, save. 3. Enter `0`, save. 4. Enter `-5`, save. | Each attempt shows "Peso inválido". Nothing saved. | UI |
| N-07 | Weight validation on /nutrition | On `/nutrition`. | 1. Open the weight modal. 2. Leave weight empty, save. 3. Enter `0` or `-5`, save. | Record the actual behaviour. The server action has no value check, so the DB or the modal may accept the value. Any accepted non-positive weight is a defect to log. | UI |
| N-08 | Weight audit entry | N-01 done through `/nutrition` (server action path). | 1. Check the activity or audit feed for `weight.create` for athlete A. | An entry with action `weight.create` and the athlete id exists. The athlete-page path (N-05) writes no audit entry. Record this difference. | Manual (needs audit-log access) |
| N-09 | Weight write permission | Read-only role logged in. | 1. Open `/nutrition`. | No weight button is shown. A direct upsert is rejected by RLS. | UI* |
| N-10 | Assessment create | Owner or nutritionist logged in. Athlete A selected. | 1. Open "Nova Avaliação Nutricional" on `/nutrition`. 2. Date 2026-11-27. 3. Fill several skinfold fields (mm) and urine specific gravity `1.018`. 4. Save. | Modal closes. A new assessment row for A appears in the list and in the summary grid with a limit status (Acima do limite, Dentro do limite or Sem avaliação). | UI* |
| N-11 | Assessment with empty numeric fields | As N-10. | 1. Fill only the date. 2. Save. | Saves with all numeric fields null, or is rejected. Record which. Summary shows "Sem avaliação" for A if saved. | UI* |
| N-12 | Assessment view on the athlete page | N-10 done. | 1. Open A's page, Nutrição tab. | The assessment table has a column for 2026-11-27 with the saved skinfolds and urine value. The weight row shows the weight for the same date when one exists. The skinfold chart includes the point. | UI* |
| N-13 | Assessment filter | At least two athletes have assessments. | 1. Type part of A's name in "Procurar por atleta…". | Only A's assessments remain. | UI* |
| N-14 | Assessment edit | N-10 done. | 1. Look for an edit control on the assessment (list, table column, athlete tab). | Expected: none. The app has no assessment edit. Mark as "not supported" and record. Correction is a new assessment on the same or another date. | Manual (confirms absence) |
| N-15 | Assessment write permission | Physio session (`fisio.json`). | 1. Open `/nutrition`. | The assessment button is hidden for physio. A direct insert is rejected by RLS (physio is not in the assessment write list). | UI |
| N-16 | Skinfold limit edit | Owner or nutritionist on A's Nutrição tab. | 1. Change the skinfold limit and save. 2. Reload. | Limit persists (`athletes_medical_history.skinfold_limit_mm`). The chart and summary status use the new limit. | UI* |
| N-17 | Supplement assignment | Owner or nutritionist on A's Nutrição tab. | 1. "Novo Suplemento". 2. Name `TEST-Supplement A`, dosage `5 g`, frequency `daily`, start date 2026-11-27, notes ending with the fictional label. 3. Save. | Suplementos count goes up by one. The item shows name, dosage, frequency, dates and `recorded_by_name`. | UI* |
| N-18 | Supplement validation | As N-17. | 1. Leave the name empty and save. | Save is blocked or rejected (name is NOT NULL). Record the message shown. | UI* |
| N-19 | Supplement with end date before start date | As N-17. | 1. Set end date 2026-11-20, start 2026-11-27. Save. | Record whether the app accepts it. No check is known. Log as a defect if accepted. | UI* |
| N-20 | Supplement delete | N-17 done. | 1. Delete the supplement and confirm. | The item disappears, count decreases. | UI* |
| N-21 | Supplement edit | N-17 done. | 1. Look for an edit control. | Expected: none (add and delete only). Mark "not supported". | Manual (confirms absence) |
| N-22 | Supplement permission | Physio session. | 1. Open A's Nutrição tab. | The physio can read supplements and cannot add or delete. A direct insert is rejected by RLS. | UI |
| N-23 | Cross-squad isolation | A user assigned to another squad. | 1. Open `/nutrition` and A's page. | Real Madrid athletes' weights, assessments and supplements are not visible (RLS). | Manual (needs a second-squad account) |
| N-24 | Smoke and accessibility | Physio session. | 1. Open `/nutrition` and an athlete page. 2. Run axe (wcag2a, wcag2aa) as in `m2-smoke.spec.ts`. | Status < 500, no critical axe violations. | UI (new spec following the m2-smoke pattern) |

## 5. Medication test cases

Route: `/medication?squadId=<Real Madrid>`. Roster picker lists active athletes of the squad.

| ID | Title | Preconditions | Steps | Expected result | Feasibility |
|---|---|---|---|---|---|
| M-01 | Create administration | Physio logged in. | 1. Click the register button, modal "Registar Administração". 2. Atleta A, Medicamento `TEST-MED-A`, Dose `10 mg`, Via Oral, Data e hora now, Notas `... FICTIONAL TEST DATA - NOT A REAL MEDICAL RECORD`. 3. Save. | Modal closes. The row shows at the top with the athlete, name, dose, route label (Oral), date and `administered_by_name` equal to the logged-in physio. | UI |
| M-02 | Administrator is not client-supplied | M-01 done. | 1. Read the row's "administered by". 2. Check `medication_administrations.administered_by` in the DB. | The value is the session user's id and name. The form has no field for it. | UI + Manual (DB read) |
| M-03 | Each route option | Physio logged in. | 1. Create one record per route: Oral, IM, Intra-articular, IV, Tópico, Outro. | Each saves and displays its label. | UI |
| M-04 | Optional fields empty | Physio logged in. | 1. Create with only Atleta and Medicamento. | Saves. Dose and notes show empty or "—". Default route Oral, default date/time now. | UI |
| M-05 | View in the list | M-01 done. | 1. Search `TEST-MED-A`. 2. Search A's name. 3. Set a De/Até range that includes then excludes the record. | Search and date filters include and exclude the record as expected. | UI |
| M-06 | View in the athlete clinical file | M-01 done. | 1. Open A's page, Tratamentos tab (`TreatmentsTab`). | The same record appears, with the same values. | UI |
| M-07 | Edit clinical fields | M-01 done. | 1. Click edit on the row. 2. Modal "Editar Administração": the Atleta select is disabled. 3. Change name to `TEST-MED-A2`, dose `20 mg`, route IM, notes, time. 4. Save. | The row updates in place. Athlete is unchanged. `administered_by` and `administered_by_name` are unchanged, even when a different user edits (see M-09). | UI |
| M-08 | Athlete cannot be reassigned in the UI | M-07 modal open. | 1. Inspect the Atleta select. | It is disabled and shows A. | UI |
| M-09 | Administrator is not reassigned by another editor | M-01 created by user 1. Another writer (doctor or owner) is logged in. | 1. User 2 edits the record. 2. Compare `administered_by` and `administered_by_name` before and after. | Both unchanged (trigger 020/025). The editor's identity does not replace the administrator. | UI* + Manual (DB read) |
| M-10 | Reassignment through a forged request | An authenticated client with a writer session. | 1. Call an update on `medication_administrations` setting `athlete_id` to C and `administered_by` to another user id. | The row keeps the original `administered_by`, `administered_by_name` and (per the 025 trigger) the original `athlete_id`. Record the result for the athlete. | Manual (direct API/DB call) |
| M-11 | Edit with empty name | M-07 modal open. | 1. Clear the name. 2. Save. | Error "Nome do medicamento obrigatório" in an alert. Nothing saved. | UI |
| M-12 | Create with empty name | Create modal open. | 1. Leave Medicamento empty. 2. Save. | Same alert. No row created. | UI |
| M-13 | Create with whitespace-only name | Create modal open. | 1. Name `   `. 2. Save. | Treated as empty (name is trimmed): same alert. | UI |
| M-14 | Create with no athlete available | A squad with no active athletes, or the athlete list empty. | 1. Open the create modal. 2. Save with a name. | Error "Seleciona um atleta". | Manual (needs an empty squad) |
| M-15 | Invalid date/time | Create modal open. | 1. Clear Data e hora. 2. Save. | Record the behaviour. The client builds the ISO string from the input, so an empty value may throw an invalid-date error. Log as a defect if the app crashes or saves a wrong time. | UI |
| M-16 | Very long text | Create modal open. | 1. Name of 300 characters, notes of 5000 characters. | Record whether it saves, truncates or errors. No length rule is known. | UI |
| M-17 | Future administration time | Create modal open. | 1. Date/time one week ahead. | Record the behaviour. No rule is known. Log a defect if clinical staff expects a block. | UI |
| M-18 | Delete | M-01 done. | 1. Click delete on the row. 2. Confirm. | The row disappears from `/medication` and the athlete's Tratamentos tab. On failure, an alert shows the error. | UI |
| M-19 | Delete cancel | M-01 done. | 1. Click delete, then cancel. | Row stays. | UI |
| M-20 | Write permission | Read-only role (not owner, doctor, physio, masseur). | 1. Open `/medication`. | The register, edit and delete controls are hidden. A direct insert, update and delete are rejected by RLS. | UI* |
| M-21 | Squad scope | A non-owner assigned to another squad. | 1. Open `/medication?squadId=<Real Madrid>`. | No Real Madrid records (RLS `org_read_med_admin`). | Manual (second-squad account) |
| M-22 | Link to occurrence or diagnosis | Occurrence and diagnosis exist for A (see clinical-scenarios.md). | 1. Open the create and edit modals. 2. Look for an occurrence or diagnosis field. | Not supported: the form and the actions have no such field. Link is by athlete and date only. Record "not supported" and do not file as a defect unless the product owner expects it. Cross-check by viewing A's occurrence and the medication row on the same date. | Manual (confirms absence) |
| M-23 | Audit/feed entry | Migration 107 feeds medication into the activity feed. | 1. Create a record. 2. Open the activity feed. | An entry for the medication appears for the squad. | Manual (depends on the feed UI) |
| M-24 | Smoke and accessibility | Physio session. | 1. Open `/medication`. 2. Run axe as in `m2-smoke.spec.ts`. | Status < 500, no critical axe violations. | UI (new spec following the m2-smoke pattern) |

## 6. Profile information test cases

Data under test: the public biographical data entered earlier through athlete page > Ficha Clínica > "Editar dados clínicos". Fields written: Altura (cm) and Notas Clínicas. Notes are one line per player: place and date of birth, nationality, preferred foot, shirt number. Date of birth, nationality, position and shirt number were also entered when the athlete was created. Source for all: Transfermarkt and Wikipedia, retrieved 2026-11-27 (real-madrid-dataset.json, source-manifest.md, manual-profile-checklist.md).

| ID | Title | Preconditions | Steps | Expected result | Feasibility |
|---|---|---|---|---|---|
| P-01 | Fields displayed | Profiles saved (26 of 26 per phase-notes). | 1. Open each of six sample athletes (one GK, DEF, MID, FWD, plus Endrick and Brahim). 2. Read the Ficha Clínica and the header. | Name, position, shirt number, age (from DOB) and club in the header. Altura shows `<n> cm`. Notas Clínicas shows the bio line. Values equal the row in manual-profile-checklist.md. | UI |
| P-02 | Full-squad read-back | All 26 pages reachable. | 1. For each of the 26 athletes, compare height and notes with manual-profile-checklist.md. | 26 of 26 match. Roster shows "26 atletas convocados". | UI (loop, reusing the profile-step script) |
| P-03 | Source is named | P-01. | 1. Read the notes line. | Each note starts with `Public bio (Transfermarkt/Wikipedia, 2026-11-27)`. A reader can tell where the data came from and when. | UI |
| P-04 | Height value check against source | dataset JSON. | 1. For five players, compare `heightCm` in real-madrid-dataset.json with Altura on screen and with source-manifest.md. | Equal. Any conflict between sources is listed in the manifest, not silently merged. | UI + Manual |
| P-05 | No private contact info | All 26 profiles. | 1. Read the whole athlete page (header, Ficha Clínica, notes, contact area if any). 2. Search the page text and the dataset for `@`, `+` followed by digits, phone-like numbers, street addresses, IBAN, passport or ID numbers, agent names. | None present. Only public data: birthplace city, DOB, nationality, foot, shirt number, height. | UI + Manual |
| P-06 | No private clinical data on public-bio fields | Same. | 1. Read notes and height fields. | They hold biographical data only. No injury, medication or health statement about a real player. Fictional clinical records live in the occurrence and diagnosis records, each with the fictional label. | UI |
| P-07 | Fictional label on clinical pages | Athlete A page with fictional records. | 1. Open the page and the Tratamentos and Nutrição tabs. 2. Look for `FICTIONAL TEST DATA - NOT A REAL MEDICAL RECORD`. | The label is visible on every fictional medication note and supplement note. Weight, skinfold and urine values carry no label (no free-text field). Record this as a known gap, not a failure: the plan relies on the athlete list in entity-id-log.md. | UI |
| P-08 | Edit keeps values | A profile with data. | 1. Open "Editar dados clínicos". 2. Change nothing, save. 3. Reload. | Values unchanged. | UI |
| P-09 | Height validation | Edit modal open. | 1. Enter `0`, `-1`, `abc`, `400`. 2. Save. | Record the behaviour per value. Log accepted impossible heights as defects. | UI |
| P-10 | Non-overwrite of existing notes | Athlete with existing notes (non-dataset). | 1. Compare notes before and after the profile step. | Existing notes are not replaced (phase-notes: "No existing notes were overwritten"). | Manual |
| P-11 | Profile data in nutrition | A's Nutrição tab. | 1. Read the header line `Peso Diário · Altura <n> cm`. | The height equals the profile Altura. | UI |
| P-12 | Profile access by role | Read-only and other-squad roles. | 1. Open an athlete page. | Visible only within the role's scope. Edit button hidden for read-only roles. | UI* / Manual |

## 7. Execution order and automation

1. Smoke: N-24, M-24 (new `tests/e2e/nutrition-medication-smoke.spec.ts` copying the route and axe pattern of `m2-smoke.spec.ts`). Not written in this step.
2. Physio-session cases that are UI now: N-01 to N-07, N-15, N-22, M-01 to M-13, M-15 to M-19, P-01 to P-03, P-06 to P-09, P-11.
3. Cases needing an owner or nutritionist session: N-09 to N-13, N-16 to N-20, M-09, M-20, P-12. Add the session to `auth.setup.ts` or run manually.
4. Manual only: N-08, N-14, N-21, N-23, M-02 (DB part), M-10, M-14, M-21, M-22, M-23, P-04, P-05, P-10.
5. Run write cases against the testing preview only, then do the cleanup in 3.5.

## 8. Known gaps to report, not fix

- No edit for assessments or supplements.
- No medication link to an occurrence or diagnosis.
- `registerAthleteWeight` has no value check. The athlete-page weight modal has one and writes no audit entry.
- Weights, assessments and skinfold values cannot carry the fictional label.

## 9. Exit criteria

- Every case has a result (pass, fail, not supported, or blocked with the reason).
- All write cases cleaned up or listed in entity-id-log.md.
- Defects listed with the case id. No real-player health claim in any record.
