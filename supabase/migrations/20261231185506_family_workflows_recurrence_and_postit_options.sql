alter table public.care_tasks
  add column recurrence_rule jsonb,
  add column recurrence_until date,
  add constraint care_tasks_recurrence_rule_valid check (
    recurrence_rule is null or (
      jsonb_typeof(recurrence_rule) = 'object'
      and recurrence_rule->>'frequency' in ('daily','weekly','monthly')
      and (
        recurrence_rule->>'frequency' <> 'weekly'
        or (
          jsonb_typeof(recurrence_rule->'weekdays') = 'array'
          and jsonb_array_length(recurrence_rule->'weekdays') between 1 and 7
        )
      )
    )
  );

alter table public.household_chores add column completed_at timestamptz;
update public.household_chores set completed_at = updated_at where status = 'done' and completed_at is null;
create index household_chores_completed_history_idx
  on public.household_chores (household_id, completed_at desc)
  where status = 'done';

create or replace function private.stamp_household_chore_completion()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$function$;

create trigger household_chores_stamp_completion
  before insert or update of status on public.household_chores
  for each row execute function private.stamp_household_chore_completion();

alter table public.family_messages
  add column reply_options jsonb not null default '[]'::jsonb,
  add constraint family_messages_reply_options_valid check (
    jsonb_typeof(reply_options) = 'array'
    and jsonb_array_length(reply_options) <= 8
  );

comment on column public.family_messages.reply_options is
  'Optional answer choices shown to selected recipients; recipients may still type a custom reply.';
