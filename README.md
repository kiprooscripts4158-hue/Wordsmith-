# Wordsmith

**A home for stories, poems, plays and the people who make them.**

Wordsmith is a React + TypeScript literary publishing platform hosted on Cloudflare Pages and powered by Supabase.

## Current application features

- Supabase email/password registration and sign-in.
- Public catalogue of published works, search, cover display and reading view.
- Private writer desk listing the signed-in writer's manuscripts.
- Create and edit drafts with title, category, author name, summary and manuscript text.
- Cover image upload to the public `images` bucket. PNG and WebP inputs are converted to JPEG for the current database cover URL constraint.
- Text-based PDF import in the browser using PDF.js. Extracted text is placed in the native manuscript editor. Scanned PDFs need OCR and are not automatically recognised.
- Submit drafts for editorial review.
- Owner-only editorial queue with return, decline, approve and publish actions.
- Writer profile name and community idea submissions.
- Manuscript text preserves line breaks and blank lines.

## Stack

- React 19 + TypeScript + Vite
- Supabase Auth, PostgreSQL, Row Level Security and Storage
- Cloudflare Pages hosting
- GitHub source control and build workflow

## Environment variables

Set these in Cloudflare Pages:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Never put a Supabase secret/service-role key in the browser or commit it to this repository.

## Build

```sh
npm install
npm run build
```

## Current limitations / next development work

- The writing room currently uses a whitespace-preserving manuscript text editor, not a full chapter/scene block editor.
- PDF import extracts selectable text in the browser; it does not perform OCR on scanned pages and does not retain the source PDF as an attachment.
- DOCX import/export, advanced book-layout controls, page numbering, chapter management, screenplay/play-specific structured blocks, beta-reader invitations, comments, likes, revision comparison, moderation/report workflows and comprehensive admin settings remain future work.
- Run an end-to-end test with a real writer account and the designated owner account before public launch.

Unpublished works are stored in the private `works` table and must remain protected by the existing Row Level Security policies. The public catalogue reads only from `published_works`.
