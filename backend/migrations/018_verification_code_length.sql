BEGIN;

ALTER TABLE users
ALTER COLUMN verification_code TYPE VARCHAR(6);

ALTER TABLE IF EXISTS password_resets
ALTER COLUMN verification_code TYPE VARCHAR(6);

COMMIT;
