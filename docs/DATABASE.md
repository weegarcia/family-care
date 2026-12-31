# Family Care — Database Baseline and Data Plan

Last reviewed: 2026-12-31  
Supabase project: `ytwaaghayvitoaxurkmu` (Singapore)  
This is a read-only baseline and planning document. It does not apply schema changes.

## Current database

PostgreSQL 17. Three migrations are currently recorded:

1. `family_care_core_schema`
2. `secure_household_onboarding`
3. `consolidate_membership_insert_policy`

The following eight public tables were confirmed in the live project. All currently have RLS enabled.

| Table | Purpose |
|---|---|
| `households` | Household identity and creator |
| `household_members` | Membership and role |
| `care_tasks` | Care routine/task definitions |
| `care_task_logs` | Dated care task records |
| `appointments` | Hospital appointments |
| `appointment_preparations` | Appointment preparation items |
| `medications` | Medication reference information |
| `medication_logs` | Medication event records |

At the time of review, all eight tables contained zero rows. No Storage buckets were present in the live `storage.buckets` listing.

## Existing relationships and integrity gap

Current child-to-parent foreign keys include:

- `care_task_logs.task_id → care_tasks.id`
- `medication_logs.medication_id → medications.id`
- `appointment_preparations.appointment_id → appointments.id`

The child rows also carry `household_id`, but the existing foreign keys do not by themselves prove that the referenced parent belongs to that same household. Before real data is entered, design and test composite foreign keys (for example, unique parent keys on `(household_id, id)` and matching composite child references) or an equivalent database-enforced constraint. Do not rely on client filters alone.

## Existing membership model

Current roles are constrained to `owner`, `caregiver`, and `viewer`. Membership has a unique `(household_id, user_id)` pair. The role model exists, but current policies permit all household members to manage several care tables. Define and test role-specific permissions before relying on the role labels as security boundaries.

## Planned shared-family data

Add only after the schema and RLS design are reviewed:

- **family_messages** — household, sender, message body, timestamps.
- **family_message_recipients** — one row per recipient, including reply permission and per-member read/notification state where appropriate.
- **family_message_replies** — message, author, body, timestamps; database must verify the author is an allowed recipient (and sender visibility rules).
- **family_notes** — household, author, text, pinned state, timestamps.
- **family_tasks** — household, creator, assignee, title/category, due date/time, details, status, timestamps.
- **family_task_events** (or equivalent audit log) — actor, task, previous/new state, timestamp.
- **family_events** — household events and related members. Hospital appointments remain in `appointments` and are surfaced through a unified read model, not copied.
- **member_notifications** — household, recipient member, source type/id, read state, timestamps. Each member's unread state must be independent.
- **household_invites** — secure, expiring, single-use or otherwise replay-safe invitation token hash, intended household, inviter, expiry, and accepted state. Never store raw invite secrets.

Names and exact columns are proposals, not approved migrations.

## Planned medication inventory data

Design a normalized ledger instead of storing only a mutable remaining quantity:

- **medication_batches** — medication, household, lot/batch reference, received date, expiry date, source, quantity received, unit.
- **medication_stock_movements** — batch, medication, household, movement type, quantity delta, actor, timestamp, reason, and idempotency key.
- **medication refill settings** — lead time and optional reserve quantity, with clear scope.
- **medication_alternatives** — original and proposed alternative, generic name, strength/form, route where relevant, conditions/restrictions, evidence source, verifier, verification/review dates, and status.

Use a consistent unit per medication/batch and prevent invalid unit mixing. Expired batches must be excluded from usable stock. Stock is deducted only for a confirmed actual dose or explicitly confirmed dispensing event—not merely because a reminder fired. Idempotency must prevent duplicate deductions on retries.

## Calculation rules

- Estimate days remaining only when quantity and verified expected daily consumption are available.
- Expected run-out date is an estimate, not a guarantee.
- PRN or irregular use must not show a falsely precise date; show that it cannot be reliably predicted, or a clearly labelled estimate from sufficient recorded history.
- Separate actual quantity from calculated estimates.
- Refill date = estimated run-out date minus configured lead time, adjusted for reserve rules if defined.
- Expired stock is not usable stock.
- Alternative medicines are informational only when verified and current. No automatic substitution.

## Migration and test requirements

- Use additive, reversible migrations where practical.
- Add constraints and indexes based on actual access patterns.
- Verify RLS after every schema change.
- Test cross-household references, role boundaries, invitation replay/expiry, recipient-only replies, per-member notification reads, and duplicate stock movement prevention.
- Do not seed real family medical data into development fixtures.
