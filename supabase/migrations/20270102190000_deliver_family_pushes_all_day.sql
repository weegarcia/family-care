-- Deliver any already queued family push notifications immediately now that quiet hours are removed.
update public.family_push_queue
set available_at = now()
where sent_at is null
  and available_at > now();
