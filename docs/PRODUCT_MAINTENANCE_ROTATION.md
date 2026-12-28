# Wordsmith product-maintenance rotation

Updated: 2026-12-28

## Cycle policy
Review one major product area per maintenance run. Do not repeat an area until each area below has had a review. A review may conclude that no safe code change is justified. Keep production database and deployment changes behind explicit approval.

## Rotation backlog
- [x] Reading Room: Continue Reading reliability and accessible progress feedback (2026-12-28; feature branch; PR pending).
- [ ] Writer's Studio: draft recovery, autosave and version comparison audit.
- [ ] Publishing House: author-facing submission transparency and editorial workflow audit.
- [ ] Community: feed, discovery, messaging, notifications and moderation audit.
- [ ] Owner Centre: privacy, audit trails, operational controls and restore readiness.
- [ ] Reader experience: catalogue discovery, reading controls, annotations and offline sync.
- [ ] Beta Reading: private-round access, invitation lifecycle and feedback integrity.
- [ ] Industry pathways: opportunities, rights, adaptation and collaboration foundations.

## Completed run log
### 2026-12-28 — Reading Room
- Inspected main branch, latest commit and deployment workflow state before choosing work.
- Latest repository commit at inspection: 2e39deff9b8e5ed0610d9839e0232098a047d98c.
- Build workflow #826 and Cloudflare Pages deploy workflow #327 completed successfully for that commit.
- Improvement: expose Continue Reading progress to assistive technology and provide a retryable failure state without implying saved reading progress was deleted.
- Frontend-only. No database changes and no production deployment.
- Feature-branch verification pending.
