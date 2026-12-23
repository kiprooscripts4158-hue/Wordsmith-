# Wordsmith architecture

## Runtime
- **Browser application:** React + TypeScript + Vite.
- **Hosting:** Cloudflare Pages, connected to this GitHub repository.
- **Identity and data:** Supabase Auth + PostgreSQL + RLS.
- **Files:** Supabase Storage. Draft manuscripts must use a private bucket; only approved cover assets may be public.
- **PDF import:** browser-side extraction into a structured manuscript draft. The uploaded PDF is an import source and must not become the reader-facing canonical document.

## Data boundaries
The current Supabase project already contains the first-generation tables: `works`, `work_revisions`, `published_works`, `comments`, `marks`, `ideas`, `studio`, `profiles`, `editions`, and audit/site tables.

The current `works.body` field is plain text. The next data-model evolution should introduce a versioned structured document format (JSONB blocks) without silently reinterpreting existing text. Do not run that migration until a recoverable database backup, current schema snapshot, migration file and rollback plan exist.

## Manuscript document model (target)
A manuscript is a document with ordered blocks. Initial block types:
- paragraph
- heading
- chapter-title
- stanza
- verse-line
- dialogue
- stage-direction
- scene-heading
- act-heading
- page-break
- epigraph

Each block has a stable ID and type-specific attributes. The editor stores document structure; rendering/export applies typography and page layout separately. This protects shaped poems and dramatic scripts from being flattened into ordinary paragraphs.

## Publication lifecycle
1. Writer creates a private draft.
2. Autosave stores versioned content.
3. Writer previews the reader layout.
4. Writer submits for editorial review.
5. Editor approves or returns with a note.
6. Publishing creates/updates a public snapshot.
7. Revisions remain available to the writer and authorised editors.

Public queries must read from published snapshots, never from unrestricted draft rows.

## Security rules
- Browser receives only the Supabase publishable key.
- Never place service-role credentials in Vite variables.
- Every exposed table has RLS and deliberate policies.
- Unpublished manuscript files live in private storage with owner-scoped policies.
- Public cover images are separate from manuscript uploads.
- Privileged editorial operations require server-side authorization and audit logging.
- Do not trust profile metadata or browser-supplied role flags for authorization.

## Cloudflare Pages
Build command: `npm run build`
Output directory: `dist`
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as Pages environment variables. The values are public client configuration, not server secrets. Add any future server-only secrets only to Cloudflare's encrypted environment and never to Git.
