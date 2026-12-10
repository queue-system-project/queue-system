# Integracja paneli personelu z API

Aplikacja mobilna znajduje się w `frontend/client`, a serwer w `backend`.
Frontend korzysta z kontekstu `GET /api/employees/me`. Przy kilku aktywnych
przypisaniach użytkownik wybiera instytucję przed otwarciem panelu.

## Uruchomienie lokalne

Po skonfigurowaniu backendu i migracji należy wykonać w `frontend/client`:

```sh
npm ci
npm test -- --runInBand
npx expo start --dev-client
```

Adres serwera ustawia `EXPO_PUBLIC_API_URL`, np. w prywatnym pliku `.env`.
Na telefonie należy podać adres komputera dostępny w tej samej sieci.
Domyślne `127.0.0.1:8000` wskazuje urządzenie, na którym działa aplikacja.
Do powiadomień potrzebny jest prawidłowy `google-services.json` dla identyfikatora
pakietu Androida. Klucz konta serwisowego Firebase służy wyłącznie backendowi.
Ten frontend używa Expo SDK 57. Development build przygotowany dla starszego
SDK wymaga ponownej kompilacji przed uruchomieniem tej wersji aplikacji.

## Dane i operacje

- Panel pracownika pobiera przypisanie, usługi, wizyty, dashboard i analitykę.
  Identyfikator trwającej wizyty pochodzi z serwera, również po ponownym
  uruchomieniu aplikacji i po zmianie dnia.
- Rozpoczęcie wizyty i ręczne oznaczenie nieobecności wymagają `confirmed`.
  `skipped` pozostaje odrębne od `missed`.
- Panel administratora odczytuje dane wybranej instytucji, usługi, personel,
  kolejki, wizyty i ustawienia. Formularze usług, przypisań, godzin pracy,
  danych instytucji, dni wolnych i ustawień wysyłają żądania API.
- Pojemność kolejki jest wspólna dla usługi. Wykres godzinowy przedstawia
  rozpoczęcia wizyt, a nie historyczną długość kolejki.
- Statystyki okresowe korzystają z dziennych odpowiedzi analityki.
  Czas pracy bez skonfigurowanego grafiku pozostaje nieokreślony.
  Historyczne obliczenia używają aktualnego grafiku; nie zastępują zapisanych
  raportów okresowych.
- Wariant z dotychczasowym układem używa dawnych selektorów godzin i gabinetu,
  bez dodatkowych przełączników. Niezmienione przedziały i dni wolne pozostają
  zachowane. Próba zmiany dnia zawierającego kilka przedziałów jest odrzucana,
  ponieważ uproszczony formularz nie pokazuje wszystkich przerw.
  Dziedziczenie i włączenie kalendarza zachowują ustawienia serwera.
- Czas odpowiedzi klienta jest wspólnym ustawieniem potwierdzeń i ofert.
  Przesunięcia urgent wynoszą 5, 10 i 15 minut. Last-minute nie otrzymuje
  odrębnych, pozornie zapisywanych przesunięć.
- Dawne kontrolki ofert i przyciski eksportu pozostają widoczne. Ustawienia
  nieobsługiwane przez API są odrzucane z komunikatem; eksport nie zgłasza
  fikcyjnego powodzenia. Wykresy pokazują sześć ostatnich godzin Europe/Warsaw,
  mieszczących się w pierwotnym układzie bez przewijania poziomego.
- WebSocket odświeża widoki. Po odmowie autoryzacji klient podejmuje jedną
  próbę odnowienia sesji. Wylogowanie czyści dane paneli, zamyka ich połączenia,
  odłącza urządzenie push i unieważnia sesję serwera.

## Obsługa niepowodzeń

Formularze nie aktualizują przykładowych obiektów w pamięci. Powtórne kliknięcie
w trakcie zapisu jest blokowane. Konflikty aktywnych wizyt i rezerwacji są
przekazywane z API do formularza.

Zapis grafiku oraz danych profilu instytucji lub przypisania pracownika odbywa
się w osobnych transakcjach. Po częściowym powodzeniu komunikat wskazuje,
który etap został zapisany. Zmiana przypisań kilku pracowników także wykonuje
osobne żądania; po błędzie stan jest ponownie pobierany z serwera.

## Dalsza weryfikacja

Sposób tworzenia nowych kont pracowników wymaga wyboru między rejestracją
istniejącego użytkownika a zaproszeniem email. Edycja istniejącego przypisania
nie zmienia imienia, nazwiska ani adresu konta; dane te edytuje właściciel profilu.
Eksport statystyk i edycja zdjęcia instytucji nie są objęte podłączeniem formularzy.

Po przygotowaniu development build należy sprawdzić na telefonie: wybór instytucji,
rozpoczęcie i zakończenie wizyty, powrót do trwającej wizyty po restarcie aplikacji,
zmianę kolejki na drugim urządzeniu, błędy zapisu formularzy i zmianę konta.
Testy komponentów oraz eksport paczki JavaScript nie zastępują tej weryfikacji.
