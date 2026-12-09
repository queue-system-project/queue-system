# Konta, administracja i raporty

Wymagane są migracje 001–010 i zależności z `backend/requirements.txt`.
Migracja 009 przelicza daty kolejki na Europe/Warsaw i dodaje pola archiwum
raportów. W razie kolizji aktywnych zapisów lub dawnych duplikatów raportów
wycofuje transakcję; nie usuwa danych w celu obejścia konfliktu.
Migracja 010 unieważnia dawne kody bez terminu ważności.

## Uprawnienia

| Operacja | Dostęp |
|---|---|
| Zmiana profilu i języka | Właściciel konta |
| Odczyt cudzego profilu | Administrator powiązanej instytucji; pracownik tylko dla aktualnie obsługiwanego klienta |
| Tworzenie, zmiana, wyłączenie pracownika | Administrator swojej instytucji |
| Zmiana usług, slotów, grafiku i ustawień | Administrator swojej instytucji |
| Obsługa wizyty i oznaczenie nieobecności | Aktywny przypisany pracownik |
| Raport instytucji | Administrator swojej instytucji |
| Statystyki pracownika | Właściciel konta pracownika |
| Historia klienta | Klient będący właścicielem |
| Historia instytucji | Administrator; pracownik tylko dla przypisanych mu wpisów i oznaczonych przez niego nieobecności |

Sama rola `admin` nie daje globalnego dostępu. Członkostwo zapisane jest
w `institution_employees`. Pierwszego administratora instytucji należy przypisać
przy przygotowaniu bazy; publiczna rejestracja tworzy wyłącznie klienta.
Lokalny scenariusz demonstracyjny dodaje `admin@example.com` z hasłem
`Demo-Queue-2026`. To konto służy tylko do osobnej bazy testowej.

Zmiany konfiguracji są zapisywane w `audit_logs` w tej samej transakcji.
Hasła, kody i tokeny nie są częścią dziennika.

## Usługi i historia

- `POST /api/services`: `institution_id`, `name`, `standard_duration`, opcjonalnie
  `description`, `max_queue_length` i `is_active`.
- `PUT /api/services/{id}`: te same pola bez `institution_id`.
- `DELETE /api/services/{id}`: wyłączenie usługi bez usuwania historii.
- `GET/PUT /api/institutions/{id}/settings`: progi potwierdzenia,
  czas odpowiedzi oraz włączanie opcji oferty za 5/10/15 minut.
- `GET /api/users/{id}/queue-history`: historia własnych zapisów.
- `GET /api/institutions/{id}/queue-history`: historia instytucji,
  opcjonalny `day=YYYY-MM-DD`.

Historia przyjmuje `limit` (1–100) i `offset`; obejmuje także aktualne wpisy.
Wyłączenie usługi lub zmiana standardowego czasu obsługi wymaga rozstrzygnięcia
jej aktywnych zapisów. Zmiana przypisań pracownika wymaga najpierw rozstrzygnięcia
jego rezerwacji i zakończenia aktywnej wizyty.

## Email, SMS i odzyskiwanie dostępu

Publiczna rejestracja tworzy wyłącznie konto klienta. Użytkownik może
zarejestrować się za pomocą adresu email albo numeru telefonu oraz musi
zaakceptować regulamin. Konto musi zostać zweryfikowane przed pierwszym
logowaniem.

Dla adresów email kody weryfikacyjne są wysyłane przez SMTP.
`POST /api/auth/verify-reset-code` sprawdza kod dla celu `reset`, zachowując lokalne
wyzwanie. Dla SMS zapamiętuje skrót kodu zaakceptowanego jednorazowo przez Twilio.
`POST /api/auth/reset-password` ponownie sprawdza kod i atomowo zużywa go przy zmianie
hasła. Nieprawidłowy, wygasły lub wykorzystany kod zwraca HTTP 400; nieudane próby
podlegają wspólnemu limitowi. Kod rejestracji nie może zastąpić kodu resetu.
Dla numerów telefonu wykorzystywana jest usługa Twilio Verify.
Numery telefonu są przekazywane w formacie międzynarodowym E.164,
np. `+48537086013`. Obecny zakres wysyłki SMS obejmuje Polskę.
Przy dwóch kontaktach rejestracja wymaga `verification_channel`; przy odzyskiwaniu
dostępu odbiorcę wyznacza wpisany `login`, a kontakt musi być wcześniej potwierdzony.
Osobne potwierdzanie kontaktów i migrację 013 opisano w [auth-channels.md](auth-channels.md).

