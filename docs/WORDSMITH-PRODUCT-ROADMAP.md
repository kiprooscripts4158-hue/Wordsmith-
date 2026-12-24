# WORDSMITH: Product North Star and Delivery Roadmap

## Product promise

WORDSMITH should help an African creator move from an idea to a finished work, from a finished work to publication and readership, and from publication toward sustainable creative opportunities and screen adaptation.

The platform is not a social feed with a text editor attached. It is a literary and creative-industry system with distinct experiences for readers, writers, editors, publishers and collaborators.

## Product principles

1. **Author ownership:** writers retain authorship and rights. Publication, licensing and adaptation require explicit consent and traceable records.
2. **Reader-first design:** the public home is a catalogue and discovery entrance. Reading opens in a dedicated, comfortable full-page environment.
3. **Privacy by default:** drafts, private notes, submissions and collaboration rooms remain protected by RLS.
4. **African-first, global-ready:** support African literary forms and voices without restricting readership to one region.
5. **Real opportunities only:** listings must carry a verifiable source, eligibility, fee/pay details where available, deadline and last-checked date.
6. **Build on the existing stack:** Cloudflare Pages project `kiproo` and Supabase project `iqzekkiikzszwepuxrkl` remain canonical. The Worker `white-base-d130` remains a separate legacy app.
7. **No false completion claims:** a feature is complete only after its UI, database permissions, failure states and cross-account behaviour are tested.

## Current foundation

The existing React application already contains public reading/catalogue portals, writer accounts and manuscript drafts, editorial review and publication, a writer-facing submission timeline, reader bookmarks/progress/annotations, offline reading support, contributor profiles, community features, owner moderation, and a Creative Studio with private projects, sections, revision snapshots, discussions, collaborator invitations and project story-bible boards. Personal data export includes private writing, project boards and submission history.

The Creative Studio expansion in this release adds poetry collections and stage plays alongside stories and screenplays. Poetry projects are organised into stanzas, stories into chapters, plays into acts and screenplays into scenes. Private project boards now hold character profiles, location dossiers, timeline events and research notes, with database policies limiting access to project owners and invited members.

## Delivery sequence

### Phase 1: Stabilise the literary home and Reading Room
- Keep the public homepage focused on published works and discovery.
- Ensure each literary form has a clear portal and genre-specific browsing.
- Make each work open in a full-page reader, not a floating card.
- Complete mobile, accessibility, low-bandwidth, empty-state and error-state testing.
- Improve author identity pages and work bibliographies.
- Validate search ranking, shareable links and metadata.

### Phase 2: Complete the Writer's Studio
- Form-specific writing workspaces for poetry, prose, plays and screenplays.
- Structured stanza, chapter, act and scene organisation.
- Character, location, timeline and research boards.
- Word goals, project milestones and progress summaries.
- Conflict-safe autosave and offline recovery.
- Revision comparison and restore points.
- DOCX, TXT, PDF and EPUB workflows with honest format limitations.
- Optional beta-reader and editor collaboration with explicit roles.

### Phase 3: Build the publishing house
- Submission lifecycle with received, assigned, in-review, revision-requested, accepted, declined and scheduled states.
- Editorial assignment and private editorial notes.
- Line-anchored feedback and author revision rounds.
- Consent, rights, publication date and withdrawal records.
- Digital edition production and publication history.
- Clear author communication and status history.

### Phase 4: Establish the African literary marketplace
- Verified calls, competitions, residencies, grants and fellowships.
- Opportunity source links, eligibility, fee, award/pay information, deadlines and checked dates.
- Writer application tracker and reminders.
- Digital book sales, distribution and licensing only after payments, tax, refunds, fraud and author accounting are designed.
- Transparent earnings and royalty statements. Never simulate earnings.

### Phase 5: Develop Screen and adaptation
- Industry-standard screenplay editor and formatting.
- Loglines, synopses, treatments and pitch packs.
- Private producer/filmmaker profiles and controlled project access.
- Adaptation requests, rights negotiations and permission history.
- Author-controlled access and no automatic transfer of rights.

### Phase 6: Community and creative industry
- Critique exchange with quality safeguards.
- Writing circles, workshops, mentorship and events.
- Competitions and challenges with published rules and judging criteria.
- Moderation, reporting, appeals, blocking and anti-spam controls.
- Reputation based on helpful participation, not volume.

### Phase 7: Owner centre and platform resilience
- Role-based owner/editor/moderator controls.
- Audit history, storage management, content review and analytics.
- Verified backup/restore procedures for database, Auth and Storage.
- Security advisor remediation, SMTP and password recovery testing.
- Accessibility, privacy, export and account deletion workflows.
- Localization foundations for English and Kiswahili, with additional languages only when properly supported.

## Release gates

A release is not production-ready until:
- CI build and dependency checks pass.
- Database migrations are additive, tracked and verified.
- RLS and Storage permissions are tested as anonymous, writer, collaborator, editor and owner.
- No user can read another writer's private draft or private notes.
- A full backup and restore drill has been completed.
- Login, password recovery, publishing, unpublishing and account export paths have been tested.
- Mobile, offline, slow network, empty and error states have been checked.
- The live Cloudflare Pages deployment is verified at `https://kiproo.pages.dev`.

## Explicit non-goals until separately approved

- Replacing Cloudflare Pages or Supabase.
- Creating another disconnected app.
- Resetting or deleting existing user data.
- Spending money on paid infrastructure.
- Launching payments or royalty claims before legal, tax and accounting design.
- Publishing fabricated opportunities, testimonials, metrics or earnings.
- Adding audio features or Google sign-in.
