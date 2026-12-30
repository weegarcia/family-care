# Family Care — Master Project Brief

> Product direction: **Family First, Public Ready**
>
> Build a genuinely usable, safe, simple family workspace first. Keep the architecture extensible for future public use, but do not add complexity before it is needed.

## 1. Product purpose

Family Care is a shared space for a household to communicate, leave notes, coordinate everyday work, manage family events, and support care for a family member who needs help.

The app must feel like a warm, familiar family space—not a hospital system, corporate dashboard, or full social network. The first household includes Grandfather, Mother, and Wee. Support adding Father, siblings, and other members later.

The main home screen is **Family Home**, not Family Care. Family Care is a dedicated module within the wider family workspace.

## 2. Existing project — preserve and extend

- GitHub repository: `weegarcia/family-care`
- Default branch: `main`
- GitHub Pages: `https://weegarcia.github.io/family-care/`
- Supabase project ID: `ytwaaghayvitoaxurkmu`
- Supabase URL: `https://ytwaaghayvitoaxurkmu.supabase.co`
- Region: Singapore (`ap-southeast-1`)
- Existing frontend files: `index.html`, `styles.css`, `app.js`, `manifest.webmanifest`, `README.md`
- Existing frontend uses Supabase JS v2.89.0.
- Existing tables: `households`, `household_members`, `care_tasks`, `care_task_logs`, `appointments`, `appointment_preparations`, `medications`, `medication_logs`.
- Existing private helper functions: `private.is_household_member(uuid)`, `private.is_household_owner(uuid)`.
- Existing migrations: `family_care_core_schema`, `secure_household_onboarding`, `consolidate_membership_insert_policy`.

**Hard boundaries**
- Never use, modify, or connect to the `ravvee1997` GitHub repository or Supabase project.
- Use the existing Family Care repository and Supabase project. Do not create another project or duplicate household data.
- Do not add paid services, paid branches, subscriptions, or external infrastructure without explicit approval. Prefer the existing free resources.
- Never put Supabase service-role keys or other secrets in browser code.
- Audit the live repository, schema, migrations, and RLS before making changes. This brief is product direction, not proof that the current code matches it.
- Preserve existing working features and historical records. Use migrations for schema changes.
- GitHub Pages previously had queued Actions runs that had not received a runner. Treat deployment trouble separately from application-code failures; do not repeatedly create commits just to try to unstick the queue.

## 3. Product structure

### 3.1 Family Home — shared family home
Show a calm, useful overview:
- Recent family messages
- Shared sticky notes
- Tasks that need attention
- Upcoming family events and appointments
- The current member's relevant notifications
- Simple shortcuts to Tasks, Calendar, Members, and Family Care

Do not crowd the home screen with every detail or repeat the same information in multiple sections.

### 3.2 Family Messages — messages and replies
This is an interactive family message board, not read-only announcements.

A sender can choose one, several, or all household members as recipients. Example: Wee sends Mother “ไปกินก๋วยเตี๋ยวกันไหม”.

Visibility and reply rules:
- All members of the same household can read family messages.
- Only explicitly selected recipients can reply.
- The sender can see their own message and all replies.
- Non-recipients may read but cannot reply.
- Enforce reply permission in the database/backend (RLS or secure database function), not merely by hiding the reply button.
- A direct API attempt by a non-recipient must be rejected.
- Store sender, recipients, reply author, and timestamps.

Notification examples:
- Message to Mother only: Mother receives one personal unread notification; Father and siblings do not receive unread notifications for that message; sender can see the message they sent.
- Message to Mother and Father: each recipient gets their own notification and can reply.
- Message to everyone: each member gets their own notification and can reply.
- Reading one person's notification must not mark another person's notification as read.

MVP scope: messages with replies and shared notes. Do not build Discord-style channels, full direct/group chat, voice/video calls, or a social network.

### 3.3 Family Notes / Sticky Notes
Shared household notes such as shopping reminders, deliveries, errands, and general reminders.
- Create, edit, delete, pin/unpin
- Show author and created/updated time
- Visible to all household members
- Keep the interface simple; no unnecessary per-person visibility controls.

### 3.4 Family Tasks — shared task board
Any household member can assign a task to another member.

Provide useful preset tasks, for example:
- Housework: laundry, hang clothes, fold clothes, dishes, sweep, mop, tidy room, take out rubbish, clean bathroom
- Food: cook, prepare food, buy food, buy household groceries, prepare Grandfather's meal
- Errands: visit market, buy medicine, collect parcel, make a phone call, pay a bill, buy supplies, deliver something
- Allow custom task names.