W prywatnym `backend/.env` należy ustawić konfigurację SMTP:

```dotenv
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURITY=starttls
SMTP_USER=sender@example.com
SMTP_PASSWORD=
SMTP_FROM=sender@example.com
```

Hasło SMTP wprowadza się lokalnie zgodnie z wymaganiami dostawcy poczty.
Alternatywą jest SMTP_SECURITY=ssl i port 465.
Brak konfiguracji lub błąd wysłania wiadomości powoduje zwrócenie błędu 503.
Dla obsługi SMS należy skonfigurować Twilio Verify:
```dotenv
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VERIFY_SERVICE_SID=
```

Dane dostępowe Twilio są przechowywane wyłącznie w prywatnym pliku .env
i nie powinny być zapisywane w repozytorium.
Kody weryfikacyjne mają cztery cyfry. Dla emaila kod jest generowany
przez backend, a w bazie przechowywany jest jego HMAC zamiast wartości
jawnej. Dla numeru telefonu kod jest generowany i weryfikowany przez
Twilio Verify.
Backend rozróżnia kody potwierdzania konta (verify) oraz odzyskiwania
hasła (reset). Ponowne wysłanie kodu jest ograniczone czasowo, aby
zapobiec wielokrotnemu wysyłaniu wiadomości w krótkim czasie.
Przepływ rejestracji:
POST /api/auth/register
→ wysłanie kodu przez email lub SMS
→ POST /api/auth/verify
→ logowanie.
POST /api/auth/resend-verification umożliwia ponowne wysłanie kodu
weryfikacyjnego i przyjmuje identyfikator użytkownika w polu login
(email albo numer telefonu).
Przepływ odzyskiwania hasła:
POST /api/auth/forgot-password
→ wysłanie kodu przez email lub SMS
→ formularz ustawienia nowego hasła
→ POST /api/auth/reset-password.
Endpoint /api/auth/reset-password otrzymuje login, kod weryfikacyjny
oraz nowe hasło. Kod jest sprawdzany podczas resetowania hasła.
Po poprawnym resecie kod zostaje zużyty, a dotychczasowe sesje
użytkownika są unieważniane.
Logowanie obsługuje zarówno email, jak i numer telefonu. Pole is_active
określa, czy konto jest aktywne i może się logować; nie oznacza ono
aktualnej obecności użytkownika online.
Nowe hasła używają PBKDF2-HMAC-SHA256 z losową solą i 600 000 iteracji.
Poprawne logowanie kontem posiadającym starszy format hasła powoduje
automatyczną migrację hasła do aktualnego formatu.

## Archiwum raportów

Zamknięcie dnia zapisuje jeden rekord `daily_reports` na instytucję i lokalną
datę. Zawiera liczbę zapisów według statusów, wizyty rozpoczęte, średni czas
obsługi, odchylenie czasu obsługi i podsumowania pracowników. Dane źródłowe
pozostają w kolejce i historii wizyt.

Gdy trwa jeszcze przyjęcie, raport ma `finalized=false`. Ręczne zakończenie
wizyty odświeża archiwum, także przy zakończeniu po północy.
Pracownicy i administratorzy otrzymują powiadomienie o raporcie; jeśli był
wstępny, drugie powiadomienie informuje o wersji końcowej. Ponowienia nie
powielają tych samych powiadomień.

