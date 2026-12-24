# WORDSMITH production architecture reconciliation

## Canonical production application

The user-facing production site is **Cloudflare Pages** at https://kiproo.pages.dev, built from this repository's `main` branch and connected to the existing Supabase project `iqzekkiikzszwepuxrkl`. The Pages deployment workflow is `.github/workflows/deploy-cloudflare.yml` and deploys the Vite build to Pages project `kiproo`.

The separate Cloudflare Worker `white-base-d130` serves a legacy HTML document stored in `public.site_pages`. It is not the source for `kiproo.pages.dev`. Do not treat edits to `site_pages` as Pages deployments or use the Worker URL as the canonical application URL.

## Reconciliation of misplaced work

- The Worker HTML was given a basic Community route, composer, comments, reactions, reporting, owner moderation and a select-to-choice-tile enhancer. Those changes remain isolated in the legacy Worker source and its dated GitHub backups.
- The React Pages application already has the fuller Community implementation in `src/components/Community.tsx`, including feed tabs, following, saved posts, comments, reactions, reports and moderation. It also subscribes to Supabase Realtime changes for community posts, comments and reactions.
- The React portal editor uses visible choice tiles and the current branch contains no native `<select>` controls in the reviewed application components. Audio playback code has also been removed.
- The Community Realtime publication migration was applied to the existing Supabase project. Do not duplicate those tables or recreate the project.
- Keep the legacy Worker and its backups intact until the owner explicitly decides to retire it. Do not copy its single-file HTML into the React app.

## Database compatibility correction

The React editor's taxonomy includes 53 category values (for example, `Poetry: Love poetry`, `Stories: Mystery & crime`, and `Film: Feature films`). The previous `public.works_category_check` accepted only top-level values, so valid genre selections could be rejected on save. The additive migration `20261224000100_expand_works_category_taxonomy.sql` expands that check constraint without changing existing rows. The only existing work category observed during the check was `Poetry`.

## Release gate

Before promoting this PR to production, verify the Pages build, test sign-in and recovery, confirm writer saves for all 53 categories, and test Community as a visitor, writer and owner. Check RLS boundaries and mobile layout. A full PostgreSQL/Auth/Storage backup and restore test remains outstanding; do not claim it is complete.
