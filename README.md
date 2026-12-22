# Narzędzia dla firm

Pięć programów, które buduję dla naszej rodzinnej firmy i których używam na co dzień. Tutaj są **czyste kopie moich prywatnych repozytoriów**: ten sam kod, ale **bez danych firmy** (nazwy, klienci, zamówienia, kwoty, skrzynki i domeny zastąpione przykładami).

| # | Program | Co to jest | Stan |
|---|---|---|---|
| 1 | [`panel/`](panel) | **Panel OS**: cały panel do prowadzenia firmy: pulpit, kalendarz, zadania, budżet, cele, raporty, baza wiedzy, studio treści, zakładki marketplace'ów (Amazon, Kaufland, eBay) i sklepów, zadania regularne i więcej. | używam codziennie |
| 2 | [`bok/`](bok) | **Panel BOK (obsługa klienta)**: maile od klientów w jednym miejscu, z gotowym szkicem odpowiedzi; odpowiedź jednym kliknięciem, wysyłka przez n8n. W środku jedna prosta automatyzacja. | używam codziennie |
| 3 | [`remanent/`](remanent) | **Remanenty i zatowarowanie**: remanent, stany, tablica „zamówić teraz / wkrótce”, dostawy w drodze, przyjęcie towaru, straty, dziennik ruchów. | **niedokończone**, właśnie kończę |
| 4 | [`narzedzia-sklepu/`](narzedzia-sklepu) | **Narzędzia do sklepów**: skrypty wklejane raz do szablonu Shoper/Shopify: tabela pakietów, kalkulator na wymiar, cena za sztukę. | rozwijam |
| 5 | [`amazon/`](amazon) | **Narzędzia Amazon**: anulacje i zwroty z raportów Seller Central (All Orders + transakcje), dzień po dniu i per SKU, liczone w przeglądarce. | pierwsze narzędzie |

![Panel OS — pulpit (dane pokazowe)](docs/screenshots/panel-demo-pulpit.png)

## Dlaczego to robię

Mam 20 lat i prowadzę z tatą małą firmę e-commerce. Sprzedajemy w swoich sklepach i na marketplace'ach (Amazon.de, Kaufland, eBay…), sami pakujemy, wysyłamy i odpisujemy klientom. Codziennie siedzę w [Claude Code](https://claude.com/claude-code) i buduję narzędzia, których naprawdę potrzebujemy.

Większość programów dla firm powstaje z myślą o dużych firmach, a tam panują inne zasady. W małej firmie jedna osoba robi pięć rzeczy naraz, nie ma działu IT i nikt nie ma czasu konfigurować wielkiego systemu. Chcę tworzyć narzędzia, które rozwiązują **problemy małych firm**: proste, szybkie i zrobione dla kogoś, kto wszystko robi sam.

Muszę jakoś zacząć, i to jest ten początek. Mam wiele pomysłów i potrzebuję czasu i narzędzi, żeby zrobić je porządnie.

## Plany

- **Narzędzia pod Amazon.** Import raportów, wypłaty i wstrzymane środki, opłaty, anulacje i zwroty, zmiany cen per SKU, zadania regularne w Seller Central. *(Działa w prywatnym panelu, przenoszę kawałek po kawałku.)*
- **Agent stanów magazynowych.** Stany na żywo (remanent minus zamówienia ze wszystkich kanałów), ostrzeżenia, zanim coś się skończy, co i kiedy zamówić. *(`remanent/`, w budowie.)*
- **Planer ustawienia hali.** Wizualny plan hali magazynowej: regały, strefy, ścieżki. Przesuwasz elementy na ekranie i **widzisz, jak hala będzie wyglądać**, zanim cokolwiek przestawisz fizycznie.
- **Pełny panel BOK.** Więcej automatyzacji n8n (zwroty, reklamacje, pytania o dostawę) w kilku językach, żeby powtarzalne maile odpisywały się same. Pozostałe marketplace'y dodam, **kiedy będą działać dobrze**; nie wrzucam rzeczy, które jeszcze nie działają.
- **Narzędzia do sklepów.** Kolejne funkcje, których sklepy nie mają w standardzie, bez abonamentu za dodatek.

## Zrzuty ekranu

Wszystkie zrzuty pokazują dane pokazowe. Prywatny panel ma wbudowany *tryb nagrywania*, który podmienia prawdziwe dane na pokazowe.

