# Clinical review (pass 2): occurrences, diagnoses, rehab, Real Madrid dataset
Verdict: APPROVED. No blockers. Evidence: phase-notes.md, entity-id-log.md, clinical-scenarios.md, screenshots 16, 22, 27-huijsen, 28 and the file list. No UI re-run. Repo diff: only phase-notes.md changed (notes, no production code).

## Prior finding B1 (athlete-page diagnoses without visible marker)
Resolved. The coder opened Editar on all 5 diagnoses and recorded that the saved description ends with the marker (screenshots 27-*). The 27-huijsen screenshot shows the description field truncated before the marker text, so the marker is confirmed by the coder's note and not by that image alone. The athlete page also now lists a marked occurrence per player (5 new, logged, "Ativas (41)" in screenshot 28), shown next to the diagnosis. The diagnosis list row still shows only the code name, which the UI limits and the coder disclosed.

## Counts
| Check | Required | Logged | On screen |
|---|---|---|---|
| Players with occurrences | n/a | 18 (13 + 5 B1), 41 occurrences | "Ativas (41)" |
| Players with diagnoses | >=10 | 18 | 13 occurrence players plus 5 athlete pages (screenshots 16, 17) |
| Total diagnoses | >=20 | 25 (log table has 25 rows) | 24 visible, plus Rodrygo's resolved one that the UI hides |
| Rehab plans (players) | >=10 | 20 | "Ativos (20)" |
| Protocol sessions | present | 10 players | "10 atletas em protocolo" |

Injury characterization fields are logged as filled (context, minute, mechanism, region, side, tissue). Several occurrence-linked diagnosis blocks are visibly expanded in screenshot 16.

## Fictional label
Occurrences: marker in Observações, visible on screen in screenshot 16. Rehab plans: marker in title. Protocol sessions: marker in RTP criteria text, visible in screenshot 22. Diagnoses: marker in the custom description (see B1). Only public bio data is used for profiles, with no clinical claims.

## Rule tests
- One active diagnosis per occurrence: run, PASS (UI plus server rejection).
- RTP restriction: UI only (no RTP option). The server guard was not exercised. Disclosed; the requirement is recorded as tested to that extent.
- One active plan per athlete: PASS (UI and DB 23505).
- Same-athlete occurrence: PASS (UI list and DB 23514).
- One RTP phase: PASS (button disabled and DB 23505).

## Disclosed limits (not blockers, app behavior)
Injury diagnosis resolve returns HTTP 500, a second injury per athlete is blocked, protocol detail fails for 3 keys, one RTP criterion did not persist, and rule errors show masked messages. The coder recorded these. Recurrence flow untested as a result.
Protocol sessions were inserted through an authenticated Supabase client because no UI creates them. Recorded in phase-notes.md.

## Secrets
Every value in .env.local of 8+ characters was searched for across all files under the artifact directory, with no match. Only variable names appear.
