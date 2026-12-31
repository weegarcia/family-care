# Family Care — Security Baseline

Last reviewed: 2026-12-31  
Scope: first-pass review of live Supabase policies and current frontend. No security changes were applied during this review.

## Current confirmed controls

- RLS is enabled on all eight existing public tables.
- Household membership is represented by `household_members` with roles `owner`, `caregiver`, and `viewer`.
- Private helper functions exist: `private.is_household_member(uuid)` and `private.is_household_owner(uuid)`.
- The browser frontend uses a Supabase publishable key. A service-role key must never be shipped to the browser.
- Supabase Security Advisor returned no lints at the time of the first-pass audit. This does not prove the application is secure; application-specific authorization and relational integrity still require tests.

## Current policy observations

- `households`: members can select; creators can insert; owners can update.
- `household_members`: members can select; authorized owner/creator insertion; owners can update/delete.
- `care_tasks`, `care_task_logs`, `appointments`, `appointment_preparations`, `medications`, and `medication_logs`: current policies allow any household member to manage rows when `private.is_household_member(household_id)` is true.

This is broader than a future owner/caregiver/viewer permission model. Do not assume the role label currently restricts actions on those six tables.

## Priority findings before real family data

### P0 — household relationship integrity

A child row can carry a household ID that differs from the household of its referenced parent unless the database prevents it. Add and test composite household-aware foreign keys or equivalent database constraints for care task logs, medication logs, and appointment preparations.

### P0 — role-specific access

Define a small, understandable policy matrix for owner, caregiver, and viewer. At minimum, viewer must not be able to create/update/delete care or medication records unless explicitly intended. Test both UI and direct API calls. RLS is the enforcement layer; hiding buttons is not enough.

### P1 — safe membership onboarding

Implement a secure invitation/join flow for the existing household. Invitation tokens should be unguessable, stored hashed, expire, be bound to the intended household, and be accepted atomically. A new account must not be able to join arbitrary households by submitting a household ID. Protect against replay and duplicate membership.

### P1 — message reply authorization

All household members may read a family message, but only its explicitly selected recipients may reply. Enforce recipient authorization in RLS or a secure database function and test direct API attempts by non-recipients. Per-member notifications/read states must be isolated.

### P1 — medication stock auditability

Do not decrement stock on reminder creation or reminder display. Record actual intake or confirmed dispensing as an idempotent stock movement with actor, timestamp, quantity, batch, and reason. Preserve correction history.

## Additional security rules

- Never use user-editable auth metadata for authorization decisions.
- Every update policy must constrain both the old row (`USING`) and new row (`WITH CHECK`).
- Keep security-definer functions in a private schema, with a fixed safe search path and explicit authorization checks.
- Protect Storage objects with policies scoped to household membership; do not make medication package photos public by default.
- Do not expose secrets, service-role keys, personal health data, or invitation tokens in logs or client error messages.
- Keep medical information minimal and source-attributed. Never infer medication directions or approve substitutions automatically.
- Use HTTPS and avoid putting sensitive data in URL query strings.

## Verification checklist

- [ ] Household A cannot read or mutate Household B data through UI or direct API.
- [ ] Child records cannot reference a parent in another household.
- [ ] Viewer cannot perform caregiver/owner actions.
- [ ] A member cannot grant themselves owner privileges.
- [ ] Invite token is household-bound, expires, and cannot be replayed.
- [ ] Only selected message recipients can reply; non-recipient direct insert is rejected.
- [ ] Reading one notification does not mark another member's notification as read.
- [ ] Duplicate medication-log or stock-movement submissions cannot double-deduct.
- [ ] Expired medication batches are excluded from usable stock.
- [ ] Storage access is private and household-scoped.
- [ ] No secret/service-role credential exists in frontend files or Git history.
