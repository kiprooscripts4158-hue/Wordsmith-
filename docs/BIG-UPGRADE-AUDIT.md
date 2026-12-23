# WORDSMITH Big Upgrade: verified baseline audit

Audit date: 2026-12-23

## Executive decision

Do not switch the live site to the React/Vite repository yet.

There are two distinct application sources:

1. The Worker at https://white-base-d130.kiprooscripts4158.workers.dev/ identifies its Open Graph URL in the HTML stored in `public.site_pages`. The current row has key `index`, 47,108 characters, last updated 2026-12-23 11:52 UTC. This is the single-file hash-routed application that the user identifies as the live site.
2. The GitHub repository's `main` branch is a separate React 19 + TypeScript + Vite application with a Cloudflare Pages deployment workflow targeting project `kiproo`. Its `index.html` mounts `src/main.tsx`; it is not the Worker HTML.

The React application must not replace the Worker until feature parity, data compatibility, permission parity, and migration/rollback have been proven.

A source-only copy of the current Worker HTML is preserved in branch `backup/live-worker-source-2026-12-23`, path `backups/worker-index-2026-12-23.html`. It was fetched back from GitHub and loaded into a temporary PostgreSQL restore-trial table inside a rolled-back transaction. The trial returned 47,108 characters and an exact equality match against `public.site_pages.html`. This verifies restoration of the HTML source only. It is not a full database, Auth, or Storage backup.

## Verified infrastructure

- Supabase project ref: `iqzekkiikzszwepuxrkl`; status `ACTIVE_HEALTHY`; PostgreSQL 17.12; region `eu-central-1`.
- Worker application source: `public.site_pages`, one row, key `index`.
- `private.site_history` contains five earlier HTML snapshots. The `keep_site` trigger stores the previous HTML on update and retains the latest ten.
- GitHub repository: `kiprooscripts4158-hue/Wordsmith-`, default branch `main`, public.
- React Pages deployment workflow builds with `npm run build` and deploys `dist` to Cloudflare Pages project `kiproo`.
- Supabase Storage buckets:
  - `images`: public, 5 MiB maximum, JPEG/PNG/WebP.
  - `manuscripts`: private, 25 MiB maximum, PDF only.
- No Supabase development branches currently exist.
- The inspected project currently has two Auth accounts (one owner), one non-owner account, two image objects and no objects in the private manuscripts bucket. This is not enough to run the requested five-role test with a visitor, two writers, an editor and an owner.
- The full database export, Auth backup, and Storage object-byte backup have not been produced. The Worker HTML snapshot is not a substitute.

## Worker application: what is present in source

All statuses below are source-inspection findings, not end-to-end runtime test results.

| Area | Present in Worker source | Status / limitations |
|---|---|---|
| Public catalogue | Latest published works, category tiles, title/author/summary search, cover cards | Built; search is simple substring matching, not typo-tolerant |
| Reading | Full work view, text-size and spacing controls, light/dark theme, page/scroll mode, verse-aware line rendering, screenplay monospace styling, share control | Built but untested; not dedicated layouts for every form; no persistent reading history/progress or private annotations in this UI |
| Accounts | Email/password sign-up and sign-in; age-18 checkbox on registration | Built but untested; sign-up explicitly waits for email confirmation when no access token is returned |
| Google sign-in | Helper code exists, but no active sign-in control is present in the inspected UI | Not part of the current user journey; keep disabled |
| Password recovery | No recovery flow found in Worker HTML | Not started; needs a configured email sender |
| Navigation choices | Several native select controls appear in the Writer, Studio and Magazine flows | Must be replaced with visible tiles/chips to satisfy the no-dropdown rule |
| Writer desk | Create/edit works, local browser recovery, autosave for existing drafts, optimistic version check, preview, PDF/TXT import, submit for review | Built but untested; generic textarea rather than form-specific editor; no structured chapters/scenes in this Worker UI |
| Editorial desk | Owner check, review queue, return, decline, approve/publish, unpublish, writer note, audit history display | Partially built; no editor assignment, scheduling, rights-consent record, or full message thread |
| Submission tracking | Database generates submission references and event history | Database-backed; Worker UI does not expose a complete reference/timeline workflow |
| Comments and marks | Comments, likes, saved works, comment reporting, owner hide/delete | Built but untested; no line-anchored Workshop critique |
| Contributor pages | Public profiles, profile photo, interests, bio, work listing | Built but untested; `show_name` exists in schema but Worker profile listing does not visibly enforce it |
| Magazine | Issues, editorial letters, quotes, owner editing | Built but untested |
| Studio | Private notes/items for story project, film project, character, research and poem | Built but limited; Worker UI uses the legacy `studio` table and a single notes field, not the structured project tables |
| Community | Community tables and RLS exist in database | No community route/UI found in Worker HTML |
| Reading shelf | Saved works via `marks` | Basic shelf built; no follow writers, reading circles, notifications or reading history UI |
| Challenges | No dedicated challenge journey found; incidental string matches are not evidence of a feature | Not started |
| Opportunities | No calls/prizes/fellowships tracker found | Not started |
| Screen development | Film project notes exist in legacy Studio | No logline/treatment/pitch-room/rights-request workflow |
| Owner centre | Owner role check, editorial actions, audit-log excerpt, partial JSON backup/import | Partial; no complete user/role/suspension/analytics/storage dashboard |
| Privacy and terms | About, terms and privacy pages; 18+ registration checkbox; copyright statement; account deletion | Built but untested; legal copy explicitly says it is a draft and needs legal review |
| Offline | No reliable offline-sync workflow in Worker source | Not started |
| Languages | HTML is English; no language selector or localization framework | Not started |
| Audio | No audio feature found in Worker source | Keep excluded per product brief |

