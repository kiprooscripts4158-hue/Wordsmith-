# Wordsmith product maintenance rotation

Last updated: 2027-01-01

## Current cycle

| Major feature | Review state | Notes |
|---|---|---|
| Reading Room | Reviewed | Continue Reading recovery/accessibility proposal remains open as PR #137. |
| Writer's Studio | Reviewed | Draft recovery proposal remains open as PR #145; build failure requires investigation. |
| Publishing House | Reviewed | Submission-history error-state proposal is PR #147; GitHub build and Pages checks passed, Workers build reported failure. |
| Community | Reviewed today | Full-page layout improvement submitted as PR #148; CI pending. |
| Owner Centre | Reviewed today | Persistent owner-panel load failure and in-place retry implemented on branch `maintenance/owner-centre-recovery-2027-01-01`; awaiting CI review. |
| Reader experience and offline sync | Pending | Review after Owner Centre. |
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


## 2027-01-01: Owner Centre recovery states

- Branch: `maintenance/owner-centre-recovery-2027-01-01`
- Scope: preserve existing owner records on failed refresh, show a persistent accessible error with an in-place retry, and distinguish an unavailable Supabase client from an empty successful response.
- Files: `src/components/ForbiddenPanel.tsx`, `src/styles.css`, `scripts/verify-product-contract.mjs`, this log.
- No database changes, migrations, destructive operations or production deployment.
- Verification: pending branch CI; production remains untouched.
