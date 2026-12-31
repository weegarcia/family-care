# Family member profiles and invitations

Migration `20261231050952_family_member_profiles_and_invites` adds household-scoped profiles and one-time invitations. Migration `20261231051001_expose_secure_family_invite_rpcs` exposes only invoker RPC wrappers; token generation and validation stay in the private schema.

- Profiles hold a display name and avatar separately from login identity.
- Existing household auth users receive a neutral profile row; no email address is shown as a display name.
- A household manager (authorization remains internal and is not shown as a user-facing role label) can create a profile invitation.
- Invitation tokens are 256-bit random values, stored only as SHA-256 hashes, expire after seven days, and can be claimed once.
- Claiming links the current authenticated user to the profile and adds them to household membership.
- The invite flow uses Supabase anonymous sign-in for members without email. This provider must be enabled in Supabase Auth before no-email invite claiming works.
- Anonymous auth sessions are device/browser-bound. A member who clears browser data or changes device can lose access unless a separate recovery identity/device-invitation flow is added.
- PIN selection/unlock, multi-device linking, granular per-person permissions, and complete audit history are not implemented by these migrations yet. Do not treat a local PIN as a substitute for server-side authentication.
