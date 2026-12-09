BEGIN;
-- Zakres audytu nie może zależeć od późniejszego przeniesienia administratora.
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS institution_id UUID;
UPDATE audit_logs SET institution_id = entity_id
WHERE institution_id IS NULL AND entity_type = 'institution';
UPDATE audit_logs a SET institution_id = s.institution_id FROM services s
WHERE a.institution_id IS NULL AND a.entity_type = 'service' AND a.entity_id = s.id;
UPDATE audit_logs a SET institution_id = e.institution_id FROM institution_employees e
WHERE a.institution_id IS NULL AND a.entity_type = 'employee' AND a.entity_id = e.id;
UPDATE audit_logs a SET institution_id = h.institution_id FROM institution_holidays h
WHERE a.institution_id IS NULL AND a.entity_type = 'institution_holiday' AND a.entity_id = h.id;
UPDATE audit_logs a SET institution_id = s.institution_id FROM service_slots sl JOIN services s ON s.id = sl.service_id
WHERE a.institution_id IS NULL AND a.entity_type = 'slot' AND a.entity_id = sl.id;
-- Jawny identyfikator z danych historycznych jest bezpieczniejszy niż domysł z konta autora.
UPDATE audit_logs SET institution_id = (COALESCE(new_data->>'institution_id', old_data->>'institution_id'))::uuid
WHERE institution_id IS NULL AND COALESCE(new_data->>'institution_id', old_data->>'institution_id')
    ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
CREATE INDEX IF NOT EXISTS ix_audit_logs_institution_id ON audit_logs(institution_id);
-- Nierozpoznane stare wpisy pozostają w bazie, ale API ich nie ujawnia.
COMMIT;
