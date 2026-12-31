# Family Care — Live Security Baseline

Last reviewed: 2026-12-31  
Project: existing Family Care Supabase project, Singapore region.

## Authentication model

- Every person who actually uses the app signs in with their own email/password account.
- A person who does not use the app or has no device can remain a profile-only family member.
- Anonymous sign-in is not used by the frontend. Database authorization rejects anonymous users by checking `auth.users.is_anonymous`; restrictive RLS policies also check the JWT `is_anonymous` claim.
- Password reset is supported through Supabase Auth email recovery.
- No shared account and no PIN-only login.

## Profile and care access

- Basic family profile names are visible to household members.
- Care information is scoped by `subject_profile_id`.
- `family_profile_permissions` stores explicit per-profile, per-account access:
  - no access;
  - view only;
  - manage (includes view).
- The profile creator initially receives manage access. The manager can grant selected app accounts or everyone in the household.
- A linked account is not exempt from the permission settings. Its access is represented by a permission row and can be changed by a profile manager.
- The last manager cannot be removed.
- The household creator does not automatically gain access to unrelated profiles.
- Access checks are enforced by RLS and private SECURITY DEFINER functions, not by the interface alone.

## Care data integrity and audit

- `subject_profile_id` exists on care tasks, task logs, appointments, appointment preparations, medications, and medication logs.
- Composite household/profile foreign keys prevent a record from referring to a profile in another household.
- Child logs/preparations inherit their subject profile from the parent; composite parent references keep the relationship aligned.
- Database triggers stamp the actual creator/recorder/updater using `auth.uid()`.
- `family_care_audit` stores actor, subject, action, timestamp, and before/after snapshots.
- Existing unassigned care rows are not automatically attributed to a person. Legacy rows remain unassigned and are editable only by their creator or household owner.

## Live verification performed

- Confirmed RLS is enabled on the 11 public household/profile/care tables.
- Confirmed private invite table RLS is enabled and direct access is denied.
- Confirmed public onboarding/profile/permission RPCs are executable by authenticated users and not by anon.
- Simulated a permanent account: it can read its permitted profile and has manage permission.
- Simulated an anonymous JWT claim: profile and care table reads returned zero rows.
- Created a test profile, care task, and task log in a rolled-back test; confirmed subject IDs, actor IDs, and two audit entries.
- Confirmed the last-manager guard rejects removing the only manager.
- Tested invite creation and token format in a rolled-back transaction.
- Removed all test records; current project contains one household, one app account, one profile, and one permission row. No care/medication records or audit rows remain.
- Full two-account/browser tests are still pending.

## Security Advisor findings and cost-aware decisions

Two warnings remain in Supabase Security Advisor:

1. **Anonymous Access Policies** — the project-level Anonymous Sign-Ins provider is still enabled. Supabase anonymous users share the `authenticated` database role. The app does not create anonymous sessions, and restrictive JWT policies plus the database `is_anonymous` check reject them; a direct SQL test confirmed no profile/care rows are returned for an anonymous claim. The available Supabase connection does not expose the Auth provider toggle. To clear the advisor warning, turn off **Allow anonymous sign-ins** in Supabase Dashboard → Authentication → Sign In / Providers. This is a free setting change.
2. **Leaked Password Protection Disabled** — Supabase documents this protection as available on the Pro plan and above. We are not upgrading or adding cost. The app enforces an eight-character minimum in its forms, but the project-level leaked-password check remains disabled.

## Release gate

Do not enter real medical details or invite the whole family until separate-account tests confirm view-only, manage, revoke, invitation claim, cross-household isolation, and mobile Safari behavior.
