-- Deleting a match now removes its row. Before, the app kept a deleted match as an empty row (data null, deleted true).
-- This removes those empty rows. Run once in Supabase, after the new version of the app is live:
-- SQL Editor → New query → paste → Run.
-- The "deleted" column stays for now: an older copy of the app that is still open somewhere may send it.

delete from public.matches where deleted;
