# Core review: squad, players, calendar, profiles

Verdict: APPROVED (no blockers). Evidence is from the recorded artifacts and screenshots. I did not re-drive the UI. `git diff` shows no tracked-file changes. The only untracked paths are unrelated (`supabase/migrations/108_restore_athletes_status.sql` and other task folders).

## Checks
- **Environment.** recon.md says the target is not provably a test environment. The admin portal, the preview and `.env.local` all use one Supabase project, and the squad was created in the FPF org. This is recorded honestly rather than claimed as test. The approach was "Path B", recorded as a user decision, and the writes were limited to a new squad in the FPF org. The existing FPF squads were not touched. The original request said to use the admin portal. The squad was created via the main app instead, as a result of that recorded decision. I cannot see the user's message in the supplied request text, so this rests on the record.
- **Squad.** "Real Madrid", Masculino, season 2026-2027. The 04-squad-season screenshot shows the edit dialog with these values. phase-notes records "male · 26 atletas" on /settings/squads.
- **Roster.** The dataset has 26 players (GK 2, DEF 10, MID 7, FWD 7). That matches `rosterSource.count`, S1 (the official page that controls membership) and the 26 entries in the entity log. The 7 non-first-team players in S4 were excluded. Fields (name, number, position, DOB, nationality, club) are present. The 26-athletes-on-screen count was checked. DOB and nationality were not read back on screen, and phase-notes admits this.
- **Source conflicts.** source-manifest.md records 16 conflicts. They cover the Brahim Díaz position, heights, places of birth, matchday numbering and the Supercopa fixture. Each lists the values and the value used, and none is merged silently. Data-quality flags are kept separate from the conflicts.
- **Calendar.** 62 events = 47 official + 11 "TEST EVENT:" + 4 "TEST PLACEHOLDER:". The counts were read back on screen per month (62 chips). The December screenshot shows the prefixes visible in the calendar chips. Placeholders have no opponent, and the dataset marks them `notAnOfficialMatch`.
- **Profile.** Height and a public bio line were saved for 26 of 26 athletes and read back. Career and performance data sit in the JSON and manifest with named sources (S3 to S7) and a retrieval date. The app has no field for them, which is stated. No contact data or clinical claims were stored.
- **Secrets.** A grep of the artifact directory found only the env var names (`SOPHI_TEST_EMAIL`, `SOPHI_TEST_PASSWORD`), not their values. No tokens or emails appear. The one binary match, in a screenshot, is noise. The calendar screenshot shows the logged-in user's name, which is not a secret.

## Non-blocking notes
- The Supercopa semi-final (2027-02-03) is labelled OFFICIAL. Its only source is Wikipedia, and it is absent from Transfermarkt. The dataset records this in `sourceConfidence`. The in-app chip does not show it.
- The 4 placeholders were stored as type match with the default venue "Casa". Their labels mark them, but match-day logic will count them as home matches.
- The realmadrid.com calendar pages returned 404. All official fixtures come from Transfermarkt and Wikipedia, which agree. This is disclosed.