`GET /api/reports/daily?institution_id=...&report_date=YYYY-MM-DD` zwraca
dotychczasowe statystyki rozpoczętych wizyt oraz pole `archive` z zapisanym
raportem. `archive.summary.total_entries` obejmuje również anulowane zapisy,
które nigdy nie stały się rozpoczętą wizytą.
`GET /api/statistics/employee/{id}?report_date=YYYY-MM-DD` udostępnia własną
część raportu pracownika.

Idle-time to czas zaplanowanej pracy do zamknięcia dnia pomniejszony o zajętość,
bez przerw i świąt. Bez skonfigurowanego grafiku ma wartość `null`.
Grafik do obliczenia raportu jest utrwalany przy pierwszym zamknięciu, aby
późniejsza edycja godzin nie zmieniała historycznej podstawy obliczeń.

## Kontekst personelu i panele dzienne

Po zalogowaniu `GET /api/employees/me` zwraca `user_id`, `role` oraz listę
`memberships` z polami `employee_id`, `institution_id`, `institution_name`
i `room`. Lista obejmuje tylko własne aktywne przypisania. Pusta lista
oznacza brak aktywnego przypisania; przy kilku elementach aplikacja powinna
umożliwić wybór instytucji. Konto klienta otrzymuje 403.

`GET /api/employees/{employee_id}/dashboard?day=YYYY-MM-DD` udostępnia panel
własny pracownika lub panel pracownika instytucji zarządzanej przez
zalogowanego administratora. `GET /api/institutions/{institution_id}/dashboard`
wymaga aktywnego przypisania administratora do wskazanej instytucji i przyjmuje
ten sam opcjonalny parametr `day`. Bez parametru obowiązuje dzisiejsza data
w strefie `Europe/Warsaw`.

Wspólne pola odpowiedzi:

- `status_counts`: liczba zapisów dla każdego statusu, według `queue_date`;
- `entries_total`: wszystkie zapisy wybranego dnia, także zakończone i anulowane;
- `clients_total`: liczba różnych klientów w tych zapisach;
- `active_queue`: suma `waiting`, `confirmed` i `in_service`;
- `average_visit_minutes` i `average_delay_minutes`: średnie dla zakończonych
  wizyt rozpoczętych w wybranym lokalnym dniu; brak pomiarów oznacza `null`;
- `date`, `timezone` i `institution_id`: zakres danych.

Panel pracownika dodatkowo zwraca `employee_id` i `current_visit` z identyfikatorem
wizyty potrzebnym do jej zakończenia. Dla dzisiejszego dnia pokazuje także wizytę
rozpoczętą przed północą, jeżeli nadal trwa. Dla innego dnia pole jest `null`.
Czasy `actual_start` i `actual_end` mają oznaczenie UTC (`Z`).

Panel administratora zachowuje liczbowe pola `services`, `employees`, `waiting`
i `in_service`. Dwa pierwsze opisują bieżącą liczbę aktywnych usług i aktywnych
przypisań personelu z aktywnym kontem; nie są historycznym stanem zatrudnienia.
`waiting` nie obejmuje potwierdzonych zapisów, które są osobno w `status_counts`.
Przypisanie administracyjne także wlicza się do `employees`.

Podsumowanie jest odczytem aktualnego stanu bazy, a nie archiwalnym raportem
zamknięcia dnia. Nie przelicza ETA i nie zmienia statusów. Po zdarzeniu WebSocket
aplikacja może pobrać je ponownie. Dane makiet wykresów obciążenia godzinowego
nie są częścią tego kontraktu; liczba zapisów nie określa liczby wolnych terminów.
Schematy odpowiedzi są dostępne w Swaggerze. Same panele nie wymagają migracji;
ochrona dziennika audytu opisana niżej wymaga migracji 014.

## Dane ekranów administracyjnych