Task fields:
- Task name/category
- Creator
- Assignee
- Due date and optional time
- Optional details/location
- Status and timestamps

Statuses:
1. Waiting / รอทำ
2. Acknowledged / รับทราบ
3. In progress / กำลังทำ
4. Completed / เสร็จแล้ว

Show tasks grouped by member, with a separate count of new tasks assigned to each member. Keep household tasks separate from care tasks for Grandfather. Care-related tasks should remain in the Family Care module and may be surfaced in shared views without duplicating their source records.

Record who changed a task and when.

### 3.5 Family Calendar
A shared calendar for birthdays, meals, family activities, errands, and other household events.
- Monthly view and simple selected-day agenda
- Create, edit, delete events
- Date/time, related members, optional details
- Do not duplicate hospital appointments: use the existing `appointments` records as the source of truth and surface them in the family calendar where useful.

### 3.6 Members
Show household members and their relevant profile information, assigned tasks, and related events. Support inviting/joining additional members into the existing household. A new member must join the intended household rather than accidentally creating a second one.

### 3.7 Family Care
A dedicated module for care routines, medication records and logs, hospital appointments, preparation checklists, and care history. It is not the app's main landing page.

## 4. Family Care — care records

### Care routines and tasks
- Create care tasks and schedules
- Assign a responsible member
- Record completion, timestamp, actor, and optional note
- Show upcoming, completed, and outstanding tasks
- Keep an auditable history; do not fabricate past activity.

### Hospital appointments
Continue using the existing `appointments` table.
- Appointment date/time, facility, department/details, notes, and relevant documents where supported
- Keep appointment history
- Preparation checklist may only reflect instructions from the hospital, clinician, or source document.
- Never invent fasting, medication-stop, or other medical preparation instructions. If source information is missing or unclear, say it needs confirmation.

## 5. Medication records and safety

Keep medication information traceable and understandable. Store only useful medication information:
- Thai and English medication names
- Generic/active ingredient name
- Strength and dosage form
- Directions for use exactly as verified from the prescription/current label or clinician/pharmacist
- Special warnings when supported by a reliable source
- Photograph of the scanned package
- Source of information and verification status

Medication package scanning/OCR may extract draft information, but users must review it before saving. Clearly distinguish extracted, manually entered, verified, and unverified information.

Never guess or invent a dose, frequency, route, warning, or treatment duration. Do not tell users to start, stop, increase, reduce, or switch medication. Do not treat this app as a prescriber.

### 5.1 Medication stock — core MVP requirement
The medication module must also answer, at a glance:
- How much medicine is left?
- Approximately how many days will it last?
- When is it expected to run out?
- When should the family arrange a refill/purchase?
- Is any batch near expiry or expired?

Keep the main screen simple. For each current medicine show:
- Medicine name
- Remaining usable quantity
- Estimated days remaining, only when calculable
- Expected run-out date, only when reliable
- Simple status: Enough / Refill soon / Low / Out / Expired
- A clear next action, such as “เพิ่มยา” or “ดูรายละเอียด”

Allow a configurable refill lead time (for example, 7 or 14 days) and optional reserve quantity. Do not automatically order medicine.

### 5.2 Stock calculation rules
Basic estimate:
`estimated days remaining = usable quantity / expected daily consumption`

Use only verified directions and a reliable quantity. Support tablets, capsules, liquid medicine (e.g. mL), different schedules, and relevant units.

For PRN/as-needed or irregular-use medication, do not show a false exact run-out date. Show “คาดการณ์ไม่ได้แน่นอน” or a clearly labelled estimate based on recorded usage if enough reliable history exists.

Clearly distinguish actual recorded quantity from calculated estimates. Never invent dosage or consumption to make the calculation work.

### 5.3 Batches and expiry
Track separate batches when their expiry dates differ. Store batch/lot if available, received/purchase date, quantity received, expiry date, and source. Expired stock must not count as usable stock. Do not merge batches in a way that loses expiry traceability.

### 5.4 Stock movements
Support:
- Medicine received from hospital/pharmacy
- Purchased medicine received into stock
- Actual consumption recorded
- Damaged/lost medicine
- Expired medicine
- Manual count correction with reason

Every stock change must have a transaction record: quantity change, time, member who recorded it, reason, and batch where relevant.

Do not deduct stock just because a reminder was scheduled. Deduct only when actual consumption or an explicitly confirmed dispensing event is recorded. Prevent duplicate deductions if a user taps submit twice or retries a request.

