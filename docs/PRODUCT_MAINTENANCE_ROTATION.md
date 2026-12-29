# WORDSMITH product-maintenance rotation

Updated: 2026-12-29

## Cycle policy
Review one major product area per maintenance run. Do not repeat an area until each area below has had a review. A review may conclude that no safe code change is justified. Keep production database and deployment changes behind explicit approval.

## Rotation backlog
- [x] Reading Room: Continue Reading reliability and accessible progress feedback reviewed 2026-12-28; PR #137 remains open and unmerged.
- [x] Writer's Studio: local draft recovery status accuracy and stale-backup cleanup reviewed 2026-12-29; PR pending.
- [ ] Publishing House: author-facing submission transparency and editorial workflow audit.
- [ ] Community: feed, discovery, messaging, notifications and moderation audit.
- [ ] Owner Centre: privacy, audit trails, operational controls and restore readiness.
- [ ] Reader experience: catalogue discovery, reading controls, annotations and offline sync.
- [ ] Beta Reading: private-round access, invitation lifecycle and feedback integrity.
- [ ] Industry pathways: opportunities, rights, adaptation and collaboration foundations.

## Completed run log

### 2026-12-29 — Writer's Studio
- Inspected current main commit `720dee139f25235fa2c8acb361697907ff62d028`; production build and Cloudflare deployment workflows for that commit were successful.
- Reviewed `CreativeStudio.tsx` local recovery and existing Supabase data contracts.
- Found that the new-section editor always claimed the draft was backed up, even before the debounce completed or when browser storage failed. Emptying the editor also left an old local recovery copy behind.
- Improvement: show truthful checking, backing-up, saved, recovered and failure states; clear stale local recovery when the new-section editor is emptied; confirm the successful server save separately.
- Frontend-only; no database changes, no destructive server operations, no production deployment.
- Feature branch: `feature/studio-draft-recovery-feedback-2026-12-29`.
- Commit: `e310c1e32f98241e3867b8d097616906099fb933`; test update: `f0e1baf1b4ed08ae14a9deb7df7d4832cd32cb7c`.
- CI and preview verification pending at time of log update.

### 2026-12-28 — Reading Room
- Inspected repository and production deployment workflows before selecting work.
- Improvement proposed in PR #137: accessible reading progress and a retryable Continue Reading load failure state.
- PR #137 is still open and unmerged; Cloudflare preview comments report successful preview deployment, but a separate worker build comment also reported a failed build. Do not treat it as production-ready without resolving the discrepancy.
