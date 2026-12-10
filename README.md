# System zarządzania kolejkami

Powiadomienia i aktualizacje w czasie rzeczywistym opisano w
[docs/notifications-realtime.md](docs/notifications-realtime.md).
Przed uruchomieniem należy zastosować brakujące migracje 001–014 w kolejności numerów.
Nie należy ponownie uruchamiać całego zestawu na zaktualizowanej bazie:
migracja 012 tworzy tabele bez sprawdzania, czy już istnieją.
Skrypt `backend/scripts/seed_queue_demo_v2.sql` służy do wypełnienia lokalnej
bazy `queue_system` po migracjach. Uzupełnia brakujące kategorie i odmawia
ponownego utworzenia tego samego zestawu danych demonstracyjnych.
Wybór kanału email/SMS i lokalną weryfikację opisano w [docs/auth-channels.md](docs/auth-channels.md).
Obliczanie ETA, terminy potwierdzeń i ograniczenia opisano w
[docs/eta-confirmations.md](docs/eta-confirmations.md).

Polecenia wykonywane z katalogu `backend`:

```sh
python -m pip install -r requirements-dev.txt
python -m pytest -q
python -m uvicorn app.main:app --reload --workers 1
```

Połączenie z PostgreSQL i JWT_SECRET należy ustawić w `backend/.env`;
przykład znajduje się w `.env.example`.
Testy domyślnie używają odrębnej tymczasowej bazy SQLite, a nie bazy zespołu.
Polecenie `python -m pytest -q --postgres` sprawdza również blokady PostgreSQL
w tymczasowych schematach lokalnej bazy. Konfigurację opisano w dokumencie o ETA.

Wysyłanie przez Firebase jest opcjonalne i działa w osobnym procesie.
Przed uruchomieniem należy sprawdzić `backend/requirements-push.txt`
oraz dokumentację modułu.

Oferty urgent i last-minute: [docs/queue-offers.md](docs/queue-offers.md).
Weryfikacja i wydajność backendu: [docs/backend-performance.md](docs/backend-performance.md).
Panele mobilne i konfigurację połączenia opisano w [docs/app-integration.md](docs/app-integration.md).
Obsługa iOS pozostaje odłożona.
Nieobecność i zamknięcie dnia: [docs/day-closure.md](docs/day-closure.md).

Rezerwacje i godziny pracy: [docs/calendar-working-hours.md](docs/calendar-working-hours.md).

Konta, administracja i raporty: [docs/auth-reports-administration.md](docs/auth-reports-administration.md).
Migracja 014 dodaje trwały zakres instytucji do audytu; należy wykonać ją przed
uruchomieniem nowych endpointów administracyjnych.
