# QAST — Rolling demo data

This opt-in local generator is based on the uploaded final-version backend. It uses existing verified `@queue-demo-v2.example` users and demo-managed institutions with that email suffix and configured calendars. It does not create accounts or overwrite passwords. It adds synthetic queue entries, completed visits, in-app notifications, queue-length samples, and report payloads. Existing substantive archived reports are preserved except when adding demo-only historical entries to a closed current day; old reports without a payload may be completed from demo-only records. Generated queue-entry UUIDs are deterministic for the employee/date/time so re-running does not recreate the same appointment. Existing active entries may have ETA and queue positions recalculated using the backend's native service. No directly generated push jobs or offer windows. Normal backend timers may still send notifications and generate offers in response to demo actions. The generator skips days with non-demo clients or ambiguous active appointments, and avoids existing employee/client intervals and explicit slots. Existing old unfinished visits are not automatically completed.

## Install

1. Stop the local backend and make a backup of `queue_system`.
2. Extract this archive into `~/Documents/Projects/queue-system-final/backend` so that both Python files are in `backend/scripts/`.
3. Set `DEMO_MODE=true` in the local backend `.env`. Use a local PostgreSQL database named `queue_system` or `queue_system_demo` only.
4. From `backend`, activate the existing virtual environment.

```bash
python scripts/refresh_demo_data.py --dry-run
```

This executes the generated changes inside one PostgreSQL transaction, then rolls back. The normal command commits:

```bash
python scripts/refresh_demo_data.py
```

Automatic mode (initial refresh and every five minutes, while the API runs):

```bash
python -m uvicorn scripts.demo_backend:app --reload
```

Normal mode remains unchanged:

```bash
python -m uvicorn app.main:app --reload
```

The generator uses Europe/Warsaw calendars, previous 30 days and next 7 days. Closed days and holidays do not get new active queues. Active queues may legitimately be empty at night or on weekends. Existing unfinished visits can block staff availability. Offers are left to the application, not fabricated by this generator. No production use. Synthetic data is not actual historical measurement.

Validation performed in the build environment: Python syntax compilation and helper tests for deterministic identifiers, overlap checks and local-only mode guard. PostgreSQL execution requires a local dry run; no live PostgreSQL server was available in the build environment. The generator expects the final-version schema (including migrations 013, 015, 017 and prior calendar/report migrations). It does not require the destructive migration 016 or change the schema. Back up before running. Do not commit .env or a database dump.
