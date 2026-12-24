# Wordsmith Beta Reading

## Author workflow

1. Sign in and open **Write → Beta Reading**.
2. Create a reading round from a saved manuscript or selected Writing Studio chapters/scenes.
3. Wordsmith stores a frozen copy for that round. Later edits to the source manuscript do not silently alter the copy readers are reviewing.
4. Add a separate invitation for each reader. Set a custom password, optionally restrict the invitation to the reader's account email, add a personal note, and choose an expiry.
5. Copy the invitation link and send the password separately through a private channel.
6. Keep the password somewhere safe. Wordsmith stores only a bcrypt password hash and cannot display the original password again. If it is lost, use **Change password** on that invitation. The invitation link stays the same; share the new password privately.
7. Review reader progress, private passage comments and questionnaire responses. Close a round or revoke an invitation to stop further access.
8. To remove a round entirely, open it from the round list and choose **Delete round** in Round Management. Confirm the deletion. This permanently removes that round's frozen copy, invitations, comments, feedback and progress. It does not delete the original manuscript or Studio project.

## Reader workflow

1. Open the private invitation link and sign in to a Wordsmith account.
2. Enter the separate invitation password. If the invitation is email-restricted, use the matching account email.
3. Read the frozen sections, mark sections complete, select passages for private margin comments, and answer the author's questions.
4. Submit final thoughts and an optional overall rating.

## Privacy and safety

- Beta manuscripts are not public catalogue entries or Community posts.
- The invitation password is hashed in PostgreSQL. It is never returned to the browser after creation.
- Invitation access is checked in the database, including the signed-in reader, invitation status, expiry, round status and optional email restriction.
- Reader comments, feedback and progress are visible only to that reader and the manuscript owner.
- Readers cannot edit the source manuscript or modify the frozen review copy.
- Closing a round or revoking an invitation blocks further reading and feedback writes.
- Deleting a round is owner-only and cascades only to data belonging to that round. The source manuscript or Studio project remains intact.
- The system is access control, not DRM. A reader who can view text can still copy, photograph or otherwise reproduce it. Authors should invite people they trust and avoid sharing highly sensitive material.

## Feedback principles

Beta readers report their experience as readers. The question prompts focus on clarity, pacing, character credibility, scene flow and reader engagement. They are not asked to rewrite the manuscript or replace a professional editor. Authors should give readers a reasonable deadline and treat feedback as evidence to consider, not instructions to obey.

## Current boundaries

- Invitations are created and managed inside Wordsmith; the link and password are shared by the author outside the platform.
- Email delivery is not automated.
- No DRM or screenshot prevention is promised.
- A full end-to-end test with two separate real user accounts is still required before treating the workflow as production-verified.