### 5.5 Medication logs
Allow simple records such as taken, not taken, delayed, unsure, or note—according to the existing product decisions and verified medication schedule. Record who entered the log and when. A missing log does not prove the medicine was not taken.

### 5.6 Medication alternatives — verified only
Add a “ดูยาทดแทน” action for cases where the original medicine is unavailable or cannot be found.

Maintain a reviewed list of possible alternatives with:
- Original medicine
- Alternative medicine
- Active ingredient/generic name
- Strength and dosage form
- Relevant route where applicable
- Conditions and restrictions for substitution
- Supporting source/document
- Verifying pharmacist or clinician
- Verification date and review date
- Status: Verified/approved, Pending, Not approved, or Needs review

Only current, verified entries may appear as approved alternatives. Similar names, ingredients, or uses do not by themselves prove that medicines are interchangeable. Strength, formulation, route, release mechanism, patient-specific factors, and clinical restrictions may matter.

Never automatically switch or substitute medication. When the original is unavailable, show verified information and its conditions, and clearly tell the family to confirm with a pharmacist or prescribing clinician before changing. If there is no verified alternative, say so and direct them to a pharmacist/clinician. Do not invent alternatives or present AI guesses as medical approval.

## 6. Notifications
Notifications are per-member records, not a shared household counter. Support relevant new messages, replies to one's messages, assigned tasks, changes to related tasks, and relevant events/care updates. Reading one member's notification must not affect another member's unread state.

In-app notifications are MVP. Investigate iOS PWA and Android push feasibility before adding push. Do not add paid notification services without approval.

## 7. Later features — not MVP blockers

### Custom check-ins (later phase)
A member may eventually create a question/prompt, select recipients, create answer options including “อื่น ๆ (พิมพ์ตอบเอง)”, schedule one-time or recurring delivery (daily, weekdays, or selected days), and view each recipient's answer and response time. Start with manual check-ins. No response must not be interpreted as an emergency.

### Location sharing (not MVP)
No covert tracking. If ever implemented, it must be explicit opt-in, time-limited, visible to the sharing member, and easy to turn off.

Do not build full chat rooms, voice/video, AI automation, background location tracking, public subscriptions/payments, or complex role systems in the MVP.

## 8. UX/UI — simplicity is mandatory

The most important design rule:

**เปิดแอปมาแล้วรู้เลยว่าต้องทำอะไร กดไม่กี่ครั้งก็เสร็จ**

The user's mother has limited eyesight and the app must be comfortable for older family members and people with limited technical experience.

- Use everyday Thai, short labels, and familiar words.
- Large, readable, adjustable text; strong contrast.
- Large, well-spaced buttons with clear labels.
- Warm, friendly, calm, adult-appropriate visual style.
- Mobile-first and fully responsive on iPhone, Android, and desktop.
- Keep navigation short and predictable.
- Show essential information first; put optional detail behind “ดูรายละเอียด”.
- Avoid dense tables on mobile, crowded dashboards, duplicate information, excessive cards, jargon, and unnecessary statistics.
- Use text plus color for status; never rely on color alone.
- Do not make users re-enter information already known to the system.
- Use safe defaults, but never invent medical instructions or critical data.
- Provide clear confirmation, loading, empty, offline, and error states.
- No decorative complexity that makes common actions harder.

Before approving any screen, ask: “Can Mother open this screen and understand what to do without someone explaining it?” If not, simplify it.

Accessibility checks must include text scaling, contrast, keyboard/focus, screen-reader labels, touch target size, long Thai text, and responsive layout. Do not claim an audit passed unless it was actually tested.

### Medication overview example
A medicine card should be understandable immediately:
- “ยา A”
- “เหลือ 10 เม็ด”
- “คาดว่าใช้ได้อีก 5 วัน” (only if calculable)
- “ควรซื้อเพิ่ม”
- Action: “เพิ่มยา” / “ดูยาทดแทน” / “ดูรายละเอียด”

Do not put technical inventory terminology on the main screen.

## 9. Technical and data architecture

Audit the live schema before designing migrations. Reuse the existing household and care tables where appropriate.

Potential additions, only if the audit confirms they are needed:
- `family_messages`
- `family_message_recipients`
- `family_notes`
- `family_tasks`
- `family_events`
- `member_notifications`
- Medication stock batches and inventory transactions
- Verified medication alternatives and their review/source records

Use existing `households` and `household_members`; do not duplicate them. Continue using existing `appointments`, `medications`, and `medication_logs` where appropriate. Do not create duplicate sources of truth.

