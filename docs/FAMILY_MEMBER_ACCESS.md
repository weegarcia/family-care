# Family member profiles, invitations, and PIN unlock

Migrations:
- `20261231050952_family_member_profiles_and_invites`: household profiles and one-time invitation tokens.
- `20261231051001_expose_secure_family_invite_rpcs`: public invoker wrappers; token handling remains in the private schema.
- `20261231051615_family_profile_pin_unlock`: private bcrypt PIN credentials and failed-attempt lockout.
- `20261231051620_family_profile_pin_state`: own-profile PIN setup state.

## Implemented foundation
- Profiles store a display name and avatar separately from authentication identity.
- Existing household users receive a profile row.
- Only internally authorized household owners can create invitations; role labels are not shown in the UI.
- Invitation tokens contain 256 bits of randomness, are stored as SHA-256 hashes, expire after seven days, and can be claimed once.
- Tokens are carried in the URL fragment, not query parameters, to avoid sending them in normal HTTP requests and referrers.
- Members without email use Supabase anonymous authentication; after joining, they set a six-digit PIN.
- PINs are stored as bcrypt hashes in the private schema. Five failed attempts trigger a 15-minute lockout.
- The PIN is an additional app-level unlock on the same authenticated browser session. It is not a replacement for Supabase authentication.

## Not yet ready for general use
- Anonymous sign-ins must be enabled in Supabase Auth before invite claiming can work. This setting has not been verified or changed.
- Anonymous sessions are device/browser-bound. Clearing browser data or changing devices can lose access; secure recovery and device linking still need implementation.
- PIN change/reset and owner-managed recovery invitation flow are not yet implemented.
- Granular per-person access permissions, including configurable edit rights for all selected family members, are still pending.
- Existing seeded profiles currently use a neutral placeholder name; profile editing/renaming UI is still pending.
- Full browser and multi-device smoke testing is required. Keep this PR in draft and do not merge/deploy as production-ready until those checks pass.