## Database and permission findings

### Existing tables

The public schema contains:

- Publishing: `works`, `published_works`, `work_revisions`, `submission_events`, `audit_log`.
- Reading: `comments`, `marks`, `reading_progress`, `reading_annotations`, `reading_annotation_notes`.
- Writer and identity: `profiles`, `ideas`, `studio`.
- Structured Studio: `studio_projects`, `studio_project_members`, `studio_parts`, `studio_part_revisions`, `studio_project_comments`, `studio_project_invites`.
- Community: `community_posts`, `community_comments`, `community_reactions`, `community_follows`, `community_saves`, `community_reports`.
- Magazine and promotion: `editions`, `promotion_campaigns`, `promotional_personas`, `promotion_posts`, `promotion_events`, `promotion_activity`.
- Site source: `site_pages`.

All inspected public application tables have RLS enabled and at least one policy. The private `owners` and `site_history` tables have RLS enabled and no API policies; they are in the non-exposed private schema.

### Good foundations

- Private `works` rows are writer-scoped; owner access is controlled through `private.is_owner()`.
- Public reading uses `published_works`, separate from private drafts.
- Submission metadata is protected by database triggers and submission events are readable by the writer or owner.
- Revisions are stored when works change.
- Reading progress and annotations are owner-scoped in RLS.
- Studio projects are member-scoped at the project level.
- Manuscript bucket policies scope access to the owner's folder.
- Owner identity is held in `private.owners`, not a browser-editable profile flag.

### Gaps to resolve

1. `images` is a public bucket. The Worker explicitly uploads covers there while a work may still be a draft. A public bucket makes object retrieval public when its URL is known, even if table RLS hides the draft row. Separate private draft assets from public published covers.
2. `profiles` has a public read policy and a `show_name` column. The Worker contributor list reads profiles without visibly filtering that preference. Verify and enforce the intended visibility rule.
3. `studio_project_members.role` currently allows only `owner` and `member`. Existing member RLS generally treats every member alike for part editing and comments. This does not implement the requested co-writer/editor/reviewer/reader roles.
4. The Worker upload code uses the public images bucket; the private manuscripts bucket currently has zero objects and is not used by that editor.
5. Supabase security checks currently report leaked-password protection disabled and two callable SECURITY DEFINER functions: `public.delete_my_account()` and `public.report_comment(uuid)`. Inspect and harden deliberately; do not blindly revoke intended operations.
6. The category constraint on `works.category` allows ten legacy values. Keep the canonical form and genre model compatible with existing data; use additive columns/tables or a safe migration rather than rewriting existing categories.
7. The Worker backup button exports only works, published snapshots and revisions. Its import path only adds non-duplicate works and legacy Studio items. It is not a complete restore.
8. The terms and privacy text is a draft and needs lawyer review before being treated as final.

## Current test status

- Tested: Worker HTML source snapshot can be fetched from the backup branch and restored into a temporary SQL table with an exact 47,108-character equality match. The SQL transaction was rolled back; production content was not changed.
- Built but untested: the Worker features listed above, based on source and schema inspection only.
- Tested: a rolled-back SQL RLS simulation confirmed the owner can see the current work, an unrelated writer identity sees zero private works, and an anonymous visitor can read the published snapshot.
- Tested: a temporary draft owned by the non-owner account could not be changed to `approved`; the RLS update was rejected and the row remained `draft`. The test row and all test changes were rolled back.
- Inspected but not fully behavior-tested: remaining RLS policies, storage policies, triggers and security findings.
- Blocked: live HTTP verification and phone testing; this environment could not resolve/reach the Worker URL.
- Blocked: real multi-role test with a visitor, two writers, editor and owner. No safe test identities or live browser session are available here.
- Blocked: full export and restore proof for database rows, Supabase Auth users, and Storage object bytes. Current source snapshot does not cover those.

