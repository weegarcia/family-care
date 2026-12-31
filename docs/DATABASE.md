# Family Care — Live Database and Data Plan

Last reviewed: 2026-12-31  
Supabase project: `ytwaaghayvitoaxurkmu` (Singapore, existing project; no paid branch created).

## Applied migrations

The live project records these migrations:

1. `family_care_core_schema`
2. `secure_household_onboarding`
3. `consolidate_membership_insert_policy`
4. `secure_create_household_rpc`
5. `family_member_profiles_and_invites`
6. `expose_secure_family_invite_rpcs`
7. `family_profile_pin_unlock` (superseded by the final login model)
8. `family_profile_pin_state` (superseded by the final login model)
9. `family_login_profiles_permissions_audit`
10. `permanent_auth_restrictive_rls`
11. `permanent_auth_rls_claim_guard`
12. `explicit_profile_permissions`

The obsolete PIN credential table and PIN RPCs were removed by the final access migration. The private invite table remains and is accessible only through secure RPCs.

## Current public tables

| Table | Purpose |
|---|---|
| `households` | Household identity and creator |
| `household_members` | App accounts in a household |
| `family_profiles` | People represented in the household; Auth link is optional |
| `family_profile_permissions` | Per-profile view/manage rights for each app account |
| `care_tasks` | Care task definitions, scoped to a subject profile |
| `care_task_logs` | Dated task events; subject inherited from task |
| `appointments` | Appointments, scoped to a subject profile |
| `appointment_preparations` | Preparation rows; subject inherited from appointment |
| `medications` | Medication reference information, scoped to a subject profile |
| `medication_logs` | Medication events; subject inherited from medication |
| `family_care_audit` | Actor, subject, action, timestamps, and before/after snapshots |

Private schema:
- `private.family_invites`: hashed one-time invitation tokens; RLS enabled; no direct API table access.
- `private.family_profile_credentials`: removed; PIN-only login is no longer used.

## Subject and actor model

- `subject_profile_id` identifies whose care information a row belongs to.
- `created_by` / `recorded_by` / `updated_by` identify the signed-in account performing the action.
- The database overwrites creator/recorder IDs from the authenticated session.
- Child log/preparation rows inherit the subject from the parent record.
- Composite household-aware foreign keys prevent cross-household or mismatched parent/subject links.
- The audit table captures insert/update/delete actor and snapshots.

Legacy rows with no subject are not assigned by guesswork. They remain unassigned until explicitly reviewed.

## Current data counts

- Households: 1
- Household app accounts: 1
- Family profiles: 1
- Profile permission rows: 1
- Care tasks, task logs, appointments, medications, medication logs, audit rows: 0

No real care or medication information has been entered.

## Planned shared-family data

Still not implemented: family notes/messages, general household chores, shared calendar/events, recipient-only replies, per-member notifications/read states. These should reuse the same household/account model and enforce permissions in RLS. Do not duplicate appointment records already stored in `appointments`.

## Planned medication inventory

Not implemented:
- medication batches with expiry and received quantity;
- stock movement ledger with actor, timestamp, reason, and idempotency key;
- refill lead-time settings;
- verified medication alternatives.

Do not deduct stock merely because a reminder appears. Only a confirmed actual dose/dispensing event may create a stock movement. Expired batches are excluded from usable stock.

## Migration rules

- Use additive migrations and keep the SQL file committed with the code.
- Never assign old care records to a person by inference.
- Recheck RLS, foreign keys, and Security Advisor after each access-control change.
- No paid Supabase branches or extra services without explicit approval.
