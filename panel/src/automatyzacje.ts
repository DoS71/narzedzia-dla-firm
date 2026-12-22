export type NodeKind = "wyzwalacz" | "poczta" | "kod" | "arkusz" | "api" | "model" | "warunek" | "petla" | "koniec";
export type FlowNode = {
    id: string;
    label: string;
    kind: NodeKind;
    group: string;
    note: string;
    count?: string;
};
export type FlowEdge = {
    from: string;
    to: string;
    label?: string;
};
export type FlowGroup = {
    id: string;
    label: string;
    color: string;
    what: string;
};
export type Flow = {
    id: string;
    name: string;
    what: string;
    trigger: string;
    state: "działa" | "gotowe, niewłączone" | "wycofane";
    nodeCount: number;
    file: string;
    note?: string;
    groups: FlowGroup[];
    nodes: FlowNode[];
    edges: FlowEdge[];
};
export const kindLabel: Record<NodeKind, string> = {
    wyzwalacz: "Wyzwalacz", poczta: "Poczta", kod: "Kod", arkusz: "Arkusz", api: "Połączenie z usługą",
    model: "Model językowy", warunek: "Warunek", petla: "Pętla", koniec: "Koniec",
};
const bokGroups: FlowGroup[] = [
    { id: "wejscie", label: "Wejście", color: "#719bf7", what: "Odbiór poczty ze wszystkich marketplace'ów i sprowadzenie jej do jednego kształtu." },
    { id: "rozpoznanie", label: "Rozpoznanie", color: "#5ec8d8", what: "Odsianie tego, co już obsłużone, i znalezienie zamówienia, którego dotyczy wiadomość." },
    { id: "odpowiedz", label: "Odpowiedź", color: "#b08cec", what: "Zebranie kontekstu, napisanie odpowiedzi przez model i sprawdzenie jej przez bramki." },
    { id: "dzialania", label: "Działania", color: "#f2a65a", what: "Co trzeba zrobić poza odpowiedzią: anulowanie, hala, biuro." },
    { id: "kolejki", label: "Kolejki", color: "#66d39a", what: "Rozdzielenie sprawy do właściwej zakładki w arkuszu — człowiek decyduje, co wychodzi." },
];
const bokFlow: Flow = {
    id: "bok-rdzen", name: "BOK — rdzeń", file: "BOK-v7.json", state: "działa", nodeCount: 122,
    trigger: "Nowa wiadomość w jednej z 13 skrzynek IMAP",
    what: "Czyta wiadomości od klientów ze wszystkich marketplace'ów, znajduje zamówienie w SellAsist, pisze odpowiedź i odkłada ją człowiekowi do akceptacji.",
    note: "Na rysunku widać kształt przepływu. Powtarzalne węzły są zwinięte w jeden (13 skrzynek, 9 adapterów, 6 węzłów wygaszania), dlatego kafelków jest mniej niż węzłów w n8n.",
    groups: bokGroups,
    nodes: [
        { id: "skrzynki", label: "Skrzynki IMAP", kind: "poczta", group: "wejscie", count: "13", note: "Po jednym węźle na folder: wiadomości i dyskusje z każdego marketplace'u oraz sklep. Każda skrzynka to osobne połączenie IMAP, dlatego narzędzia diagnostyczne muszą być wyłączone." },
        { id: "tozsamosc", label: "Tożsamość maila i kanał", kind: "kod", group: "wejscie", note: "Rozpoznaje, z której skrzynki i z jakiego marketplace'u przyszła wiadomość. Od tego zależy, który adapter ją przetworzy." },
        { id: "adaptery", label: "Adaptery marketplace", kind: "kod", group: "wejscie", count: "9", note: "Allegro, Amazon, eBay, Erli, eMAG, Kaufland, Empik, Temu i adapter dla nierozpoznanych. Każdy wyciąga z innego szablonu maila to samo: kto pisze, w jakiej sprawie i do którego zamówienia." },
        { id: "wiadomosc", label: "Wiadomość", kind: "kod", group: "wejscie", note: "Scala wyjście adapterów w jeden kształt: nadawca, treść, kanał, numer zamówienia. Dalej przepływ nie wie już, skąd przyszła wiadomość." },
        { id: "znane", label: "Znane wiadomości", kind: "arkusz", group: "rozpoznanie", note: "Pobiera z arkusza listę wiadomości już przyjętych, żeby nie obsłużyć tej samej dwa razy." },
        { id: "duplikaty", label: "Odsiej duplikaty", kind: "kod", group: "rozpoznanie", note: "Porównuje z listą znanych i przepuszcza tylko nowe. Bez tego każde uruchomienie odpowiadałoby jeszcze raz na te same maile." },
        { id: "petla", label: "Pętla po wiadomościach", kind: "petla", group: "rozpoznanie", note: "Bierze wiadomości pojedynczo. Dzięki temu błąd na jednej sprawie nie zatrzymuje pozostałych." },
        { id: "koniec", label: "Koniec", kind: "koniec", group: "rozpoznanie", note: "Pętla skończyła — nie ma więcej wiadomości do obsłużenia." },
        { id: "logprzyjete", label: "Log: przyjęte", kind: "arkusz", group: "rozpoznanie", note: "Zapisuje wiadomość jako przyjętą, zanim zacznie się praca. Jeśli coś dalej padnie, wiadomo, że sprawa już weszła." },
        { id: "mapuj", label: "Mapuj klucze", kind: "kod", group: "rozpoznanie", note: "Przygotowuje dane pod wyszukiwanie: numer zamówienia, e-mail, nazwa kupującego." },
        { id: "szukaj", label: "Szukaj zamówień", kind: "api", group: "rozpoznanie", note: "Pyta SellAsist o zamówienia pasujące do tych kluczy." },
        { id: "wybor", label: "Wybór zamówienia", kind: "kod", group: "rozpoznanie", note: "Z kilku trafień wybiera właściwe. Gdy pewności nie ma, sprawa i tak pójdzie do człowieka." },
        { id: "pelne", label: "Pełne dane zamówienia", kind: "api", group: "rozpoznanie", note: "Dociąga szczegóły wybranego zamówienia: pozycje, status, wysyłkę, płatność." },
        { id: "kontekst", label: "Kontekst dla modelu", kind: "kod", group: "odpowiedz", note: "Składa to, co model dostanie: wiadomość klienta, dane zamówienia, zasady odpowiadania. Wiedza wewnętrzna firmy tu nie wchodzi." },
        { id: "model", label: "Model językowy", kind: "model", group: "odpowiedz", note: "Pisze propozycję odpowiedzi. Na produkcji działa v7; przygotowana jest v8 na Claude Sonnet — jeszcze niewłączona." },
        { id: "bramki", label: "Bramki bezpieczeństwa", kind: "kod", group: "odpowiedz", note: "Sprawdza odpowiedź, zanim ktokolwiek ją zobaczy: żadnych obietnic terminów i kwot, żadnych zmyślonych numerów, właściwy język. Odpowiedź, która nie przejdzie, trafia do sprawdzenia." },
        { id: "czyanuluj", label: "Czy anulować w SellAsist", kind: "warunek", group: "dzialania", note: "Czy klient prosi o anulowanie zamówienia." },
        { id: "anuluj", label: "Anuluj w SellAsist", kind: "api", group: "dzialania", note: "Anuluje zamówienie w sklepie." },
        { id: "czyhala", label: "Czy powiadomić halę", kind: "warunek", group: "dzialania", note: "Czy paczka może być jeszcze na hali i trzeba ją zatrzymać." },
        { id: "hala", label: "Mail do hali", kind: "poczta", group: "dzialania", note: "Wiadomość do magazynu, żeby wstrzymać wysyłkę." },
        { id: "czybiuro", label: "Czy przekazać do biura", kind: "warunek", group: "dzialania", note: "Sprawy księgowe i formalne, których BOK nie załatwia." },
        { id: "biuro", label: "Mail do biura", kind: "poczta", group: "dzialania", note: "Przekazanie sprawy do biura wraz z kontekstem." },
        { id: "czyzmiana", label: "Czy zapisać zmianę zewnętrzną", kind: "warunek", group: "dzialania", note: "Czy klient zgłasza zmianę, o której sklep sam by się nie dowiedział (np. inny adres)." },
        { id: "zmiany", label: "Arkusz: zmiany zewnętrzne", kind: "arkusz", group: "dzialania", note: "Zapis takich zmian, żeby nie zginęły między systemami." },
        { id: "rozdziel", label: "Rozdziel kolejki", kind: "kod", group: "kolejki", note: "Decyduje, do której zakładki arkusza trafi sprawa." },
        { id: "czyluka", label: "Czy luka wiedzy", kind: "warunek", group: "kolejki", note: "Czy padło pytanie, na które nie mamy odpowiedzi w zasadach." },
        { id: "luki", label: "Arkusz: luki wiedzy", kind: "arkusz", group: "kolejki", note: "Lista pytań bez odpowiedzi. Z niej biorą się kolejne zasady dla modelu." },
        { id: "zamknac", label: "Zamknąć bez odpowiedzi", kind: "warunek", group: "kolejki", note: "Powiadomienia i automaty, na które nikt nie musi odpisywać." },
        { id: "obsluzone", label: "Log: obsłużone", kind: "arkusz", group: "kolejki", note: "Sprawa zamknięta bez odpowiedzi — zostaje tylko ślad." },
        { id: "czyzwrot", label: "Czy zwrot lub reklamacja", kind: "warunek", group: "kolejki", note: "Zwroty i reklamacje idą osobno, bo mają własne terminy." },
        { id: "zwroty", label: "Arkusz: zwroty i reklamacje", kind: "arkusz", group: "kolejki", note: "Kolejka zwrotów i reklamacji do decyzji człowieka." },
        { id: "czyodp", label: "Czy odpowiedź do klienta", kind: "warunek", group: "kolejki", note: "Czy odpowiedź przeszła bramki i może iść do akceptacji." },
        { id: "akceptacja", label: "Arkusz: do akceptacji", kind: "arkusz", group: "kolejki", note: "Gotowa odpowiedź czeka na kliknięcie człowieka. Dopiero wtedy przepływ wysyłki wyśle ją do klienta." },
        { id: "sprawdzenie", label: "Arkusz: do sprawdzenia", kind: "arkusz", group: "kolejki", note: "Sprawy, przy których model nie był pewny albo bramki zatrzymały odpowiedź." },
        { id: "wygas", label: "Wygaszanie w pozostałych kolejkach", kind: "arkusz", group: "kolejki", count: "6", note: "Jedna sprawa bywa w kilku kolejkach. Gdy człowiek zamknie ją w jednej, te węzły gaszą ją w pozostałych, żeby nikt nie robił tego drugi raz." },
    ],
    edges: [
        { from: "skrzynki", to: "tozsamosc" }, { from: "tozsamosc", to: "adaptery" }, { from: "adaptery", to: "wiadomosc" },
        { from: "wiadomosc", to: "znane" }, { from: "znane", to: "duplikaty" }, { from: "duplikaty", to: "petla" },
        { from: "petla", to: "koniec", label: "koniec" }, { from: "petla", to: "logprzyjete", label: "kolejna" },
        { from: "logprzyjete", to: "mapuj" }, { from: "mapuj", to: "szukaj" }, { from: "szukaj", to: "wybor" },
        { from: "wybor", to: "pelne" }, { from: "pelne", to: "kontekst" }, { from: "kontekst", to: "model" },
        { from: "model", to: "bramki" },
        { from: "bramki", to: "czyanuluj" }, { from: "bramki", to: "czyzmiana" },
        { from: "czyanuluj", to: "anuluj", label: "tak" }, { from: "czyanuluj", to: "czybiuro", label: "nie" },
        { from: "anuluj", to: "czyhala" }, { from: "czyhala", to: "hala", label: "tak" },
        { from: "czybiuro", to: "biuro", label: "tak" },
        { from: "czyzmiana", to: "zmiany", label: "tak" },
        { from: "hala", to: "rozdziel" }, { from: "biuro", to: "rozdziel" },
        { from: "rozdziel", to: "zamknac" }, { from: "rozdziel", to: "czyluka" },
        { from: "czyluka", to: "luki", label: "tak" },
        { from: "zamknac", to: "obsluzone", label: "tak" }, { from: "zamknac", to: "czyzwrot", label: "nie" },
        { from: "czyzwrot", to: "zwroty", label: "tak" }, { from: "czyzwrot", to: "czyodp", label: "nie" },
        { from: "czyodp", to: "akceptacja", label: "tak" }, { from: "czyodp", to: "sprawdzenie", label: "nie" },
        { from: "akceptacja", to: "wygas" }, { from: "zwroty", to: "wygas" }, { from: "sprawdzenie", to: "wygas" },
    ],
};
const wysylkaFlow: Flow = {
    id: "bok-wysylka", name: "BOK — wysyłka", file: "BOK-wysylka.json", state: "działa", nodeCount: 14,
    trigger: "Co 15 minut",
    what: "Zabiera z arkusza odpowiedzi zaakceptowane przez człowieka, wysyła je mailem i zamyka sprawę. Ten sam zestaw kroków działa osobno dla trzech kolejek.",
    note: "Trzy kolejki (Wiadomości, Do sprawdzenia, Zwroty) mają identyczny łańcuch — na rysunku pokazany raz.",
    groups: [
        { id: "pobranie", label: "Pobranie", color: "#719bf7", what: "Co 15 minut sprawdza, czy człowiek coś zaakceptował." },
        { id: "wysylka", label: "Wysyłka", color: "#f2a65a", what: "Blokada przed podwójną wysyłką, wysłanie maila i zapis wyniku." },
        { id: "zamkniecie", label: "Zamknięcie", color: "#66d39a", what: "Przeniesienie sprawy do zrobionych i zapis naszej odpowiedzi." },
    ],
    nodes: [
        { id: "zegar", label: "Co 15 minut", kind: "wyzwalacz", group: "pobranie", note: "Harmonogram. Nie reaguje na pocztę — tylko zagląda do arkusza." },
        { id: "pobierz", label: "Pobierz do wysyłki", kind: "arkusz", group: "pobranie", note: "Bierze wiersze oznaczone przez człowieka jako gotowe do wysłania." },
        { id: "przygotuj", label: "Przygotuj email", kind: "kod", group: "pobranie", note: "Składa temat, treść i adresata, pilnując wątku, żeby odpowiedź doszła w tej samej rozmowie." },
        { id: "petlaw", label: "Pętla wysyłki", kind: "petla", group: "wysylka", note: "Wysyła pojedynczo, żeby jeden błędny adres nie zablokował reszty." },
        { id: "zablokuj", label: "Zablokuj wysyłkę", kind: "arkusz", group: "wysylka", note: "Zaznacza wiersz jako „w trakcie”, zanim mail wyjdzie. To zabezpieczenie przed wysłaniem dwa razy, gdy przepływ ruszy ponownie." },
        { id: "wyslij", label: "Wyślij email", kind: "poczta", group: "wysylka", note: "Wysyła odpowiedź do klienta ze skrzynki właściwej dla kanału." },
        { id: "zapisz", label: "Zapisz wysłane", kind: "arkusz", group: "wysylka", note: "Zapis daty i treści tego, co poszło." },
        { id: "blad", label: "Zapisz błąd", kind: "arkusz", group: "wysylka", note: "Gdy wysyłka się nie uda, powód trafia do arkusza i sprawa wraca do człowieka." },
        { id: "log", label: "Log odpowiedzi", kind: "arkusz", group: "zamkniecie", note: "Nasza odpowiedź ląduje w historii rozmowy z klientem." },
        { id: "zrobione", label: "Zapisz w Zrobione", kind: "arkusz", group: "zamkniecie", note: "Sprawa przechodzi do zakładki ze zrobionymi." },
        { id: "oznacz", label: "Oznacz zrobione", kind: "arkusz", group: "zamkniecie", note: "Zdejmuje sprawę z kolejki roboczej." },
    ],
    edges: [
        { from: "zegar", to: "pobierz" }, { from: "pobierz", to: "przygotuj" }, { from: "przygotuj", to: "petlaw" },
        { from: "petlaw", to: "zablokuj" }, { from: "zablokuj", to: "wyslij" },
        { from: "wyslij", to: "zapisz", label: "poszło" }, { from: "wyslij", to: "blad", label: "błąd" },
        { from: "zapisz", to: "log" }, { from: "log", to: "zrobione" }, { from: "zrobione", to: "oznacz" },
    ],
};
const rozmowyFlow: Flow = {
    id: "bok-rozmowy", name: "BOK — rozmowy", file: "BOK-rozmowy.json", state: "działa", nodeCount: 6,
    trigger: "Ręcznie albo co 15 minut",
    what: "Składa pojedyncze maile w rozmowy z klientem — tak, żeby w arkuszu dało się przeczytać cały wątek, a nie luźne wiadomości.",
    groups: [
        { id: "start", label: "Start", color: "#719bf7", what: "Odpalane ręcznie przyciskiem albo z harmonogramu." },
        { id: "praca", label: "Składanie", color: "#b08cec", what: "Pogrupowanie historii w wątki i zapis gotowego widoku." },
    ],
    nodes: [
        { id: "recznie", label: "Odśwież teraz", kind: "wyzwalacz", group: "start", note: "Przycisk do odpalenia na żądanie, gdy chcesz zobaczyć świeży widok." },
        { id: "zegar2", label: "Co 15 minut", kind: "wyzwalacz", group: "start", note: "To samo, tylko z harmonogramu." },
        { id: "historia", label: "Cała historia", kind: "arkusz", group: "praca", note: "Pobiera wszystkie zapisane wiadomości — przychodzące i nasze odpowiedzi." },
        { id: "pogrupuj", label: "Pogrupuj rozmowy", kind: "kod", group: "praca", note: "Łączy wiadomości w wątki po kliencie i zamówieniu, układa je w czasie." },
        { id: "zapiszw", label: "Zapisz widok", kind: "arkusz", group: "praca", note: "Zapisuje gotowy widok rozmów do osobnej zakładki." },
    ],
    edges: [
        { from: "recznie", to: "historia" }, { from: "zegar2", to: "historia" },
        { from: "historia", to: "pogrupuj" }, { from: "pogrupuj", to: "zapiszw" },
    ],
};
const demoBok: Flow = {
    ...bokFlow, id: "demo-bok", name: "Obsługa klienta — rdzeń", file: "przepływ pokazowy", nodeCount: 86,
    what: "Czyta wiadomości od klientów ze wszystkich sklepów, znajduje zamówienie, pisze odpowiedź i odkłada ją człowiekowi do akceptacji.",
    note: "Przepływ pokazowy. Powtarzalne węzły są zwinięte w jeden kafelek.",
    trigger: "Nowa wiadomość w skrzynce",
    nodes: bokFlow.nodes.map((node) => node.id === "skrzynki"
        ? { ...node, label: "Skrzynki pocztowe", count: "6", note: "Po jednym węźle na skrzynkę sklepu. Każda to osobne połączenie, więc narzędzia diagnostyczne muszą być wyłączone." }
        : node.id === "adaptery" ? { ...node, label: "Adaptery sklepów", count: "5", note: "Każdy sklep przysyła maile w innym szablonie. Adapter wyciąga z nich to samo: kto pisze, w jakiej sprawie i do którego zamówienia." }
            : node.id === "szukaj" ? { ...node, label: "Szukaj zamówień", note: "Pyta sklep o zamówienia pasujące do tych kluczy." }
                : node.id === "anuluj" ? { ...node, label: "Anuluj zamówienie", note: "Anuluje zamówienie w sklepie." }
                    : node.id === "czyanuluj" ? { ...node, label: "Czy anulować zamówienie", note: "Czy klient prosi o anulowanie zamówienia." }
                        : node.id === "model" ? { ...node, note: "Pisze propozycję odpowiedzi na podstawie wiadomości i danych zamówienia." }
                            : node),
};
const demoWysylka: Flow = { ...wysylkaFlow, id: "demo-wysylka", name: "Obsługa klienta — wysyłka", file: "przepływ pokazowy" };
const demoRozmowy: Flow = { ...rozmowyFlow, id: "demo-rozmowy", name: "Obsługa klienta — rozmowy", file: "przepływ pokazowy" };
export const demoFlows: Flow[] = [demoBok, demoWysylka, demoRozmowy];
export type Placed = {
    node: FlowNode;
    col: number;
    row: number;
};
export type Layout = {
    placed: Placed[];
    at: Map<string, Placed>;
    cols: number;
    rows: number;
};
export function layout(flow: Flow): Layout {
    const parents = new Map<string, string[]>();
    for (const node of flow.nodes)
        parents.set(node.id, []);
    for (const edge of flow.edges)
        parents.get(edge.to)?.push(edge.from);
    const col = new Map<string, number>();
    for (let pass = 0; pass < flow.nodes.length; pass++) {
        let moved = false;
        for (const node of flow.nodes) {
            const depth = Math.max(0, ...(parents.get(node.id) ?? []).map((id) => (col.get(id) ?? 0) + 1));
            if (depth !== (col.get(node.id) ?? 0)) {
                col.set(node.id, depth);
                moved = true;
            }
        }
        if (!moved)
            break;
    }
    const order = new Map(flow.groups.map((group, index) => [group.id, index]));
    const byCol = new Map<number, FlowNode[]>();
    for (const node of flow.nodes) {
        const key = col.get(node.id) ?? 0;
        byCol.set(key, [...(byCol.get(key) ?? []), node]);
    }
    const placed: Placed[] = [];
    for (const [key, nodes] of byCol) {
        nodes.sort((a, b) => (order.get(a.group) ?? 0) - (order.get(b.group) ?? 0) || flow.nodes.indexOf(a) - flow.nodes.indexOf(b));
        nodes.forEach((node, index) => placed.push({ node, col: key, row: index }));
    }
    const at = new Map(placed.map((item) => [item.node.id, item]));
    return { placed, at, cols: Math.max(...placed.map((item) => item.col)) + 1, rows: Math.max(...placed.map((item) => item.row)) + 1 };
}
export const flows: Flow[] = demoFlows;
