# WORDSMITH

**A home for stories, poems, plays and the people who make them.**

WORDSMITH is an African literary and creative-industry platform built with React, TypeScript, Vite, Cloudflare Pages and Supabase. Its long-term purpose is to support the full creative journey: discovery, drafting, development, editorial review, publication, readership, rights and adaptation.

## Production architecture

- **Production frontend:** Cloudflare Pages project `kiproo`, served at https://kiproo.pages.dev
- **Source repository:** https://github.com/kiprooscripts4158-hue/Wordsmith-
- **Backend:** existing Supabase project `iqzekkiikzszwepuxrkl`
- **Legacy frontend:** Worker `white-base-d130` is a separate legacy application. It is not the Pages frontend and is not the deployment target for this React application.

Do not create a replacement project, reset the database, or move hosting. Preserve the existing Supabase data and the legacy Worker backups.

## Current implemented foundations

### Reading and discovery
- Public catalogue of published works with form/genre portals, search, covers and dedicated reading view.
- Reader controls for typography/theme, bookmarks, reading progress, private highlights and notes.
- Saved library, Continue Reading and offline reading support.
- Reader comments and contributor profiles/directory.

### Writing and manuscript management
- Private writer desk with manuscript drafts and version-aware editing.
- Manuscript categories covering poetry, fiction, drama, screenwriting and other literary forms.
- DOCX import/export and selectable-text PDF import.
- Cover image uploads with database-enforced URL constraints.
- Editorial submission, return, approval, decline and publication workflow.
- Writer-facing submission timeline with status changes and editorial feedback history.

### Creative Studio
- Private creative projects for poetry, stories, stage plays and screenplays, organised into stanzas, chapters, acts and scenes.
- Section revision snapshots, project discussion and collaborator invitations.
- Project story-bible boards for characters, locations, timeline events and research, protected by membership-aware RLS.
- Private writing desk for standalone poems, character dossiers and research notes.
- Personal data export includes private writing, project boards and submission history.
- The new database changes are additive and preserve existing projects and their existing access policies.

### Community and administration
- Community posts, comments, reactions, follows, saves and reports.
- Realtime refresh for public community content.
- Owner moderation and promotional campaign controls.
- Profile and privacy controls.

## Stack and environment

- React 19 + TypeScript + Vite
- Supabase Auth, PostgreSQL, Row Level Security, Storage and Realtime
- Cloudflare Pages
- GitHub Actions deployment

Cloudflare Pages environment variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Never expose a Supabase service-role or secret key in browser code or commit one to the repository.

## Build

```sh
npm install
npm run build
```

## Product roadmap

The roadmap is staged. Features below are not to be represented as live until implemented and tested.

1. **Literary home and Reading Room:** fast mobile reading, separate form portals, author pages, reliable search, discovery, accessibility and reader retention.
2. **Writer's Studio:** poetry, prose, drama and screenplay workspaces; chapters/scenes/stanzas/acts; character, setting and timeline boards; writing goals; safe autosave/offline recovery; version comparison; imports and exports.
3. **Publishing house:** transparent submissions, editorial assignments, private feedback, revision requests, acceptance, publication scheduling, author consent and rights records.
4. **African literary marketplace:** verified opportunities, digital editions, purchases, distribution, licensing and transparent earnings/royalty statements. No invented calls, prices or opportunities.
5. **Screen and adaptation:** screenplay development, pitch materials, private producer access, adaptation requests, rights permissions and project tracking.
6. **Community and industry:** workshops, critique exchanges, mentorship, events, competitions and collaboration, with moderation and abuse controls.
7. **Owner centre and hardening:** audit trails, moderation, privacy, backups, restore drills, security review, analytics and operational controls.

## Security and release rules

- Unpublished manuscripts remain private under database Row Level Security.
- Public catalogue reads from `published_works`, not the private manuscript table.
- Never make a private table public to simplify UI access.
- Authorization belongs in database policies and trusted server-side code, not hidden frontend controls.
- No destructive migration, data reset, paid service, hosting migration or irreversible action without explicit approval.
- Backups must include PostgreSQL data/schema, Auth state and Storage object bytes. A database dump alone is not a complete backup.
- Do not claim full QA until distinct reader, writer, editor and owner journeys have been tested.
