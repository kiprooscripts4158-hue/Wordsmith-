# Wordsmith

**A home for stories, poems, plays and the people who make them.**

Wordsmith is being rebuilt as a real literary publishing platform, not a static brochure.

## Stack
- React + TypeScript + Vite
- Supabase Auth, PostgreSQL, Row Level Security and Storage
- Cloudflare Pages for the web application
- GitHub as the version-controlled source of truth

## Development
1. Install Node.js (current LTS) and npm.
2. Copy `.env.example` to `.env.local`.
3. Add the Supabase project URL and publishable key.
4. Run `npm install`, then `npm run dev`.

Never put a Supabase service-role key, database password, private manuscript, or user export in this repository. The browser may use only the Supabase publishable key; authorization must be enforced by RLS and trusted server-side functions.

## Current state
This repository is the clean Cloudflare + Supabase foundation. The previous application archives are reference material only; their legacy platform adapters and SQLite runtime are not part of this build.

## Product principles
- Drafts remain private until deliberately published.
- PDF is an import format, not the canonical manuscript format.
- Manuscripts use structured, editable content so prose, chapters, scenes and shaped poetry can retain their layout.
- No paid service is required for the initial development path. Free-tier quotas and provider limits still apply.
- Database changes must be backed up, reviewed and represented by migrations before being applied.

See [the architecture plan](docs/ARCHITECTURE.md) and [the build roadmap](docs/ROADMAP.md).
