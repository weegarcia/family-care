-- Optional first reminder time for each post-it. A null value keeps the existing two-hour default.
alter table public.family_messages
  add column if not exists first_reminder_at timestamptz;

comment on column public.family_messages.first_reminder_at is
  'Optional first reminder timestamp selected by the post author. Subsequent reminders continue every two hours until that recipient replies.';

create or replace function private.stamp_family_message_recipient()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_first_reminder_at timestamptz;
begin
  select m.first_reminder_at
    into v_first_reminder_at
    from public.family_messages m
   where m.id = new.message_id
     and m.household_id = new.household_id;

  if tg_op = 'INSERT' then
    new.next_reminder_at := coalesce(new.next_reminder_at, v_first_reminder_at, now() + interval '2 hours');
  end if;

  if new.replied_at is not null then
    new.reminder_enabled := false;
    new.next_reminder_at := null;
  elsif tg_op = 'UPDATE'
        and new.read_at is not null
        and old.read_at is distinct from new.read_at then
    -- Keep an explicitly scheduled first reminder intact until it has fired.
    -- After the first reminder (or for legacy posts), reading resets the next
    -- reminder to two hours later, preserving the previous behavior.
    if v_first_reminder_at is null or coalesce(new.reminder_count, 0) > 0 then
      new.next_reminder_at := now() + interval '2 hours';
    end if;
  end if;

  return new;
end;
$function$;

drop policy if exists "only selected recipients can reply" on public.family_message_replies;
create policy "post authors and selected recipients can reply"
on public.family_message_replies
for insert
to authenticated
with check (
  author_user_id = (select auth.uid())
  and private.is_household_member(household_id)
  and private.is_real_family_user()
  and exists (
    select 1
      from public.family_messages m
     where m.id = family_message_replies.message_id
       and m.household_id = family_message_replies.household_id
       and (
         m.sender_user_id = (select auth.uid())
         or exists (
           select 1
             from public.family_message_recipients r
            where r.message_id = family_message_replies.message_id
              and r.household_id = family_message_replies.household_id
              and r.recipient_user_id = (select auth.uid())
         )
       )
  )
);

drop policy if exists "household can read replies" on public.family_message_replies;
create policy "post authors and selected recipients can read replies"
on public.family_message_replies
for select
to authenticated
using (
  private.is_household_member(household_id)
  and private.is_real_family_user()
  and exists (
    select 1
      from public.family_messages m
     where m.id = family_message_replies.message_id
       and m.household_id = family_message_replies.household_id
       and (
         m.sender_user_id = (select auth.uid())
         or exists (
           select 1
             from public.family_message_recipients r
            where r.message_id = family_message_replies.message_id
              and r.household_id = family_message_replies.household_id
              and r.recipient_user_id = (select auth.uid())
         )
       )
  )
);

-- Notify the other conversation participants when someone replies.
-- Reading/opening a post-it does not write to this queue.
create or replace function private.enqueue_family_message_reply_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_household_id uuid;
begin
  select m.household_id
    into v_household_id
    from public.family_messages m
   where m.id = new.message_id;

  if v_household_id is null or v_household_id <> new.household_id then
    return new;
  end if;

  insert into public.family_push_queue (
    household_id,
    recipient_user_id,
    title,
    body,
    url,
    tag,
    available_at
  )
  select
    v_household_id,
    participant.user_id,
    'มีข้อความตอบกลับในโพสต์อิท 💌',
    'มีข้อความใหม่ในบทสนทนาที่คุณมีส่วนร่วม เปิด Family Care เพื่อดูรายละเอียด',
    './#postit-' || new.message_id::text,
    'family-postit-reply-' || new.id::text || '-' || participant.user_id::text,
    now()
  from (
    select m.sender_user_id as user_id
      from public.family_messages m
     where m.id = new.message_id
    union
    select r.recipient_user_id as user_id
      from public.family_message_recipients r
     where r.message_id = new.message_id
       and r.household_id = v_household_id
  ) participant
  where participant.user_id <> new.author_user_id
    and exists (
      select 1
        from public.household_members hm
       where hm.household_id = v_household_id
         and hm.user_id = participant.user_id
    );

  return new;
end;
$function$;

revoke all on function private.enqueue_family_message_reply_push() from public, anon, authenticated;
drop trigger if exists family_message_reply_enqueue_push on public.family_message_replies;
create trigger family_message_reply_enqueue_push
after insert on public.family_message_replies
for each row execute function private.enqueue_family_message_reply_push();
