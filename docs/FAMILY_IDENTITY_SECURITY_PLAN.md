# Family identity and access hardening plan

Status: implementation planning on `feat/family-identity-hardening`. This document does not authorize production rollout. Keep PR #2 draft and do not merge it until the gates below pass.

## Product decisions

- Initial household size: six people. The schema and UI must allow adding more later; six is a starting household size, not a hard cap.
- Every person has one household profile and one durable identity, whether or not they own an email address or phone.
- A person may sign in on a personal phone and on the shared household device.
- Email or phone verification is optional and used only when the person actually owns and can access that contact method.
- People without either contact method must still have a durable account and a recovery path that does not depend on the original browser.
- PIN is a local convenience lock for a selected profile on a shared device. It is not server authentication, account recovery, or permission.
- Access to each person's care information is configured independently. The choices must include selected people and everyone in the household, with view/edit rights independently selectable.
- No paid SMS provider or paid Supabase branch is required for the initial design.

## Findings from the live project inspection (2026-12-31)

1. PR #2 is still open and draft. Its invite flow creates Supabase anonymous users and stores a bcrypt PIN, but anonymous sessions cannot be recovered after sign-out, browser data clearing, or moving to another device.
2. The current operational-table RLS policies allow every household member to manage every row in care tasks, task logs, appointments, appointment preparations, medications, and medication logs. The `viewer` role does not make those policies read-only.
3. Those care tables currently have `household_id` but no person/profile subject column. There is no way to enforce per-person care permissions in RLS yet.
4. The current Security Advisor reports anonymous access policies on the household and care tables, plus a warning for `public.create_household` being executable as SECURITY DEFINER and leaked-password protection being disabled. These must be reviewed; do not dismiss anonymous-access warnings as harmless.
5. The invite claim currently inserts the invitee as `viewer`, but that does not protect the rows because the operational RLS policies only check household membership.

## Identity design to validate before implementation

Supabase Auth's built-in password sign-in expects an email or phone identity; it does not provide native username-only password sign-in. Anonymous Auth is not a permanent identity. The preferred low-cost direction to spike is:

- A server-only Edge Function creates a normal, permanent Supabase Auth user for a no-contact family member using an opaque, non-deliverable internal email alias under a reserved `.invalid` domain, with a strong password chosen during secure account setup. The alias is an internal Auth identifier only; never present it as a real email address or send mail to it.
- The family-facing login uses a household member code plus password. A server-side lookup resolves the code to the internal Auth identifier, with rate limiting, generic error responses, and no account enumeration.
- The browser then obtains a normal Supabase Auth session using the Auth password flow. The service-role key remains only in the Edge Function secret store and is never sent to the browser.
- A real, verified email or phone may later be linked to that same Auth user for recovery. It must not create a second profile or duplicate identity.
- For a shared device, the user selects their profile and enters the local PIN after the device has an authenticated session. Switching profiles must clear the prior private view and re-check server permissions. Do not store a shared household-wide session that silently impersonates multiple people.
- Recovery for a no-contact member must use a high-entropy, one-time recovery code or a verified household-assisted recovery flow with explicit owner/member confirmation, audit record, revocation of prior sessions, and credential rotation. A six-digit PIN is not a recovery secret.

This is a candidate architecture, not yet approved as technically proven. Before adopting it, run a disposable test that confirms the current hosted Supabase Auth accepts the reserved alias domain, creates a permanent non-anonymous user, allows password sign-in, and does not trigger email delivery. If the Auth server rejects the alias or its semantics are unsafe, stop and evaluate a different supported identity provider/protocol rather than bypassing Supabase Auth or implementing a custom JWT/session issuer.

## Data authorization model required before rollout

- Add a nullable-then-backfilled person/profile subject reference to care records (tasks, appointments, medications, and their logs/preparations) with composite constraints ensuring the subject belongs to the same household.
- Add per-person access grants with explicit `can_view` and `can_edit` flags, household-scoped grant management, and a clear representation of “everyone in this household”.
- RLS must check the authenticated, non-anonymous user and the grant for the target person's profile on every read/write. Writes must check both `USING` and `WITH CHECK`; child rows must be tied to the same parent and household.
- Keep shared household content separate from person-specific care data. Do not grant access to an entire household's care records just because a user is a household member.
- Record security-sensitive actions: invite created/claimed/revoked, profile linked, recovery, PIN changes/resets, permission changes, member removal, and profile/device switches where feasible.
- Preserve existing records during migration. Existing records must be assigned to a person only where the relationship is unambiguous; otherwise keep them in a clearly marked household-wide/unassigned state until a family member confirms ownership. Never guess whose medical record it is.

## Delivery sequence and release gates

1. Validate the no-contact permanent-identity proof of concept on a disposable test identity; do not touch existing family member accounts.
2. Design and migrate person-subject relationships and per-person grants; add cross-household and anonymous-user denial tests.
3. Replace the current anonymous invite claim with a secure, one-time invitation that creates/claims a permanent identity and supports recovery/device linking.
4. Implement profile selection, safe shared-device switching, local PIN lock, and optional verified contact linking.
5. Test six-person household flows, more than six members, personal device + shared device, revoked invites, lost device/recovery, wrong PIN lockout, cross-profile isolation, and viewer/edit permission combinations.
6. Re-run Security Advisor and verify all remaining findings are understood and either fixed or explicitly accepted with documented rationale.
7. Only then update PR #2 or open a final PR, request review, and consider production rollout. No migration is applied to production as part of this planning step.

## Explicit non-goals

- No SMS as a mandatory login or recovery method.
- No paid infrastructure or Supabase development branches.
- No public/community accounts.
- No fixed six-member limit.
- No use of a PIN as the only credential for server access.