Security requirements:
- RLS enabled and correctly scoped by household on all household data.
- Only household members can access that household's data.
- Only selected message recipients can reply; enforce server-side/database-side.
- Members can only access their own notification state.
- Validate that message recipients belong to the same household.
- Protect medication and inventory changes with appropriate household authorization.
- Never expose service-role credentials in frontend.
- Test direct API access, not only UI button visibility.

## 10. PWA and reliability
Review the existing manifest. Add icons and service worker only after auditing the current setup. Support installation on iPhone and Android where possible. Handle offline and network failure honestly: never show “saved” until the server confirms it; prevent silent data loss and duplicate submissions. Supabase remains the source of truth.

## 11. Delivery phases

### Phase 0 — Audit first
- Inspect repository, branch, files, latest commit, migrations, live schema, RLS, auth, and household onboarding.
- Report what exists, what works, what is missing, and risks.
- Separate GitHub Pages runner/deployment issues from application defects.
- Do not modify database or overwrite code before reporting the audit.

### Phase 1 — Family foundation
- Authentication
- Household and member profiles
- Invite/join existing household
- Family Home and simple navigation
- Verify two real family accounts can join the same household.

### Phase 2 — Family communication
- Shared messages and recipient selection
- Replies with server-enforced recipient permissions
- Per-member notifications/unread state
- Shared sticky notes and pinning

### Phase 3 — Tasks and calendar
- Preset/custom family tasks
- Assignment, due dates, status, per-member task views
- Family events/calendar
- Surface existing hospital appointments without duplicating records

### Phase 4 — Family Care and medication
- Care routines and history
- Medication records and logs
- Medication inventory, batch expiry, days-of-supply estimates, refill reminders
- Verified medication alternatives
- Hospital appointments and source-based preparation checklist

Within medication work, prioritize:
1. Stock quantity, remaining-days estimate, and refill reminder
2. Stock transactions and expiry tracking
3. Verified medication alternatives

### Phase 5 — PWA, accessibility, security, and QA
- PWA installability and offline behavior
- Responsive and accessibility tests
- RLS and household-isolation tests
- Multi-user end-to-end tests
- Error handling and data integrity
- Verify deployment independently

Custom check-ins and location sharing remain later work, not blockers for MVP.

## 12. Acceptance tests

At minimum, test with two or more real test accounts in one household and another household:

**Household/security**
- A new member can join the existing household.
- Household A cannot read or change Household B data.
- Non-members cannot access household data.

**Messages**
- Send to one, several, and all recipients.
- All household members can read.
- Only selected recipients can reply, including when calling the API directly.
- Replies show author and time.
- Notifications and unread counts are separate per member.

**Tasks/notes/calendar**
- Create, edit, complete, and cancel tasks as allowed.
- Per-member task lists/counts are correct.
- Notes can be created, edited, pinned, and deleted.
- Events can be created and edited.
- Existing hospital appointments appear without duplicate records.

**Medication and inventory**
- Add a medicine batch and increase stock correctly.
- Record actual consumption and deduct exactly once.
- Duplicate submissions do not deduct twice.
- Fixed daily schedules calculate remaining days correctly.
- PRN/irregular medicines do not show a false exact depletion date.
- Different batches preserve their own expiry dates.
- Expired stock is excluded from usable stock.
- Refill lead time works as configured.
- Stock correction requires a reason and creates history.
- Verified alternatives are distinguishable from pending/unapproved entries.
- Unverified alternatives are never shown as approved.
- No automatic medication substitution occurs.
- No dosage or schedule is invented.

**Usability**
- Mother can understand the main action on each important screen.
- Test on iPhone, Android, and desktop.
- Test text scaling, contrast, touch targets, Thai text wrapping, and error states.
- No dead buttons or false success messages.

## 13. Required project documentation and progress reports

Maintain:
- `README.md` — setup and usage
- `docs/MASTER_PROJECT_BRIEF.md` — this product brief
- `docs/ARCHITECTURE.md` — system architecture
- `docs/DATABASE.md` — schema and relationships
- `docs/SECURITY.md` — RLS and authorization
- `docs/TESTING.md` — test plan and actual results

For each phase, report:
1. Audit findings before changes
2. Files created/modified
3. Database migrations and RLS changes
4. Tests actually run and their results
5. Known failures and limitations
6. Risks and next step

Never claim a feature is complete or tested unless it is. If a requirement is ambiguous, state the assumption and ask before changing product behavior.

## 14. Immediate instruction

Start with **Phase 0 — Audit only**. Do not immediately rewrite the app or alter the database. Compare the current implementation against this brief and return a clear gap analysis and phased plan. Preserve all existing working behavior and data.