| Funkcja ekranu | Kontrakt API |
| --- | --- |
| Wybór instytucji po zalogowaniu | `GET /api/employees/me` |
| Podsumowanie instytucji lub pracownika | `GET /api/institutions/{id}/dashboard`, `GET /api/employees/{id}/dashboard` |
| Wykresy i obciążenie | `GET /api/institutions/{id}/analytics`, `GET /api/employees/{id}/analytics` |
| Dane instytucji | `GET /api/institutions/{id}`, `PATCH /api/institutions/{id}` |
| Personel i przypisania usług | `GET /api/institutions/{id}/employees`, `POST /api/employees`, `PUT /api/employees/{id}`, `DELETE /api/employees/{id}`, `GET/PUT /api/employees/{id}/services` |
| Usługi | `GET /api/institutions/{id}/services`, `POST /api/services`, `PUT/DELETE /api/services/{id}` |
| Grafik i dni wolne | `GET /api/institutions/{id}/schedule`, `PUT /api/institutions/{id}/working-hours`, `GET/PUT /api/employees/{id}/working-hours`, `GET/POST /api/institutions/{id}/holidays`, `PUT/DELETE /api/institutions/{id}/holidays/{holiday_id}` |
| Ustawienia potwierdzeń i ofert | `GET/PUT /api/institutions/{id}/settings` |
| Historia zapisów | `GET /api/institutions/{id}/queue-history?day=YYYY-MM-DD&limit=50&offset=0` |
| Karty przyjęć z nazwiskami i ID wizyty | `GET /api/institutions/{id}/appointments`, `GET /api/employees/{id}/appointments` |
| Rozpoczęcie, zakończenie i anulowanie trwającej wizyty | `POST /api/visit/start`, `POST /api/visit/end`, `POST /api/visit/cancel` |
| Audyt | `GET /api/audit-logs`, `GET /api/audit-logs/{id}` |

Tworzenie przypisania pracownika wymaga `user_id` istniejącego konta. Formularz
nie powinien przekazywać hasła ani zmieniać prywatnych danych konta przez CRUD
pracowników. Pole `room` jest opcjonalne; pominięcie go w aktualizacji zachowuje
dotychczasowy gabinet, a `null` go usuwa. Wyłączenie pracownika lub zmiana usług
z aktywnymi przypisanymi zapisami zwraca 409. Usunięcie pracownika jest logiczne,
aby zachować historię. Dostęp administratora usuwa się przez endpoint zarządzania
administratorami, nie przez zwykłe wyłączenie pracownika.

Listy `appointments` przyjmują `day`, `limit` (1–100, domyślnie 50) i `offset`.
Zwracają dane zapisu, `client_first_name`, `client_last_name`, `service_name`
i `visit_id` (`null`, jeżeli wizyta jeszcze nie została utworzona). Nie ujawniają
telefonu ani emaila klienta. Pracownik widzi własne przypisane zapisy; administrator
może odczytać wszystkie zapisy swojej instytucji. Do listy aktywnej kolejki usługi,
także zapisów jeszcze nieprzypisanych, służy istniejący odczyt kolejki i WebSocket.

`PATCH /api/institutions/{id}` przyjmuje tylko zmieniane pola: `name`,
`description`, `address`, `phone`, `email`, `category_id`, `latitude`, `longitude`
i `photo_url`. Godziny pracy oraz role są zarządzane oddzielnie. API odrzuca
pustą nazwę, nieistniejącą kategorię i współrzędne spoza zakresu.

### Interpretacja analityki

Oba endpointy `analytics` przyjmują opcjonalny `day=YYYY-MM-DD` i stosują taki
sam zakres uprawnień jak panele. Odpowiedź obejmuje:

- `visits_started_by_hour`: 24 koszyki lokalnych godzin i rzeczywistą liczbę
  rozpoczętych wizyt. Podczas jesiennej zmiany czasu powtórzona godzina jest
  sumowana. To liczba rozpoczęć, nie historyczna długość kolejki;
- `employees`: zakończone wizyty, potwierdzone i aktywne zapisy, średni czas
  wizyty, numer gabinetu oraz `work_minutes`, `idle_minutes`, `shift_active`;
