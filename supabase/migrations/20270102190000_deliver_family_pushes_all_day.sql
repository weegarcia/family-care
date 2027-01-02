-- The reminder worker runs every 15 minutes. Deliver queued notifications as soon as possible
-- now that family notifications are available around the clock.
update public.family_push_queue
set available_at = now()
where sent_at is null
  and available_at > now();
