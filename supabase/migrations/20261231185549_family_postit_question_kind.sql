alter table public.family_messages
  drop constraint family_messages_kind_check,
  add constraint family_messages_kind_check
    check (kind = any (array['message'::text,'note'::text,'question'::text]));
