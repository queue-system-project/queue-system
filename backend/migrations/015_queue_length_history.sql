BEGIN;
-- Historia długości kolejki zapisywana przy każdej zmianie liczby oczekujących klientów.
CREATE TABLE IF NOT EXISTS queue_length_history (
    id UUID PRIMARY KEY,
    institution_id UUID NOT NULL REFERENCES institutions(id),
    service_id UUID NOT NULL REFERENCES services(id),
    queue_date DATE NOT NULL,
    queue_length INTEGER NOT NULL,
    recorded_at TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')
);
CREATE INDEX IF NOT EXISTS ix_queue_length_history_service_day
    ON queue_length_history(service_id, queue_date, recorded_at);
CREATE INDEX IF NOT EXISTS ix_queue_length_history_institution_day
    ON queue_length_history(institution_id, queue_date);
COMMIT;
