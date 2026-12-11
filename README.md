# System zarządzania kolejkami

## Uruchomienie lokalne

Projekt składa się z czterech części: backendu (FastAPI + PostgreSQL), aplikacji mobilnej
(`frontend/client`) oraz dwóch paneli webowych: administratora (`frontend/web`, port 8082)
i pracownika (`frontend/web-employee`, port 8083). Panele webowe korzystają z API, magazynu danych
i tłumaczeń aplikacji mobilnej, a panel pracownika dodatkowo z komponentów panelu administratora,
dlatego wszystkie trzy foldery muszą leżeć obok siebie w `frontend`.

Wymagania: Python 3.11+, Node.js 20+ i PostgreSQL.

1. **Baza danych.** Utwórz bazę `queue_system`, zastosuj migracje z `backend/migrations`
   po kolei (001–017), a potem dane demonstracyjne:

   ```sh
   psql -d queue_system -f backend/migrations/001_....sql   # kolejno wszystkie pliki
   psql -d queue_system -f backend/scripts/seed_queue_demo_v2.sql
   ```

2. **Backend** (katalog `backend`). Skopiuj `.env.example` do `.env`, uzupełnij `DATABASE_URL`
   i `JWT_SECRET`, a następnie:

   ```sh
   python -m venv .venv
   .venv\Scripts\activate          # Linux/macOS: source .venv/bin/activate
   python -m pip install -r requirements-dev.txt
   python -m uvicorn app.main:app --port 8000
   ```

   API działa pod adresem http://localhost:8000 (dokumentacja: http://localhost:8000/docs).

3. **Panel administratora** (katalog `frontend/web`):

   ```sh
   npm install
   npm start        # http://localhost:8082
   ```

4. **Panel pracownika** (katalog `frontend/web-employee`):

   ```sh
   npm install
   npm start        # http://localhost:8083
   ```

   Logowanie kontem z rolą pracownika (np. `employee1a@queue-demo-v2.example` z danych
   demonstracyjnych). Hasła kont demonstracyjnych nie są zapisane w repozytorium.

5. **Aplikacja mobilna** (katalog `frontend/client`): `npm install`, a potem `npx expo start`.

Panele webowe łączą się domyślnie z `http://127.0.0.1:8000`. Inny adres backendu ustawia się
w pliku `.env` danego panelu (wzór w `.env.example`, zmienna `EXPO_PUBLIC_API_URL`).
Testy i lint paneli: `npm test` oraz `npm run lint` w katalogu panelu.

## Dokumentacja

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
