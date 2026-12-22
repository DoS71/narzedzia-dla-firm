# Narzędzia do sklepów (Shoper, Shopify i inne)

Funkcje, których platformy sklepowe nie mają w standardzie, napisane raz w kodzie szablonu: **bez abonamentu za dodatek** i bez zależności od cudzego serwera. To narzędzia, o których piszę na stronie dawidszolc.pl (dział „Skrypty i narzędzia”). Chcę je rozwijać dalej.

Otwórz `demo.html` w przeglądarce, żeby zobaczyć wszystkie trzy w działaniu.

| Skrypt | Co robi |
|---|---|
| `src/tabela-pakietow.js` | Tabela progów ilościowych pod ceną: ilość → cena za sztukę → rabat → razem. Klik w wiersz ustawia ilość w koszyku. |
| `src/kalkulator-wymiar.js` | Cena produktu na wymiar liczona od ręki z wymiarów klienta (powierzchnia materiału × cena za m² + start, rabat od ilości). |
| `src/cena-za-sztuke.js` | „0,99 zł / szt.” przy produktach w paczkach; odświeża się po zmianie wariantu. |

## Jak wstawić do sklepu

1. Wgraj pliki `src/*.js` i `src/narzedzia.css` do plików szablonu (Shoper: *Wygląd → Edycja szablonu*, Shopify: *Online Store → Themes → Edit code → assets*).
2. Na karcie produktu dodaj element z atrybutami `data-…` (przykłady w komentarzu na górze każdego pliku i w `demo.html`).
3. Ustaw selektory pól swojego szablonu: `data-cena-z` (element z ceną) i `data-ilosc` (pole ilości).

Każdy skrypt jest samodzielny (czysty JavaScript, bez bibliotek) i działa na kilku produktach na jednej stronie.

## Dalej w planach

- Suwak wymiarów z podglądem produktu.
- Wycena w koszyku dla produktów na wymiar (wariant tworzony z wyliczonej ceny).
- Slider na stronę główną bez ciężkich dodatków.
