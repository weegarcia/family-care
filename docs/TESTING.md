# Family Care — Verification Plan

Last reviewed: 2026-12-31  
This plan defines checks to run before real family information is entered. A checklist item is not passed merely because it is documented.

## Test environments and safety

- Use the existing Family Care project and repository only.
- Prefer synthetic accounts and non-medical test data.
- Do not create paid Supabase branches or external paid services.
- Do not use real medication or care details in test fixtures.
- Record the commit SHA, migration version, browser/device, and result for each test run.

## Current baseline

- [x] Confirmed repository and default branch.
- [x] Confirmed the current frontend files and Supabase JS version.
- [x] Confirmed eight public tables and RLS enabled on each.
- [x] Confirmed three existing migrations.
- [x] Confirmed the current policy definitions in `pg_policies`.
- [x] Confirmed there are no current rows in the eight public tables.
- [x] Confirmed no Storage buckets are currently listed.
- [ ] Complete full source review and automated/manual baseline tests.
- [ ] Verify live GitHub Pages content after successful deployment.

## Authentication and household onboarding

- [ ] Sign up with a new synthetic account and confirm email.
- [ ] Sign in/out and refresh session without duplicate boot/data requests.
- [ ] Create one household; verify exactly one owner membership.
- [ ] Invite a second synthetic account into the intended household.
- [ ] Reject expired, malformed, replayed, and wrong-household invite attempts.
- [ ] Verify membership is not duplicated on retries.
- [ ] Verify household selection behavior is explicit if multiple memberships are supported.

## Household isolation and authorization

Use two synthetic households (A and B) and accounts with owner, caregiver, and viewer roles.

- [ ] Household A cannot select Household B records.
- [ ] Household A cannot insert/update/delete Household B records.
- [ ] Child records cannot reference a parent from another household.
- [ ] Viewer cannot create/update/delete protected records.
- [ ] Caregiver and owner permissions match the approved policy matrix.
- [ ] A member cannot change their own role or promote themselves.
- [ ] Test direct Supabase API calls, not only visible UI controls.

## Family workspace

- [ ] Family Home shows concise overview and no duplicated source records.
- [ ] Notes can be created, edited, pinned, and deleted by permitted members.
- [ ] Family tasks can be assigned, acknowledged, started, and completed.
- [ ] Task history stores actor and timestamp.
- [ ] Family calendar supports household events.
- [ ] Hospital appointments appear from the existing appointments source without duplicate records.
- [ ] Message is readable by household members.
- [ ] Only selected recipients can reply, including direct API attempts.
- [ ] Notifications are per recipient; reading one does not affect another.

## Family Care and medication safety

- [ ] Care task completion is recorded with actor and timestamp.
- [ ] Duplicate submissions do not create duplicate completion records.
- [ ] Appointment preparation is based only on a clinician/hospital instruction source.
- [ ] Medication directions cannot be saved as verified without a recorded source/review.
- [ ] OCR output is treated as draft and requires human review.
- [ ] Medication log statuses distinguish taken, not taken, delayed, and unsure.
- [ ] Missing logs are not interpreted as proof that a dose was missed.

## Medication inventory

- [ ] Receive stock into a specific batch and unit.
- [ ] Separate batches preserve different expiry dates.
- [ ] Actual confirmed consumption creates one stock movement.
- [ ] Reminder display alone does not deduct stock.
- [ ] Duplicate submit/retry cannot double-deduct.
- [ ] Manual stock correction requires a reason and is auditable.
- [ ] Expired batches are excluded from usable quantity.
- [ ] Days remaining and refill date appear only when calculation inputs are reliable.
- [ ] PRN/irregular medicines do not show false precision.
- [ ] Only current verified alternatives are shown; no automatic switching.

## Accessibility and responsive UX

Test on a real iPhone-sized viewport and desktop, including text zoom/scaling.

- [ ] Thai text remains readable at enlarged system/browser text sizes.
- [ ] Contrast is checked against WCAG guidance; do not rely on color alone.
- [ ] Touch targets are comfortably large and sufficiently spaced.
- [ ] Keyboard focus is visible and navigation works without a pointer.
- [ ] Inputs and controls have accessible labels.
- [ ] Screen-reader reading order and status announcements are sensible.
- [ ] Long Thai names, notes, and error messages wrap without clipping.
- [ ] Empty, loading, success, error, and offline states are understandable.
- [ ] Mother can complete common tasks without needing technical explanation.

## Deployment

- [ ] GitHub Actions run completes successfully.
- [ ] GitHub Pages URL returns the latest intended commit.
- [ ] Supabase Auth Site URL and Redirect URLs match the Pages URL.
- [ ] Login, refresh, sign-out, and authenticated data load work on mobile Safari.
- [ ] No secrets or service-role keys are exposed in deployed assets.

## Release rule

Do not call the app production-ready or invite the family to enter real sensitive information until all P0 security checks and the relevant end-to-end flows have passed. Record failures as issues and fix them before marking the checklist complete.
