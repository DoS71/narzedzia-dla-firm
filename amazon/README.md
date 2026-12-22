# Amazon: anulacje i zwroty

Wgrywasz dwa raporty z Seller Central (Amazon.de) i od razu widzisz:
- ile zamówień anulowano, z których dni i za jaką kwotę (osobno zamówienia Prime),
- ile pieniędzy zwrócono klientom (wiersze „Erstattung” z raportu transakcji),
- których produktów (SKU) dotyczą anulacje i zwroty.

Wszystko liczy się w przeglądarce, pliki nigdzie nie są wysyłane. Dane kupujących (adres, imię i nazwisko, firma, VAT) nie są w ogóle czytane.

```bash
npm ci && npm run dev
```

Pliki do wypróbowania (zmyślone dane) leżą w `demo/`.

**Raporty:**
- **All Orders** (.txt): *Orders → Order Reports → All orders → Order date*. Amazon daje maks. 30 dni na plik, więc wgraj kilka naraz. Scalą się bez duplikatów.
- **Transakcje** (.csv): *Payments → Reports Repository → Transaction*. Niemiecki format liczb i 9 linii opisu na górze są obsłużone.

Dzień zamówienia liczy się według czasu w Niemczech i Polsce (Amazon podaje czas UTC).
