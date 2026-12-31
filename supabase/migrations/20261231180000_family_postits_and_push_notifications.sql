-- Family sticky notes, recipient-only replies, and per-recipient reminder state.
create table public.family_messages (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null default 'message' check (kind in ('message','note')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  sender_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index family_messages_household_created_idx on public.family_messages(household_id, created_at desc);
create index family_messages_sender_idx on public.family_messages(sender_user_id);

create table public.family_message_recipients (
  message_id uuid not null references public.family_messages(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz,
  replied_at timestamptz,
  reminder_enabled boolean not null default true,
  next_reminder_at timestamptz,
  reminder_count integer not null default 0 check (reminder_count >= 0),
  created_at timestamptz not null default now(),
  primary key (message_id, recipient_user_id)
);
create index family_message_recipients_due_idx on public.family_message_recipients(next_reminder_at)
  where reminder_enabled and replied_at is null;

create table public.family_message_replies (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.family_messages(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  author_user_id uuid not null references auth.users(id),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index family_message_replies_message_created_idx on public.family_message_replies(message_id, created_at);

create table public.family_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 2048),
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index family_push_subscriptions_user_idx on public.family_push_subscriptions(user_id, household_id);

alter table public.family_messages enable row level security;
alter table public.family_message_recipients enable row level security;
alter table public.family_message_replies enable row level security;
alter table public.family_push_subscriptions enable row level security;

grant select, insert on public.family_messages to authenticated;
grant select, insert, update on public.family_message_recipients to authenticated;
grant select, insert on public.family_message_replies to authenticated;
grant select, insert, update, delete on public.family_push_subscriptions to authenticated;
revoke all on public.family_messages, public.family_message_recipients, public.family_message_replies, public.family_push_subscriptions from anon;

create policy "household can read family messages" on public.family_messages
 for select to authenticated using (private.is_household_member(household_id) and private.is_real_family_user());
create policy "household members can create family messages" on public.family_messages
 for insert to authenticated with check (
   sender_user_id = (select auth.uid())
   and private.is_household_member(household_id)
   and private.is_real_family_user()
 );
create policy "household can read message recipients" on public.family_message_recipients
 for select to authenticated using (private.is_household_member(household_id) and private.is_real_family_user());
create policy "sender can add message recipients" on public.family_message_recipients
 for insert to authenticated with check (
   private.is_real_family_user()
   and private.is_household_member(household_id)
   and exists (
     select 1 from public.family_messages m
     where m.id = message_id and m.household_id = household_id
       and m.sender_user_id = (select auth.uid())
   )
   and exists (
     select 1 from public.household_members hm
     where hm.household_id = family_message_recipients.household_id and hm.user_id = family_message_recipients.recipient_user_id
   )
 );
create policy "recipient can update own read and reminder state" on public.family_message_recipients
 for update to authenticated using (
   recipient_user_id = (select auth.uid())
   and private.is_household_member(household_id)
   and private.is_real_family_user()
 ) with check (
   recipient_user_id = (select auth.uid())
   and private.is_household_member(household_id)
   and private.is_real_family_user()
 );
create policy "household can read replies" on public.family_message_replies
 for select to authenticated using (private.is_household_member(household_id) and private.is_real_family_user());
create policy "only selected recipients can reply" on public.family_message_replies
 for insert to authenticated with check (
   author_user_id = (select auth.uid())
   and private.is_household_member(household_id)
   and private.is_real_family_user()
   and exists (
     select 1 from public.family_message_recipients r
     where r.message_id = family_message_replies.message_id
       and r.household_id = family_message_replies.household_id
       and r.recipient_user_id = (select auth.uid())
   )
 );
create policy "users manage own push subscriptions" on public.family_push_subscriptions
 for all to authenticated using (
   user_id = (select auth.uid())
   and private.is_household_member(household_id)
   and private.is_real_family_user()
 ) with check (
   user_id = (select auth.uid())
   and private.is_household_member(household_id)
   and private.is_real_family_user()
 );

create or replace function private.stamp_family_message_recipient()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.next_reminder_at is null then new.next_reminder_at := now() + interval '2 hours'; end if;
  end if;
  if new.replied_at is not null then
    new.reminder_enabled := false;
    new.next_reminder_at := null;
  elsif tg_op = 'UPDATE' and new.read_at is not null and old.read_at is distinct from new.read_at then
    new.next_reminder_at := now() + interval '2 hours';
  end if;
  return new;
end;
$function$;

create trigger family_message_recipient_reminder_state
 before insert or update on public.family_message_recipients
 for each row execute function private.stamp_family_message_recipient();

create or replace function private.mark_message_recipient_replied()
returns trigger language plpgsql security definer set search_path = ''
as $function$
begin
  update public.family_message_recipients
     set replied_at = coalesce(replied_at, now()),
         reminder_enabled = false,
         next_reminder_at = null
   where message_id = new.message_id
     and recipient_user_id = new.author_user_id;
  return new;
end;
$function$;
revoke all on function private.mark_message_recipient_replied() from public, anon, authenticated;
create trigger family_message_reply_stops_reminders
 after insert on public.family_message_replies
 for each row execute function private.mark_message_recipient_replied();
