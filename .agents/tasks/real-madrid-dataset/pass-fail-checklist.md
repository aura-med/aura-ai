# Pass/fail checklist: Real Madrid dataset on Sophi

Written 2026-11-28. Live re-check run 2026-11-28 (about 10:20 WET) against the testing preview, squad "Real Madrid" (id 8a078001-a960-40ce-ac97-c494e051fdea), through the real UI with the main-app test login. Credentials were read from `.env.local` at runtime and are not recorded anywhere.

Legend: PASS, FAIL, NOT RUN. "Logged" = count in the earlier step logs (`phase-notes.md`, `entity-id-log.md`). "Live" = count read on screen during this re-check. Screenshot files are in `screenshots/`.

## Result per item

| # | Item | Result | Evidence | Logged count | Live (on-screen) count |
|---|---|---|---|---|---|
| 1 | Team/organization created via the admin portal | FAIL | `recon.md` "User decision": the user chose Path B. No organization was created and the admin portal was only read. The squad was created in the existing FPF org through the main app (`/settings/squads`). See final-report.md section 2. | 0 orgs created | not applicable (admin portal not re-opened) |
| 2 | Squad "Real Madrid", male, season 2026-2027 | PASS | phase-notes "Core step"; `final-01-settings-squads.png`; `01-settings-squads.png`, `04-squad-season.png` (season in edit dialog) | 1 squad, male, season 2026-2027 | `/settings/squads`: "Real Madrid, male, 26 atletas". Season is shown only in the edit dialog and was not reopened now |
| 3 | Full first-team roster count equals the verified roster | PASS | `real-madrid-dataset.json` (26), `source-manifest.md` S1; re-fetch of realmadrid.com first-team page on 2026-11-28: 2 GK, 10 DEF, 8 MID (incl. Brahim, labelled Forward by the club), 6 FWD = 26. `final-02-squad-roster.png`, `final-03-athletes.png` | 26 | `/squad`: "26 atletas convocados"; `/athletes`: "26 atletas ativos". Match |
| 4 | Roster re-verification date | PASS | Original retrieval 2026-11-27 (source-manifest). Re-verified 2026-11-28 against realmadrid.com: same 26 names and shirt numbers. | 2026-11-27 | 2026-11-28 |
| 5 | Calendar: official fixtures | PASS | `final-04-calendar-2026-08.png` to `final-04-calendar-2027-06.png`; `05-calendar-*.png` | 47 (38 LaLiga, 8 Champions League league phase, 1 Supercopa semi-final) | 47 |
| 6 | Calendar: internal test events | PASS | same screenshots | 11 (5 training, 3 rest, 3 travel; label prefix "TEST EVENT:") | 11 |
| 7 | Calendar: placeholders | PASS | same screenshots | 4 | 4 ("TEST PLACEHOLDER: ..." on 2026-12, 2027-01, 2027-02 x2). Total 62. Month counts live: Aug 3, Sep 5, Oct 5, Nov 9, Dec 14, Jan 8, Feb 6, Mar 3, Apr 4, May 5, Jun 0 |
| 8 | Placeholders labeled, none presented as official | PASS with limit | All 4 titles start "TEST PLACEHOLDER:" and have no opponent. The editor forces a venue on matches, so they carry the default venue "Casa", and they use the same match colour as official fixtures. The label is the only marker. | 4 labelled | 4 labelled, 0 official-looking placeholders by title |
| 9 | Profile data stored or kept in the manifest | PASS | phase-notes "Profile step"; nutmed plan P-01 to P-04; `06-profile-*.png`, `nm-P01-profile-*.png`; manifest `source-manifest.md` and `real-madrid-dataset.json` | Height and public bio line saved for 26 of 26; career, performance, contract, other citizenships, public injury flags kept in the manifest only (no app field) | Read back 26 of 26 earlier (P-02). Not repeated live now |
| 10 | At least 10 players with occurrences | PASS | `final-05-occurrences-expanded.png`, `28-occurrences-all-41.png` | 41 occurrences, 18 players | "Ativas (41)", 41 rows, 18 players. Match |
| 11 | At least 20 diagnoses | PASS | `final-05-occurrences-expanded.png`, `final-06-orphan-*.png`, `16-occurrences-diagnoses-expanded.png` | 25 diagnoses, 18 players (20 linked to an occurrence including 1 resolved, 5 on athlete pages) | 19 diagnosis blocks on occurrence rows + 5 athlete-page diagnoses (count "1" each) = 24 visible. The 25th (Rodrygo conjuntivite #1, resolved) no longer shows on screen once resolved. Explained, not a data loss. Still at least 20 |
| 12 | Injury characterization fields filled | PASS | `10-diagnosis-modal-filled.png`, entity-id-log "Diagnoses"; 16 injury diagnoses with context, minute (38, 55, 67, 80), mechanism, contact type, player action, foul, region, side, tissue, claim | 16 injury diagnoses | Not reopened live in this pass; log and earlier screenshots only |
| 13 | Rehab plans for at least 10 players | PASS | `final-07-rehab-plans.png`, `25-rehab-active-list.png`, `18-plan-*.png` | 20 plans, 1 per player; 16 with 3 phases (1 RTP), 2 RTP criteria, 2 plan days; 4 empty | "Ativos (20)", 20 distinct athletes (40 links in the DOM, 2 per row). Match |
| 14 | Rehab protocols for at least 10 players | PASS with limits | `final-08-rehab-protocol.png`, `22-rehab-protocol-list.png`, `23-protocol-detail-*.png`, `24-protocol-edit-militao.png` | 10 sessions for 10 players, created by direct DB insert (no UI creates them) | "10 atletas em protocolo". Match. Detail page fails for 3 of 10 (see item 16) |
| 15 | Rule: one active diagnosis per occurrence | PASS | `13-second-diagnosis-after-resolve-rodrygo.png`, `15-one-active-rule-server-error.png` | Blocked and allowed as designed | Not re-run. Error message is masked (defect D-6) |
| 16 | Rule: one active injury per athlete, resolve injury, recurrence, protocol detail | FAIL | phase-notes "Diagnoses step" and "Rehab step" | 13 second-injury attempts returned HTTP 500 with masked error; resolving Vinicius' injury returned HTTP 500 twice; recurrence flow NOT RUN because no injury could be resolved; protocol detail page fails for Camavinga, Endrick, Mbappé; RTP criterion checkbox did not persist | not re-run |
| 17 | Rule: RTP not selectable in diagnosis; one active plan per athlete; same-athlete occurrence; one RTP phase per plan | PASS | `19-one-active-plan-error.png`, `20-occurrence-options-same-athlete-only.png`, `21-second-rtp-phase-disabled.png`; DB-level rejections 23505, 23514 | UI blocks all four; forged server-action calls not tested | not re-run |
| 18 | Occurrence create/edit/view/validation | PASS | `07-occurrence-validation-error.png`, `08-occurrence-edit-view.png`, `09-occurrences-all.png` | create, edit, view, empty-title validation all PASS | not re-run |
| 19 | Nutrition results | PASS with failures | `nutrition-medication-test-plan.md` section 10.1; `nm-N*.png` | 24 cases: N-19 FAIL; N-08, N-09, N-15, N-22, N-23, N-24 NOT RUN; rest PASS | not re-run (weights remain: 3 rows) |
| 20 | Medication results | PASS with failures | plan section 10.2; `nm-M*.png` | 24 cases: no FAIL; M-09, M-10, M-14, M-20, M-21, M-23, M-24 NOT RUN; M-15 PASS with UX note; test records deleted, list back to empty | not re-run |
| 21 | Profile information tests (part of nutrition/medication plan) | PASS with failure | plan section 10.3 | 12 cases: P-09 FAIL (height 0, -1, 400 accepted); P-10, P-12 NOT RUN | not re-run |
| 22 | Every clinical record carries "FICTIONAL TEST DATA - NOT A REAL MEDICAL RECORD" | FAIL (user-accepted exception) | Marker present: 41 occurrences (Observações), 25 diagnoses (description), rehab plan titles, protocol session notes, medication and supplement notes. `final-05-occurrences-expanded.png` shows the text 43 times on the occurrences page. Not present: 3 daily weights, 2 nutrition assessments, Militão skinfold limit 55 mm (no free-text field). User chose option B in review nutmed B1 to keep them. | exception recorded in plan 10.5 and entity-id-log | marker text count 43 on `/occurrences` |
| 23 | No secrets in artifacts | PASS | Scan run 2026-11-28 of this directory for every value of SOPHI_TEST_EMAIL, SOPHI_TEST_PASSWORD and the other `.env.local` values of 12 or more characters (8 values in total): 0 hits. Screenshots were not OCR-scanned; the login page was never captured (screenshots start after login). Note: the account display name "Tiago Pimentel Live" appears in nutrition/medication screenshots as the recorder. | 0 | 0 |

## Live count vs logged count

| Area | Logged | Live | Mismatch |
|---|---|---|---|
| Squad players | 26 | 26 (`/squad`, `/athletes`, `/settings/squads`) | none |
| Calendar | 62 (47 / 11 / 4) | 62 (47 / 11 / 4) | none after retry. The first live pass counted 56 (43 / 11 / 2) because two months had not finished rendering after 2.5 s. The rerun with longer waits gave 62. Screenshots were overwritten by the rerun. |
| Occurrences | 41, 18 players | 41, 18 players | none |
| Diagnoses | 25 | 24 visible | 1 resolved diagnosis is hidden by the UI. Explained |
| Rehab plans | 20 | 20 | none |
| Rehab protocol sessions | 10 | 10 | none |

## Totals

23 items: PASS 15, PASS with limits or recorded failures 5 (items 8, 14, 19, 20, 21), FAIL 3 (items 1, 16, 22). Inside the nutrition, medication and profile test plan, 15 of 60 cases are NOT RUN (reasons in plan section 10.6). Items 1, 16 and 22 are the open gaps.
