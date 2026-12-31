# Manuscript and published-work deletion

Writers can permanently delete their own work from Account → My manuscripts (or Write → My manuscripts).

Each entry has a visible **Delete manuscript** or **Delete published work** action. The writer must confirm before deletion.

For a published work, deletion removes the public catalogue edition and its linked reading-page comments, bookmarks, annotations, reading progress, promotion posts, submission history, revisions and Beta Reading records. Community posts and direct messages that mentioned the work remain, but their link to the deleted edition is cleared. This action cannot be undone.

The database enforces ownership:
- Row Level Security allows an authenticated writer to delete only rows they own.
- A database trigger independently rejects deletion of another writer's published work.
- Deleting the owned manuscript cascades to its public edition and dependent reader records, while foreign-key rules preserve community posts and messages without the deleted work reference.

Writers should export any manuscript or submission passport they want to keep before deleting it.
