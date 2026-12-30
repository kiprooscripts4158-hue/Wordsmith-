# WORDSMITH product-maintenance rotation

Updated: 2026-12-30

## Cycle policy
Review one major product area per maintenance run. Do not repeat an area until every major area has been reviewed. A review may conclude that no safe code change is justified. Keep production database and deployment changes behind explicit approval.

## Rotation backlog
- [x] Reading Room: Continue Reading accessibility and retryable load failure reviewed 2026-12-28; PR #137 status requires reconciliation.
- [x] Writer's Studio: new-section local draft recovery status reviewed 2026-12-29; PR #145 remains open and unmerged; its build failed at `npm run build` after product contract checks passed.
- [x] Publishing House: distinguish unavailable submission-event history from a genuinely empty timeline, reviewed 2026-12-30; PR pending CI.
- [ ] Community: feed, discovery, messaging, notifications and moderation audit.
- [ ] Owner Centre: privacy, audit trails, operational controls and restore readiness.
- [ ] Reader experience: catalogue discovery, reading controls, annotations and offline sync.
- [ ] Beta Reading: private-round access, invitation lifecycle and feedback integrity.
- [ ] Industry pathways: opportunities, rights, adaptation and collaboration foundations.

## Completed run log

### 2026-12-30 — Publishing House
- Inspected current main commit `a6be46767fffeb2ea7f6652aa6496fdd0e2b985b`.
- Latest Cloudflare deployment workflow #334 for that commit completed successfully. Its build, product contract, anonymous catalogue permission check, dependency audit, production build, Cloudflare deploy and live-response verification steps all passed.
- Reviewed the writer submission dashboard, submission-event query, timeline rendering, submission passport export and existing publication status protections.
- Found that a failed `submission_events` query cleared the event list, after which the interface displayed the same message used for a genuinely empty history. This could falsely suggest that no editorial history existed.
- Improvement: track event-history retrieval errors separately, announce the error accessibly, explain that a missing timeline does not prove the history is empty, and clear the error on a successful retry.
- Frontend-only. Existing Supabase query, schema, policies and payloads unchanged. No production database writes or deployment.
- Branch: `feature/publishing-history-reliability-2026-12-30`.
- Commits:
  - `7184539023f0315c4bfc01692a042712ff115cf2` — submission history error state.
  - `d7dd5ea6f21a849daaee232cd3f926c9b30aaedf` — product-contract tests.
  - pending — styling and rotation record.
- Verification pending GitHub Actions for the feature branch.

### 2026-12-29 — Writer's Studio
- Reviewed local recovery state and its browser storage contract.
- Improvement: truthful local backup states and stale-copy cleanup.
- PR #145 remains open and unmerged. Its workflow #859 passed product-contract checks but failed during `npm run build`; dependency audit was skipped. This must be resolved before merge.

### 2026-12-28 — Reading Room
- Reviewed Continue Reading progress accessibility and recoverable loading errors.
- PR #137 remains unmerged; its current review and CI status must be reconciled before merge.
