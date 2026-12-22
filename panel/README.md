# Panel OS: panel do prowadzenia małej firmy

Kopia mojego prywatnego panelu, z którego korzystam codziennie, **bez żadnych danych**. Wszystkie zakładki zostały, a dane (budżet, zadania, case'y Amazona, raporty, notatki) są puste albo pokazowe. Sekcja firmowa nazywa się tu **„Praca”**.

**Co jest w środku:** pulpit z „wpisami na bieżąco”, kalendarz zbierający wszystko w jednym miejscu, baza wiedzy, notatki, studio treści (YouTube, posty, newsletter, prezentacje), budżet i cele, raporty dnia, zdrowie, samochód, subskrypcje, klienci, książki, trening, a w sekcji **Praca**: panel firmy, sklepy (Shoper, Shopify), marketplace'y (Amazon, Kaufland, eBay) z cennikiem, zmianami cen, asortymentem, case'ami, zadaniami regularnymi, importem raportów i wypłatami, plus zakładki automatyzacji n8n.

**Tryb nagrywania** (Ctrl+Shift+M) przełącza panel na dane pokazowe, więc można go pokazywać na filmach.

## Uruchomienie

```bash
npm ci
npm run dev      # dane w przeglądarce (localStorage), logowanie wyłączone
npm run build    # dist/ + public/api (PHP) na serwer
```

Na serwerze: PHP 8.1+, bez bazy danych. Dane zapisują się jako pliki JSON w ukrytym katalogu poza dostępem z przeglądarki. Logowanie to hasło i kod z aplikacji (2FA), konfiguracja przez `server/setup.php`. W repo nie ma żadnych haseł ani kluczy.

## Jak dopisywać dane

Dane „z rozmowy z Claude Code” wchodzą jako **partie importu** (`src/imports.ts`). Każda partia ma unikalne `id`, dopisuje się raz i nie nadpisuje zmian zrobionych ręcznie.