| Panel OS: dashboard | Panel OS: daily reports | Panel OS: goals |
|---|---|---|
| ![](docs/screenshots/panel-demo-pulpit.png) | ![](docs/screenshots/panel-demo-raporty.png) | ![](docs/screenshots/panel-demo-cele.png) |

| Customer-service panel (BOK) | Stock & purchasing (unfinished) |
|---|---|
| ![](docs/screenshots/bok-rozmowa.png) | ![](docs/screenshots/remanent-pulpit.png) |

| Amazon: cancellations & refunds (demo files in `amazon/demo/`) | Shop tools (demo page) |
|---|---|
| ![](docs/screenshots/amazon-anulacje-zwroty.png) | ![](docs/screenshots/narzedzia-sklepu.png) |

## Uruchomienie

Każdy folder to osobny program z własnym README. W skrócie:

```bash
cd panel && npm ci && npm run dev          # Panel OS (data in the browser in dev mode, PHP backend for production)
cd bok && npm ci && npm run api & npm run dev   # BOK (PHP 8.1 + SQLite locally, MySQL in production)
cd remanent && npm ci && npm run dev       # stock & purchasing (PHP backend in public/api)
open narzedzia-sklepu/demo.html            # shop tools: plain JavaScript, no build
cd amazon && npm ci && npm run dev         # Amazon cancellations & refunds
```

W repozytorium nie ma haseł, kluczy API ani danych klientów. Każdy program trzyma sekrety w prywatnej konfiguracji na serwerze.

---

---

## English

Five programs I build for our family business and use every day, published here as **clean copies of my private repositories**: same code, **all company data removed** (names, customers, orders, money, mailboxes and domains are replaced with examples).

| # | Program | What it is | Status |
|---|---|---|---|
| 1 | [`panel/`](panel) | **Panel OS**: the whole operations panel: dashboard, calendar, tasks, budget, goals, reports, knowledge base, content studio, marketplace tabs (Amazon, Kaufland, eBay), shop tabs, recurring tasks and more. | used daily |
| 2 | [`bok/`](bok) | **Customer-service panel (BOK)**: customer emails land in one inbox with a ready reply draft; reply in one click; n8n sends the email. Includes one simple n8n automation. | used daily |
| 3 | [`remanent/`](remanent) | **Stock & purchasing**: stocktake, stock levels, purchase board ("order now / soon"), deliveries in transit, goods receipt, losses, movement log. | **unfinished**, I'm finishing it |
| 4 | [`narzedzia-sklepu/`](narzedzia-sklepu) | **Shop tools**: scripts you paste once into a Shoper/Shopify theme: quantity-tier table, made-to-measure price calculator, price per unit. | growing |
| 5 | [`amazon/`](amazon) | **Amazon tools**: cancellations and refunds from Seller Central reports (All Orders + Transactions), per day and per SKU, computed in the browser. | first tool |

![Panel OS — dashboard (demo data)](docs/screenshots/panel-demo-pulpit.png)

### Why I'm building this

I'm 20 and I run a small e-commerce company with my dad. We sell on our own shops and on marketplaces (Amazon.de, Kaufland, eBay…), we pack and ship ourselves, and we answer customers ourselves. I spend every day in [Claude Code](https://claude.com/claude-code), building the tools we actually need.

Most business software is built for big companies, and big companies run by different rules. In a small company one person does five jobs at once, there's no IT department, and nobody has time to configure a huge system. I want to build tools that solve **small-business problems**: simple, fast, and made for the person who has to do everything themselves.

I have to start somewhere, and this is the start. I have many ideas, and I need the time and the tools to build them properly.

### Where this is going

- **Amazon tools.** Report imports, payouts and held funds, fees, cancellations and returns, price changes per SKU, recurring Seller Central tasks. *(Working in my private panel; moving here piece by piece.)*
- **Inventory agent.** Live stock (stocktake minus orders from every channel), warnings before something runs out, what and when to reorder. *(`remanent/`, in progress.)*
- **Warehouse layout planner.** A visual plan of the warehouse hall: racks, zones, aisles. Move things on screen and **see how the hall will look** before moving anything physically.
- **Full customer-service panel.** More n8n automations (returns, complaints, delivery questions) in several languages, so repetitive emails answer themselves. Marketplace adapters will be added **when they work reliably**; I don't publish things that don't work yet.
- **Shop tools.** More functions shops don't have out of the box, without monthly add-on fees.

## Licencja / License

MIT © 2026 Dawid Szolc
