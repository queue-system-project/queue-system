BEGIN;
-- Komentarz klienta do zapisu w kolejce: kolumna była w modelu QueueEntry, ale brakowało jej w schemacie SQL.
ALTER TABLE queue_entries ADD COLUMN IF NOT EXISTS client_note TEXT;
COMMIT;
