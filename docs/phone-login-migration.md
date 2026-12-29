# Migration: optional email

People now sign in with a phone number, and email is optional. The old unique index on `users.email` counts a
missing address as a value, so it lets **only one** account go without an email. This migration replaces it.

|        | Index          | Covers                             |
| ------ | -------------- | ---------------------------------- |
| Before | `email_1`      | every account, with or without one |
| After  | `unique_email` | only accounts that have an email   |

It changes indexes only. Accounts, passwords and sessions are not touched, and nobody is signed out. Emails stay
unique throughout, because the new index is ready before the old one is removed. It is safe to run twice.

## Before the migration

The new server version starts normally on an old database. It builds `unique_email` next to `email_1` and logs a
warning. Everyone can sign in, but once one account has no email, further registrations without one fail with
"These details are already in use". Run the migration soon after deploying.

## Steps

Run these in `server/`. The scripts use `MONGODB_URI`, so check which database that is.

1. Take a backup or an Atlas snapshot.
2. Check. This only reads, and prints the database, the counts and any problems:

   ```
   npm run migrate:optional-email
   ```

3. If it lists problems, correct those accounts first. The migration refuses to run while there are any:
   - **empty email**: remove the field
   - **capitals or spaces**: the owner cannot sign in with that address. Store it in lower case
   - **same email or phone**: decide which account keeps it
   - **phone missing or in another form**: store it as `+91XXXXXXXXXX`, or the owner cannot sign in
4. Migrate. Copy the target from the `Database:` line:

   ```
   npm run migrate:optional-email -- --apply --confirm=<host>/<database>
   ```

5. Check again. It should show `hasOldIndex: false` and `hasNewIndex: true`.

## Going back

1. Stop the new server, or it will build `unique_email` again and accept accounts without an email.
2. Run:

   ```
   npm run migrate:optional-email -- --rollback --confirm=<host>/<database>
   ```

3. Deploy the earlier version.

The rollback refuses to run while any account has no email, because the earlier version requires one. Either add
an address to those accounts, or keep the new version and correct the problem there. Restoring the backup also
works, but loses everything recorded since.
