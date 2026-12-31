# Supabase migration history reconciliation

Reviewed: 31 December 2026

## Current state

The live Supabase project reports 66 applied migrations. The active repository migration directory contains 44 migration files after reconciliation. Every active local migration now matches a recorded production migration by name and version.

Twenty-two older migrations are recorded in production but their original SQL files are not present in the current repository. They are listed below for traceability. Their absence does not mean they are pending: Supabase reports them as already applied.

The missing historical source files were not recreated from guesses. Do not reset the production database or attempt to rebuild its schema from this incomplete historical folder. Recover the original SQL from an authoritative backup before claiming the repository is a fully reproducible database history.

## Historical migrations with no source file in the current repository

- 20261222092550 reading_room
- 20261222093509 writer_accounts
- 20261222195013 community_studio
- 20261222201407 revisions_privacy_categories_audit
- 20261223070201 site_loader
- 20261223073203 one_time_exact_file_upload
- 20261223113709 contributor_profiles
- 20261223114046 magazine_letters_quotes
- 20261223114647 covers_and_photos
- 20261223122131 lockdown_private_tables_rls
- 20261223122440 private_manuscript_storage_and_image_formats
- 20261223122456 index_public_foreign_keys
- 20261223122515 optimize_rls_auth_uid_initplans
- 20261223122527 optimize_work_visibility_policy
- 20261223161059 add_reader_progress
- 20261223201427 enable_realtime_for_community_content
- 20261226194429 messaging_safety_and_cleanup
- 20261228072451 create_wordsmith_group_messaging
- 20261228072503 harden_wordsmith_messaging_rls
- 20261228072550 grant_private_messaging_policy_access
- 20261228072634 refresh_messaging_inbox_activity
- 20261228155312 expand_screenplay_production_assets

## Reconciliation actions

- Six active migration filenames were aligned with their exact production version numbers without changing their SQL.
- Two idempotent permissions migrations were applied and recorded in production, then added to the repository with matching version numbers.
- The private `dm_participants` table was added to the Supabase Realtime publication so a member's own read-receipt changes can refresh unread badges across devices. Its existing RLS policy remains in force.
- The obsolete v1 messaging draft was moved out of the active migration directory. Reapplying it could overwrite later, stricter messaging policies.
- Two duplicate, pre-production copies of the permissions migrations were archived outside the active migration directory.
- No tables, user rows, manuscripts, messages or policies were deleted or reset during this reconciliation.

## Remaining source-recovery task

Restore the 22 historical SQL files from a verified backup or authoritative deployment artifact. Until then, keep this manifest with the project and do not describe the database migration history as fully reproducible.
