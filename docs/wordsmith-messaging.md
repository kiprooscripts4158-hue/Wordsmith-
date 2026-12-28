# WORDSMITH Messages

The Messages workspace is a separate, authenticated area of WORDSMITH.

## Included in v1

- One-to-one conversations between signed-in WORDSMITH members.
- Group conversations with a name, description and multiple invited members.
- Message history and live updates while a conversation is open.
- Published-work attachments in messages. A shared book opens its WORDSMITH reader.
- Full-width desktop inbox and a full-screen mobile inbox/conversation flow.

## Data model

- `dm_conversations`: direct/group conversation metadata and optional linked published work.
- `dm_participants`: membership, role and per-member last-read timestamp.
- `dm_messages`: sender, text, optional published-work reference and timestamps.

All three public tables have RLS enabled. Conversation and message reads are participant-scoped. New conversations must be created by the authenticated creator; the creator can add the initial members. Message inserts require both an authenticated sender identity and active membership. Private helper functions live outside the exposed API schema and use a fixed search path. Message inserts update the conversation timestamp through a database trigger.

## Verification notes

The live schema was applied to the WORDSMITH Supabase project and checked for RLS and table presence. Production delivery still depends on the repository build and Cloudflare Pages workflow passing. An authenticated multi-account send/receive test is required before declaring end-to-end messaging fully verified.
