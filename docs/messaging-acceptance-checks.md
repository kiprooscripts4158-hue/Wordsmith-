# Messaging acceptance checks

Before release, verify the Messages portal with two separate signed-in WORDSMITH accounts.

1. Open the Messages destination from desktop navigation and the mobile bottom bar.
2. Search for a second member by profile name.
3. Create a one-to-one conversation and exchange messages in both directions.
4. Create a named group, invite at least two other members, and exchange messages.
5. Attach a published WORDSMITH work to a message and open its reader link.
6. Confirm an account outside the conversation cannot read its messages.
7. Confirm a group member cannot add themselves as an administrator.
8. Confirm the inbox reloads and retains the conversation history.

Database policy smoke test was run inside a transaction and rolled back. A temporary group, two participant rows and a message were created under the authenticated role; the invited member could read the message. No test rows were retained.

A successful frontend build is not a substitute for the live two-account acceptance test.
