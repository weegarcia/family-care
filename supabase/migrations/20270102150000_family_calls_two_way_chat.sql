-- Family calls and two-way conversations
alter table public.family_message_recipients
  add column if not exists accepted_at timestamptz;

alter table public.family_messages
  drop constraint if exists family_messages_kind_check;
alter table public.family_messages
  add constraint family_messages_kind_check
  check (kind = any (array['message'::text,'note'::text,'question'::text,'call'::text]));

drop policy if exists "post authors and selected recipients can read replies" on public.family_message_replies;
create policy "post authors and selected recipients can read replies"
on public.family_message_replies for select to authenticated
using (
  private.is_household_member(household_id)
  and private.is_real_family_user()
  and exists (
    select 1 from public.family_messages m
    where m.id = family_message_replies.message_id
      and m.household_id = family_message_replies.household_id
      and m.kind <> 'note'
      and (
        m.sender_user_id = (select auth.uid())
        or exists (
          select 1 from public.family_message_recipients r
          where r.message_id = family_message_replies.message_id
            and r.household_id = family_message_replies.household_id
            and r.recipient_user_id = (select auth.uid())
        )
      )
  )
);

drop policy if exists "post authors and selected recipients can reply" on public.family_message_replies;
create policy "post authors and selected recipients can reply"
on public.family_message_replies for insert to authenticated
with check (
  author_user_id = (select auth.uid())
  and private.is_household_member(household_id)
  and private.is_real_family_user()
  and exists (
    select 1 from public.family_messages m
    where m.id = family_message_replies.message_id
      and m.household_id = family_message_replies.household_id
      and m.kind <> 'note'
      and (
        m.sender_user_id = (select auth.uid())
        or exists (
          select 1 from public.family_message_recipients r
          where r.message_id = family_message_replies.message_id
            and r.household_id = family_message_replies.household_id
            and r.recipient_user_id = (select auth.uid())
        )
      )
  )
);
