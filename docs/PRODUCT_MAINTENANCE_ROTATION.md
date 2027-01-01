# Wordsmith product maintenance rotation

Last updated: 2026-12-31

## Current cycle

| Major feature | Review state | Notes |
|---|---|---|
| Reading Room | Reviewed | Continue Reading recovery/accessibility proposal remains open as PR #137. |
| Writer's Studio | Reviewed | Draft recovery proposal remains open as PR #145; build failure requires investigation. |
| Publishing House | Reviewed | Submission-history error-state proposal is PR #147; GitHub build and Pages checks passed, Workers build reported failure. |
| Community | Reviewed today | Full-page layout improvement submitted as PR #148; CI pending. |
| Owner Centre | Pending | Review next. |
| Reader experience and offline sync | Reviewed today | Navigation preloading, cache-preserving catalogue refresh and immutable asset delivery improved in PR #169. |
| Beta Reading | Pending | Review after reader/offline. |
| Industry pathways | Pending | Review after Beta Reading. |

## 2026-12-31: Community full-page layout

- Branch: `feature/community-full-page-canvas-2026-12-31`
- Scope: remove the narrow centred max-width constraints from Community, its Feed controls and notification list; preserve responsive gutters and a full-width standalone Messages portal.
- Files: `src/styles.css`, `scripts/verify-product-contract.mjs`, this log.
- No database changes, migrations, destructive operations or production deployment.
- Verification: CI must pass before merge. Production deployment is not authorised by this maintenance run.

## Outstanding checks

- PR #137: Continue Reading.
- PR #145: Writer's Studio draft recovery.
- PR #147: Publishing House submission history.
- PR #148: Community full-page layout.


## 2027-01-01: New Year banner removal and navigation performance

- Branch: `maintenance/instant-navigation-and-remove-new-year-2027-01-01`
- Pull request: #169
- Scope: remove the retired New Year greeting/banner and its unused assets; preload lazy destinations before activation; keep cached catalogue content visible during background refresh; serve content-hashed production assets cache-first.
- Files: `src/App.tsx`, `src/main.tsx`, `public/sw.js`, `package.json`, `scripts/verify-banner-removal.mjs`, `scripts/verify-performance-contract.mjs`, `scripts/verify-product-contract.mjs`, and this log. Removed `src/components/NewYearGreeting.tsx`, `src/new-year.css`, and the obsolete greeting test.
- No database changes, migrations, production data changes, secrets or production deployment.
- Verification: the first GitHub Actions run exposed two stale assertions for the old service-worker and catalogue behaviour; both expectations were updated in commit `1186647`. The product and performance contracts plus banner-removal test passed; the launch-edition test still expected the retired banner and was corrected to verify the independent launch edition. A fresh full build and preview verification are still pending. Production remains unchanged.

## Next in rotation

- Beta Reading.
- Industry pathways.
- Revisit any outstanding Owner Centre checks only after the other major features have been reviewed.


## 2027-01-01: Homepage catalogue gallery

- Branch: `maintenance/homepage-catalogue-gallery-2027-01-01`
- Scope: remove the opening-edition hero and its countdown/manifesto/share panel; make the published catalogue the first content on Home; replace the long-form list with a compact, image-led gallery; retain catalogue search, reading actions, series status, and the existing Read/other portals.
- Presentation: short catalogue label, compact search, work count, cover image, title and author only. Responsive two-column mobile and four-column desktop gallery.
- No database changes, migrations, production data changes, secrets or destructive actions.
- Verification: a dedicated homepage-gallery regression test replaces the retired launch-edition test. Build and preview verification are pending.
- Production deployment requires explicit approval after verification.
