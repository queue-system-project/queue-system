BEGIN;
-- Usunięcie tabel i kolumn, których aplikacja nie używa.
-- Zastąpione: password_resets -> auth_challenges, user_sessions -> refresh_tokens,
-- urgent_offers/last_minute_offers -> queue_offer_windows/queue_offers,
-- employee_statistics -> obliczenia z visits + daily_reports, media_files -> users.profile_image.
-- Bez funkcji w aplikacji: queue_logs, visit_history.
-- Żadna inna tabela nie ma kluczy obcych do tych tabel, więc CASCADE nie jest potrzebne.
-- UWAGA: dane w tych tabelach zostaną usunięte bezpowrotnie; przed uruchomieniem zrób kopię bazy.
DROP TABLE IF EXISTS password_resets;
DROP TABLE IF EXISTS user_sessions;
DROP TABLE IF EXISTS urgent_offers;
DROP TABLE IF EXISTS last_minute_offers;
DROP TABLE IF EXISTS employee_statistics;
DROP TABLE IF EXISTS media_files;
DROP TABLE IF EXISTS queue_logs;
DROP TABLE IF EXISTS visit_history;

-- Planowany koniec wynika z planned_start + standard_duration.
ALTER TABLE visits DROP COLUMN IF EXISTS planned_end;
-- Czas wizyty i limit kolejki są ustawiane dla każdej usługi (services).
ALTER TABLE system_settings DROP COLUMN IF EXISTS default_visit_duration;
ALTER TABLE system_settings DROP COLUMN IF EXISTS max_queue_length;
COMMIT;
