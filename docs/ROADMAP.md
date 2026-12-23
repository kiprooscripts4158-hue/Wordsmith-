# Build roadmap

## Phase 0 - Foundation
- [x] Establish GitHub source repository.
- [x] Choose Cloudflare Pages + Supabase architecture.
- [x] Add a clean React/TypeScript project scaffold.
- [ ] Generate and commit npm lockfile.
- [ ] Install dependencies and run production build/typecheck.
- [ ] Connect Cloudflare Pages to GitHub.

## Phase 1 - Safe platform core
- [ ] Snapshot Supabase schema and create recoverable backup.
- [ ] Audit every RLS policy, storage policy and SECURITY DEFINER function.
- [ ] Create migration baseline matching the existing live schema.
- [ ] Add public reader queries and account/profile flow.
- [ ] Verify draft privacy with separate owner, writer and anonymous sessions.

## Phase 2 - Writing desk
- [ ] Structured manuscript editor with chapters, scenes, dialogue, stage directions, stanzas and verse lines.
- [ ] Autosave, revision history and restore.
- [ ] Book typography presets and accessible reading preview.
- [ ] PDF import into editable blocks with a review step.
- [ ] Private manuscript file storage.

## Phase 3 - Community and editorial
- [ ] Ideas submissions and moderation.
- [ ] Comments, likes, saved works and reader profiles.
- [ ] Submission review queue and editorial notes.
- [ ] Beta-reader invitations and private chapter feedback.
- [ ] Audit log and owner dashboard.

## Phase 4 - Publishing and launch
- [ ] EPUB/PDF export and print-ready layout checks.
- [ ] Search, categories, discovery and featured shelves.
- [ ] Accessibility, mobile and performance testing.
- [ ] Security tests for draft leakage and privilege escalation.
- [ ] Cloudflare production deployment and domain configuration.

## Release discipline
A feature is not complete because a screen renders. It must pass typecheck, build, authorization tests and a real Supabase test using least-privilege accounts. Never use production manuscripts as test fixtures.
