# Manuscript deletion

Writers can permanently delete their own unpublished manuscripts from Account → My manuscripts.

The action is available for drafts, submitted manuscripts, returned manuscripts, approved manuscripts and declined manuscripts. A confirmation explains that the manuscript's submission history, revisions and linked Beta Reading rounds (including invitations, frozen sections, comments, feedback and progress) are removed with it.

Published editions cannot be deleted from the writer's manuscript desk. They require an editorial withdrawal process so public reading records and reader engagement are not silently destroyed.

The database enforces the same boundary:
- Row Level Security limits deletion to the authenticated manuscript owner and excludes published works.
- A database trigger blocks deletion when the manuscript is published or has a public catalogue record.
- The manuscript-to-Beta-Round foreign key cascades so a linked private reading room does not leave a manuscript undeletable.

The confirmation is permanent. Writers should export any manuscript or submission passport they want to keep before deleting it.
