-- 015_add_notification_params.sql
-- The raw values behind a notification (the week, the amounts, the category, ...), so the
-- app can write the sentence in the language the user has selected. NULL = an older
-- notification: only the stored English title and message exist.

ALTER TABLE notifications
  ADD COLUMN params JSONB;