## Six-stage delivery status

| Stage | Scope | Current status |
|---|---|---|
| 1 | Fix and polish what exists | Audit complete; Worker source backup verified; full recoverable data backup blocked; no production changes made |
| 2 | Workshop and publishing | Submission tables/triggers exist; Workshop credit/review system and line-anchored critique not started |
| 3 | Reading, search and writer pages | Basic reader, shelf, profiles and search exist; persistent history, typo-tolerant search and form-specific layout incomplete |
| 4 | Community and Opportunities | Community schema/RLS exists but Worker UI absent; Opportunities not started |
| 5 | Shared Studio and The Screen | Structured Studio schema exists but roles need expansion; Worker UI is legacy notes; Screen workflow not started |
| 6 | Owner centre, languages and hardening | Partial owner desk; language framework, complete admin tools and security remediation incomplete |

## Required QA matrix before any live switch

Run on a 320px-wide phone and a desktop, with a guest, writer A, writer B, editor and owner:

1. Guest can browse published work but cannot access private drafts, Studio notes or submission history.
2. Writer A cannot read, edit, submit, publish or delete writer B's draft through direct REST calls.
3. Writer cannot assign themselves owner/editor permissions or modify protected review fields.
4. Editor can perform only assigned review actions; editor cannot publish unless the policy explicitly grants it.
5. Owner can review and publish, with audit events and no hidden privilege escalation.
6. A draft cover URL is not publicly retrievable before publication.
7. Two-device editing detects conflicts and never silently overwrites newer text.
8. Offline edits queue safely and reconcile without replacing server content.
9. Empty, slow, offline, server-error, double-submit and repeated-tap cases recover safely.
10. Verify the deployed Worker/Pages URL itself after every production release.

Do not claim these tests pass until they are actually run.

## Backup gate before implementation

The Worker source copy is backed up and restore-tested. The remaining required gate is a separate, off-project backup of:

- PostgreSQL schema and all application data.
- Supabase Auth user identities (not plaintext passwords or tokens).
- Storage object bytes and metadata for both buckets.
- Current Worker configuration and any non-secret deployment settings.
- GitHub main commit and current Worker source snapshot.

A full database export tool/connection and a secure external backup destination are not available through the current connected tools. Do not represent the Worker source snapshot or the five `site_history` rows as a complete platform backup. Do not perform destructive schema changes or switch hosting until this gate is satisfied.

## Product decisions to preserve

- Reader-first front door, with a prominent Write action for creators.
- No dropdowns or pop-up pickers; use visible tiles and chips.
- English and Kiswahili first; prepare localization structure for French, Portuguese and Arabic/RTL.
- No audio features and no Google sign-in.
- Free tiers first; explain limits and obtain approval before paid resources.
- Accounts restricted to adults until child safety and parental consent are designed.
- Authors retain adaptation rights; translations require author consent.
- No fake opportunity listings or invented results.


## Migration history recorded in Supabase

The connected database reports these 15 applied migrations, but the GitHub repository currently contains no corresponding migration files:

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

Before new schema work, reconstruct and commit a baseline migration history from the actual database, then add future changes as reviewed, additive migration files. Do not reset the database to replay guessed migrations.

## Backup and email service requirements

Supabase Free projects do not receive automatic daily database backups. Supabase recommends manual CLI exports and off-site copies. The CLI `db dump` excludes managed `auth` and `storage` schemas by default; Storage object bytes are not included in database backups. Therefore the source snapshot plus a public-schema dump alone is not a full project backup. See:
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/reference/cli/supabase-db-dump

A local export workflow will require the Supabase CLI, Docker/pg_dump support, and the database password entered locally (never sent in chat). Dump the `public` and `private` schemas, schema and data separately, restore into a separate local test database, and compare row counts plus representative content. Separately export the two `images` objects. Do not place private manuscript data in this public GitHub repository.

Password recovery requires a reset-request page, a change-password page, allowed redirect URLs, and a working email delivery service. Supabase's default SMTP currently only sends to project-team addresses and is limited to 2 messages/hour. A custom SMTP provider can be used on the Free plan; it requires SMTP host, port, username, password, a verified From address/domain, and SPF/DKIM/DMARC DNS records. Supabase also recommends CAPTCHA/abuse protection, particularly if email confirmations are disabled. See:
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/auth/redirect-urls
