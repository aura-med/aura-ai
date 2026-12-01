# Review: nutrition and medication phase

Verdict: CHANGES_REQUESTED (one blocker).

## Evidence
- Plan coverage: sections 4 to 6 give 24 nutrition, 24 medication and 12 profile cases. Each has preconditions, steps, expected result and feasibility. OK.
- Results: section 10 records PASS, FAIL or NOT RUN for all 60 cases. Totals recompute (PASS 43, FAIL 2, NOT RUN 15). Every NOT RUN has a reason: no second or read-only account, no DB or audit access, or axe spec not written. OK.
- Medication identity: the edit modal disables the Atleta select (M-08). The update path does not send athlete or administrator (plan code facts, lib/actions/clinical.ts). The UI edit M-07 left athlete and administrator unchanged. Cross-user edit (M-09) and forged update (M-10) are NOT RUN, which is disclosed, so the DB freeze is untested but nothing reassigned an athlete or administrator. OK.
- Secrets: a grep of the artifact directory for password, secret, key, token, JWT and email patterns found only env var names and prose. No values. 41 nm-*.png screenshots exist; they were not inspected for credentials, since the login page is not among the named evidence. OK.
- Public profile data holds no health or medication wording (P-06). Height edits (0, -1, 400) were restored to 186 and verified.

## Blocker

### B1. Unlabeled invented health values remain on real, named players
Requirement: every created record is visibly marked `FICTIONAL TEST DATA - NOT A REAL MEDICAL RECORD`, with no health claims about real players.
Source: nutrition-medication-test-plan.md section 10.5 and entity-id-log.md "Nutrition and medication test records". These remain with no marker on screen:
- Daily weights: Militão 79.1 kg (27/11) and 78.0 kg (26/11). Rodrygo 80.2 kg (27/11).
- Nutrition assessments: Militão (8 skinfolds x 7.5 mm, sum 60, urine 1.018). Rodrygo (empty).
- Militão skinfold limit 55 mm. The summary on /nutrition shows "ACIMA DO LIMITE" for him.
`athlete_daily_weight` and `nutrition_assessments` have no notes field (only supplements do, NutritionTab.tsx SupplementModal), so the label cannot be added. The records sit on real players' pages and read as real measurements. A reader of the app sees an invented body-composition result and an over-limit status for a real player. The label exists only in an off-app log. The plan itself rates this a "known gap, not a failure" (P-07), but the task requirement does not allow that exception.
Correction: remove these rows through an authorised step, as was done for the rehab sessions: delete the two daily weights for Militão, the one for Rodrygo, both assessments, and clear Militão's skinfold limit (it was empty before). Update entity-id-log.md and section 10.5 to say they were removed. If deletion is not possible, get the user's explicit acceptance of the exception and record it. Alternatively move these test values to a clearly named fictional athlete. Do not leave them as they are.

## Non-blocking notes
- P-07 is recorded PASS although its expected result is a known gap. Resolved by B1.
- M-02 PASS covers the UI part only. That is disclosed.
