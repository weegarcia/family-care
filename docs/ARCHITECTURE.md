# Family Care — Architecture Baseline

Last reviewed: 2026-12-31  
Status: first-pass baseline from the current `main` branch and live Supabase project. This document records what exists and the intended direction; it is not a claim that all planned features are implemented.

## Product direction

**Family First, Public Ready.** Build a simple, safe shared family workspace first. Keep the core model extensible, but do not add public-service complexity before the family MVP works.

The landing area is **Family Home**. **Family Care** is a module within the household space, not the top-level home.

## Current deployed foundation

- Static HTML/CSS/JavaScript frontend hosted by GitHub Pages.
- Supabase JavaScript client pinned to `2.89.0`.
- Supabase Auth email/password flow.
- Browser uses a Supabase publishable key; never put a service-role or secret key in browser assets.
- Existing database tables: `households`, `household_members`, `care_tasks`, `care_task_logs`, `appointments`, `appointment_preparations`, `medications`, `medication_logs`.
- Existing frontend supports account sign-up/sign-in, household creation, care task creation/completion, medication reference records, and hospital appointments.
- The existing UI is an early care dashboard, not yet the agreed Family Home information architecture.

## Target logical modules

1. **Family Home** — shared overview of messages, notes, tasks, calendar items, and member-specific notifications.
2. **Family Messages** — household-visible messages; only selected recipients can reply; enforce this in the database.
3. **Family Notes** — shared sticky notes and reminders.
4. **Family Tasks** — household tasks with creator, assignee, due date, status, and change history.
5. **Family Calendar** — household events; existing hospital appointments remain the source of truth and are surfaced without duplication.
6. **Members** — household membership and a safe invite/join flow.
7. **Family Care** — care routines, medication records/logs, appointments, and preparation checklists.
8. **Medication Inventory** — batches, expiry, stock movements, refill estimates, and verified alternatives.

## Architecture principles

- One household is an isolation boundary. Every household-owned record must be scoped to the same household as its parent and related records.
- Use existing tables and records as the source of truth; do not duplicate appointments or care tasks just to display them in shared views.
- Keep member-specific notification state separate per member.
- Model message recipients and reply permissions explicitly. Frontend visibility is not authorization.
- Preserve audit history for medication and care activity. Never fabricate an action from a reminder.
- Add schema changes through reviewed migrations; avoid destructive resets.
- Keep the browser client limited to publishable credentials. Enforce authorization with RLS and secure database functions.
- No additional paid services, projects, or Supabase branches without explicit approval.

## Known implementation risks to resolve

- Existing `boot()` may be invoked both from the auth-state callback and the sign-in flow; make initialization idempotent.
- Current household lookup selects one membership with `limit(1)`; clarify and implement the intended household-selection behavior before multi-household support.
- Existing task UI has a pending-action listener without a matching visible control; remove or implement intentionally.
- Current care-task log insertion needs server-side duplicate/idempotency protection.
- Child records currently have foreign keys to parent IDs without composite household matching. Add database-level household consistency.
- Existing broad member-manage policies do not yet distinguish owner, caregiver, and viewer capabilities for all actions.
- Invitation/join flow and multi-account tests are not implemented.

## Delivery order

1. Complete baseline documentation and security/test design.
2. Implement Family Home, shared tasks, calendar, members, messages/notes, and household-safe authorization.
3. Complete Family Care workflows and verified medication logging.
4. Implement medication inventory, batch expiry, refill estimates, and verified alternatives.
5. Run multi-account, RLS, accessibility, responsive, and deployment checks before real family use.

## Non-goals for the MVP

No Discord-style channels, full social network, voice/video calls, covert location tracking, automatic medication switching, AI-generated medical directions, or paid push-notification infrastructure.
