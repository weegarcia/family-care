-- Family calls and two-way conversations
alter table public.family_message_recipients
  add column if not exists accepted_at timestamptz;

alter table public.family_messages
  drop constraint if exists family_messages_kind_check;
alter table public.family_messages
  add constraint family_messages_kind_check
  check (kind = any (array['message'::text,'note'::text,'question'::text,'call'::text]));
