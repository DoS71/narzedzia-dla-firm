# Panel BOK — obsługa klienta dla małego sklepu

Kopia mojego prywatnego panelu BOK (działa u nas na co dzień), **bez danych firmy**: nazwy, skrzynki i domeny są zastąpione przykładowymi (`twojafirma.pl`, `twojadomena.pl`).

Klienci piszą maile → n8n wrzuca je do panelu (z gotowym szkicem odpowiedzi, gdy rozpozna pytanie) → osoba z BOK odpisuje w panelu jednym kliknięciem → n8n wysyła maila.

```
mail od klienta → n8n „BOK — przyjmowanie maili do panelu” → POST /api/?action=n8n_ingest → PANEL BOK
                                                                                    Do odpisania → W trakcie → Zamknięte
               ◄── n8n „BOK — wysyłka z panelu” (SMTP) ◄── POST webhook bok-panel ◄── klik „Wyślij”
```

## Uproszczona automatyzacja (n8n)

W prywatnej wersji automat ma wiele adapterów (marketplace'y, system zamówień, szkice AI z bramkami bezpieczeństwa).
Część z nich jeszcze nie działa tak dobrze, jak powinna, więc tutaj jest **jedna prosta, sprawdzona automatyzacja**:

- `n8n/bok-przyjmowanie-maili.json` — czyta skrzynkę (IMAP), rozpoznaje pytanie „gdzie jest kod odbioru paczki?” (PL / DE / EN), wyciąga numer śledzenia i wrzuca rozmowę do panelu **z gotowym szkicem odpowiedzi**. Każdy inny mail trafia do panelu bez szkicu.
- `n8n/bok-wysylka-z-panelu.json` — gdy w panelu klikniesz „Wyślij”, n8n wysyła maila (SMTP) i potwierdza panelowi wysyłkę.

Pozostałe adaptery dodam, kiedy będą gotowe.

## Uruchomienie lokalnie

```bash
npm ci
npm run api   # PHP 8.1+: lokalne API z przykładowymi rozmowami (SQLite), konta w scripts/lokalnie.php
npm run dev   # panel na http://localhost:5173
npm test      # testy API
```

Na serwerze: PHP 8.1+ i MySQL/MariaDB, instalacja przez przeglądarkę (kreator przy pierwszym wejściu). Każdy użytkownik ma własne hasło i Authenticator (2FA).

## Co robi panel

| widok | co jest w środku |
|---|---|
| **Do odpisania** | wszystkie rozmowy, w których klient czeka na odpowiedź; domyślnie najdłużej czekające na górze, czas jaśniejszy po 8 h, czerwony po 24 h |
| **W trakcie** | odpowiedzieliśmy, czekamy na klienta |
| **Zamknięte** | po kliknięciu „Zamknij rozmowę", zamknięciu zbiorczym z listy albo automatycznie po samym podziękowaniu |
| **Amazon reklamacje** | filtr: otwarte rozmowy z `kanal = amazon` i `rodzaj = reklamacja` (te same sprawy są też w „Do odpisania" / „W trakcie") |

Menu: **BOK** (cztery widoki wyżej) i **Panel** (Regularne, Ustawienia). „Moje" zniknęło z menu
20.11 — w BOK pracuje jedna osoba; przypisywanie w rozmowie zostało. Na każdej liście: sortowanie
„najnowsze / najstarsze na górze" i zaznaczanie rozmów do **zamknięcia zbiorczego** (`zamknij_wiele`,
do 500 naraz). Zamknięcie zmienia tylko status w panelu — nic nie idzie do klienta, n8n ani SellAsist.

**Zasady statusów** (pilnuje ich serwer, `public/api/_lib/n8n.php`):

- nowa wiadomość → **Do odpisania**; klient odpisał w trakcie albo w zamkniętej → wraca do **Do odpisania**,
- wysłana odpowiedź → **W trakcie** (albo **Zamknięte**, gdy zaznaczono „zamknij po wysłaniu"),
- samo „dziękuję" zamyka rozmowę tylko wtedy, gdy już odpowiedzieliśmy — gdy klient czeka, nie.

**W rozmowie:** cały wątek (także historia sprzed panelu, z arkusza), szkic AI
w polu odpowiedzi, dane zamówienia z SellAsist (status, przesyłka z linkiem,
faktura, pozycje), „Co zrobić" i „dlaczego do człowieka" z bramek, ostrzeżenia
o obietnicy i o zmianie, którą automat chciał zrobić w SellAsist, notatki
wewnętrzne i historia zdarzeń. Szkic zapisuje się sam co 1,5 s.

**Dwa rodzaje odpowiedzi:**

- **mail** — „Wyślij" → okno z nadawcą, adresatem i treścią → n8n wysyła.
  Ten sam klik dwa razy nie wyśle dwóch maili (klucz wysyłki).
  Gdy n8n nie odpowie, panel pokazuje „nie wiadomo, czy wyszedł" i **sam nie ponawia** —
  człowiek sprawdza „Wysłane" i klika „Jest w Wysłanych" albo „Nie wyszła".
- **panel platformy** (dyskusje Allegro i inne bez adresu e-mail) — „Kopiuj tekst",
  „Otwórz w panelu Allegro", odpisać tam, potem **„Zapisz jako wysłaną"**. Panel
  zapisuje to w rozmowie, a n8n w arkuszu `Wiadomości`, żeby następny szkic AI o tym wiedział.

**Bezpieczeństwo:** każdy ma własne hasło i własny Authenticator (kod QR przy
pierwszym logowaniu), opcja „zaufaj urządzeniu na 30 dni", blokada po 5 złych
próbach, CSRF, ciasteczka `HttpOnly`/`Secure`/`SameSite=Strict`, HTTPS
obowiązkowy. n8n ma osobny token (w panelu leży tylko jego skrót), panel → n8n
osobny sekret. Konfiguracja w `.bok-private/config.php`, zablokowanym dwiema
regułami Apache — jak w panel.twojadomena.pl (izolacja PHP na hostingu nie pozwala
trzymać danych poza katalogiem strony).

