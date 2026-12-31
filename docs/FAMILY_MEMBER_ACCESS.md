# Family profiles, durable login, and per-person permissions

## Product rules
- Every person who opens and uses Family Care signs in with their own supported Supabase Auth account (email/password).
- A family member who does not use the app or does not have a device can still have a profile. A logged-in caregiver creates and manages that person's profile.
- A profile is the subject of care information. The signed-in account that creates or edits a record is the actor.
- Care records are scoped to a subject profile. Basic family profile names are visible to household members; care information is visible only to people granted access to that profile.
- Permission settings are explicit per profile and per household account: no access, view only, or manage (manage always includes view). When a profile is linked to a login, that account receives an initial permission row that a profile manager can later change or revoke.
- The profile creator initially receives manage access. They may grant access to selected household accounts or choose everyone in the household. The profile's linked account is not an exception to these settings.
- The last manager cannot be removed. Permission changes are enforced in PostgreSQL RLS and secure RPCs, not only in the interface.
- If a profile-only family member later wants to use the app, the caregiver creates a one-time invite for that existing profile. The person signs in with their own email/password account and claims the invite. The existing profile and care history are preserved.
- No shared accounts, anonymous sign-in, or PIN-only authentication.

## Database implementation
Migrations: `20261231061501_family_login_profiles_permissions_audit.sql`, `20261231061533_permanent_auth_restrictive_rls.sql`, `20261231061550_permanent_auth_rls_claim_guard.sql`, and `20261231061756_explicit_profile_permissions.sql`.

- `family_profiles`: household people, optionally linked to `auth.users`.
- `family_profile_permissions`: per-profile, per-user view/manage permissions.
- `subject_profile_id`: added to care tasks, task logs, appointments, appointment preparations, medications, and medication logs.
- `family_care_audit`: protected insert/update/delete history with actor ID, subject profile, timestamps, and before/after snapshots.
- Actor columns are stamped by database triggers. Client-supplied creator/recorder IDs are not trusted.
- Child logs/preparation rows inherit the subject profile from their parent record.
- Legacy care rows are not assigned to a person by guesswork. Rows without a subject remain marked as legacy and are only visible within their household; edits are restricted to their creator or household owner.
- Private invite and credential tables use RLS. The unused PIN credentials/functions from the earlier draft are removed.
- `create_household` is exposed as a SECURITY INVOKER wrapper over a private, authenticated SECURITY DEFINER implementation that rejects anonymous users.

## Invitations
- A manager can create an invite for an existing profile that has no linked account.
- Tokens contain 256 bits of randomness, are stored as SHA-256 hashes, expire after seven days, and are single-use.
- The token is carried in the URL fragment and temporarily retained in browser local storage so email confirmation can return to the same browser without putting the token in a query string.
- Accepting an invite requires a non-anonymous, signed-in account. Claiming links the account to the existing profile and adds it to the household.

## Release checks
- Verify signup, email confirmation, login, logout, and invite claim with separate real accounts.
- Verify that a profile-only person can be created without creating an Auth account.
- Verify view-only users can read but cannot insert/update/delete care records.
- Verify users without profile access cannot read care rows through the REST API or direct RPCs.
- Verify managers can create, update, and manage permissions only for profiles they manage.
- Verify the last manager cannot be removed.
- Verify a later account link preserves the existing profile ID and care history.
- Verify cross-household access is rejected.
- Verify actor IDs and audit rows are correct on insert, update, and delete.
- Verify the household creator does not automatically gain access to every other profile.
- Verify no app flow calls `signInAnonymously` or requests a PIN.

## Known operational note
Supabase's Anonymous Sign-Ins provider may remain enabled in project settings if it cannot be changed through the available project connection. This app does not call anonymous sign-in, and database helpers reject anonymous users for household and care access.
