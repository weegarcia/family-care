-- Reply notifications are already handled by the shared Family Care record-push trigger.
-- Remove the post-it-specific queue trigger to avoid duplicate notifications.
drop trigger if exists family_message_reply_enqueue_push on public.family_message_replies;
drop function if exists private.enqueue_family_message_reply_push();