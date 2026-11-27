-- Migration 108 — Restore athletes.status (production hotfix).
--
-- 102 dropped this column while the deployed app (main) still selected it. The
-- whole athlete query failed, so player lists rendered empty. Applied to
-- production on 2026-11-27 as `restore_athletes_status`.
--
-- Added without a default first so existing rows stay NULL: the values held
-- before 102 are not restored by this script. The default applies to new rows.
--
-- Drop the column again only in a later migration, run after the code that no
-- longer selects it has been deployed to production.

ALTER TABLE public.athletes ADD COLUMN status text CHECK (status IN ('available','rehab'));
ALTER TABLE public.athletes ALTER COLUMN status SET DEFAULT 'available';
NOTIFY pgrst, 'reload schema';