- `services`: bieżące statusy zapisów wybranego dnia, największe zapisane
  opóźnienie i `queue_capacity_remaining`, czyli wolna część limitu usługi.

`work_minutes` obejmuje zajętość w skonfigurowanych godzinach pracy do chwili
odczytu. Nakładające się wizyty nie są liczone podwójnie. `idle_minutes` to
pozostała część tych godzin, bez przerw i dni wolnych. Bez grafiku obie wartości
są `null`. Dla zakończonych dni wymagających niezmiennego historycznego grafiku
należy korzystać z archiwum raportu dziennego. `shift_active` uwzględnia aktywne
konto, przypisanie, świadczenie usług oraz bieżące godziny pracy.

Limit kolejki jest wspólny dla usługi, nie dla każdego jej pracownika. Nie jest
liczbą dostępnych slotów kalendarza. Dla nieaktywnej usługi, braku limitu lub
analityki pojedynczego pracownika `queue_capacity_remaining` wynosi `null`.
Wykresy makiet należy połączyć z tymi polami i właściwie opisać ich jednostki.
Historyczne maksima długości kolejki nie są odtwarzane z bieżącego stanu:
wymagałyby dodatkowej historii zmian kolejki. Nie należy podstawiać w to miejsce
limitu usługi ani liczby rozpoczętych wizyt.

### Izolacja audytu i aktualizacje

Migracja `014_audit_institution.sql` uzupełnia `audit_logs.institution_id` tam,
gdzie istnieje jednoznaczne powiązanie. Dawne wpisy bez możliwego do ustalenia
zakresu pozostają w bazie i nie są udostępniane przez API. Nowe operacje zapisują
zakres w tej samej transakcji co zmianę, również przy usuwaniu slotu lub dnia
wolnego. Lista bez filtra `institution_id` nadal pokazuje wyłącznie wpisy
instytucji, do których administrator aktywnie należy. Ten sam warunek obowiązuje
przy odczycie pojedynczego UUID.

`/ws/queue/{service_id}` przekazuje personelowi autoryzowane migawki aktywnej
kolejki usługi. Po zdarzeniu można odświeżyć dashboard, analitykę i historię.
Zapis konfiguracji przez HTTP wymaga odświeżenia odpowiedniego formularza;
WebSocket kolejki nie stanowi ogólnego kanału zmian konfiguracji. Odebranie
członkostwa powoduje zamknięcie połączenia przy następnej kontroli dostępu,
także bez nowych zdarzeń (standardowo najpóźniej przy okresowym odświeżeniu).

## Weryfikacja

Testy paneli obejmują wybór własnych aktywnych przypisań, granice lokalnego dnia,
paginację kart przyjęć, ochronę nazwisk klientów, liczniki i obliczanie czasu
zajętości bez podwójnego naliczania. Testy CRUD sprawdzają edycję instytucji,
personel, usługi, dni wolne, zachowanie historii i blokadę zmiany przypisań
przy aktywnych rezerwacjach. Osobne przypadki kontrolują audyt bez filtra,
odczyt obcego UUID i zachowanie zakresu po usunięciu obiektu. Scenariusze
WebSocket dla pracownika i administratora obejmują potwierdzenie, rozpoczęcie,
zakończenie, anulowanie oraz zamknięcie po odebraniu członkostwa.

Testy używają przechwytywania emaili zamiast realnego SMTP. Sprawdzają TLS,
ważność i próby kodu, jednorazowy reset, unieważnienie sesji, granice uprawnień,
archiwum i aktualizację po późnym zakończeniu wizyty. Test PostgreSQL obejmuje
pełny przepływ od rejestracji przez WebSocket i wizytę do raportu i wylogowania.
Osobna próba integracyjna z rzeczywistym SMTP potwierdziła wysyłkę kodów
rejestracji i resetu oraz pełny przepływ zmiany hasła na bazie testowej.
Odbiór wiadomości testowej potwierdzono ręcznie; po wdrożeniu należy również
kontrolować folder spam i dostarczalność do innych skrzynek.
