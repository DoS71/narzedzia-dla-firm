import { parse, stringify } from "yaml";
export const statuses = [
    { id: "scenariusz", label: "Scenariusz", owner: "Claude", gate: "początek i punkty filmu" },
    { id: "do akceptacji scenariusza", label: "Do akceptacji scenariusza", owner: "Dawid", gate: "akceptacja" },
    { id: "do nagrania", label: "Do nagrania", owner: "Dawid", gate: "film nagrany" },
    { id: "montaż", label: "Montaż", owner: "Claude", gate: "film zmontowany" },
    { id: "do akceptacji montażu", label: "Do akceptacji montażu", owner: "Dawid", gate: "akceptacja albo uwagi (wraca do montażu)" },
    { id: "zaplanowane", label: "Zaplanowane", owner: "Dawid", gate: "data publikacji" },
    { id: "opublikowane", label: "Opublikowane", owner: "Dawid", gate: "link do YouTube" },
    { id: "wyniki", label: "Wyniki", owner: "Claude", gate: "wyniki po 7 i 28 dniach" },
] as const;
export type Status = (typeof statuses)[number]["id"];
export const statusIndex = (status: Status) => statuses.findIndex((item) => item.id === status);
export const contentFormats = ["mity", "listy", "kroki", "lekcje", "błędy", "cechy", "cytaty", "twórcy", "książki", "nawyki", "pytania", "historie", "analogie", "korzyści", "kontrasty", "podcasty", "wyzwania", "narzędzia", "przykłady", "wskazówki", "obserwacje"] as const;
export type ContentFormat = (typeof contentFormats)[number];
export type FunnelLevel = "obszary" | "obszar" | "temat" | "odczucie";
export const funnelMemory: {
    level: FunnelLevel;
    armId?: string;
    topicId: string;
    feeling: FeelingType;
} = { level: "obszary", topicId: "", feeling: "obawy" };
export type Receptors = {
    odczucia: string;
    zalezy: string;
    obiekcje: string;
};
export type Tentacle = {
    id: string;
    nazwa: string;
    problem: string;
    receptory?: Receptors;
    produkty?: string[];
    uwagi?: string;
};
export type Octopus = {
    glowa?: string;
    czym_sie_zajmuje?: string;
    idealny_klient?: string;
    co_chce_osiagnac?: string;
    macki: Tentacle[];
};
export type TopicStatus = "pomysł" | "wybrany" | "ma kartę";
export const feelingTypes = ["obawy", "niepokoje", "frustracje", "niejasności", "wątpliwości", "pragnienia", "marzenia", "nadzieje", "dążenia", "cele"] as const;
export type FeelingType = (typeof feelingTypes)[number];
export type FeelingTitle = {
    format: ContentFormat;
    tytul: string;
};
export type Feeling = {
    typ: FeelingType;
    cytat: string;
    tytuly: FeelingTitle[];
};
export const strongD = [
    ["Data", "statystyki i badania"], ["Detail", "szczegóły i przykłady"], ["Drama", "techniki storytellingowe"],
    ["Design", "lepsza struktura, multimedia"], ["Distinctions", "własne doświadczenia i opinie"],
] as const;
export type StrongD = (typeof strongD)[number][0];
export const OCTOPUS_TARGET = { obszary: 8, zwykle: 10, mocne: 5, tematy: 15, odczucia: 10 } as const;
export const formatExamples: Record<ContentFormat, string> = {
    mity: "7 mitów o delegowaniu zadań wirtualnej asystentce", listy: "5 rzeczy, które zaskoczyły mnie, gdy zacząłem delegować", kroki: "Jak deleguję zadania asystentce w 5 krokach",
    lekcje: "Czego nauczyłem się, delegując zadania WA", błędy: "3 błędy, które popełniłem, delegując zadania WA", cechy: "4 cechy skutecznego delegowania zadań",
    cytaty: "„Decyzja, czego nie robić, jest równie ważna, jak co robić”", twórcy: "Od tych osób warto uczyć się delegowania", książki: "5 książek, które przekonają cię do delegowania",
    nawyki: "3 nawyki, które pomagają mi delegować zadania", pytania: "Które zadanie trudno ci było wydelegować, ale się udało?", historie: "Kiedyś nie wierzyłem w delegowanie. Aż pewnego dnia…",
    analogie: "Delegowanie zadań jest jak dyrygowanie orkiestrą…", korzyści: "8 nieoczywistych korzyści z delegowania zadań", kontrasty: "Jak delegowałem kiedyś vs. jak deleguję dzisiaj",
    podcasty: "5 podcastów o delegowaniu, których warto posłuchać", wyzwania: "Największe wyzwanie przy delegowaniu (i jak je pokonać)", narzędzia: "20 narzędzi ułatwiających delegowanie zadań",
    przykłady: "12 zadań, które deleguję wirtualnej asystentce", wskazówki: "7 wskazówek, jak zacząć delegować zadania", obserwacje: "Miesiąc temu zacząłem delegować. Co zauważyłem?",
};
export type Topic = {
    id: string;
    tytul: string;
    mackaId: string;
    problem: string;
    zrodlo: string;
    format?: ContentFormat;
    priorytet: "wysoki" | "średni" | "niski";
    status: TopicStatus;
    odcinekId?: string;
    mocny?: boolean;
    wzmocnienia?: StrongD[];
    odczucia?: Feeling[];
    zatwierdzony?: boolean;
};
export type WebsiteVisits = {
    poprzedni_tydzien: number | null;
    obecny_tydzien: number | null;
};
export type Scene = {
    ekran: string;
    slychac: string;
    minuty: number;
    zrobione?: boolean;
};
export type AiAnimation = {
    nr: string;
    punkt: string;
    pod: string;
    czas: string;
    prompt: string;
    napis: string;
};
export type Material = {
    plik: string;
    co: string;
    zamazac: string;
};
export type Reel = {
    od: string;
    do: string;
    hak: string;
    napis: string;
};
export type Metrics = {
    wyswietlenia: number | null;
    ctr: number | null;
    sredni_czas: string;
    klikniecia: number | null;
    wyswietlenia_rolki: number | null;
};
export type Episode = {
    id: string;
    tytul_roboczy: string;
    tytul_yt: string;
    mackaId: string;
    temat: string;
    tematId?: string;
    cel: ("reklama" | "marka")[];
    problem_odbiorcy: string;
    obietnica: string;
    status: Status;
    tydzien: string;
    data_publikacji: string;
    hak: string;
    sceny: Scene[];
    wezwanie: string;
    link_utm: string;
    rozdzialy_yt: string;
    lista_ujec: string[];
    dane_pokazowe: string;
    materialy: Material[];
    dlugosc_docelowa: string;
    format: string;
    napisy: boolean;
    napisy_styl: string;
    rolka: Reel[];
    miniatura_tekst: string;
    miniatura_tlo: string;
    uwagi_montazowe: string;
    pliki_wynikowe: {
        film: string;
        rolka: string;
        miniatura: string;
    };
    opis_yt: string;
    tagi: string;
    opis_rolki: string;
    link_yt: string;
    link_ig: string;
    kontrola: {
        dane_klientow: boolean;
        hasla: boolean;
        liczby_potwierdzone: boolean;
        zgoda_klienta: "tak" | "nie" | "nie dotyczy";
    };
    uwagi_akceptacji: string;
    wyniki: {
        d7: Metrics;
        d28: Metrics;
    };
    wniosek?: string;
    odpowiedzialny?: string;
    pomyslTytul?: string;
    formatTresci?: ContentFormat;
    animacje?: AiAnimation[];
    animacjeStyl?: string;
};
export const topicCards = (topic: Topic, episodes: Episode[]) => episodes.filter((item) => item.tematId === topic.id || item.id === topic.odcinekId);
export function topicFormatIdeas(topic: Topic): FeelingTitle[] {
    const ideas: FeelingTitle[] = [...(topic.odczucia ?? []).flatMap((feeling) => feeling.tytuly.filter((title) => title.tytul.trim())), { format: topic.format ?? "obserwacje", tytul: topic.tytul }];
    return ideas.filter((idea, index) => ideas.findIndex((other) => other.format === idea.format && other.tytul === idea.tytul) === index);
}
export const formatColor = (format: ContentFormat) => `hsl(${(contentFormats.indexOf(format) * 360) / contentFormats.length} 72% 62%)`;
export const isContentFormat = (value: unknown): value is ContentFormat => contentFormats.includes(value as ContentFormat);
export const emptyMetrics = (): Metrics => ({ wyswietlenia: null, ctr: null, sredni_czas: "", klikniecia: null, wyswietlenia_rolki: null });
export function isoWeek(date = new Date()): string {
    const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const weekday = day.getUTCDay() || 7;
    day.setUTCDate(day.getUTCDate() + 4 - weekday);
    const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((day.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
export function weekMonday(week: string): Date {
    const [year, number] = week.split("-W").map(Number);
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const weekday = jan4.getUTCDay() || 7;
    const monday = new Date(jan4);
    monday.setUTCDate(jan4.getUTCDate() - weekday + 1 + (number - 1) * 7);
    return monday;
}
export const addWeeks = (week: string, count: number) => { const monday = weekMonday(week); monday.setUTCDate(monday.getUTCDate() + count * 7); return isoWeek(new Date(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate())); };
export const weekOfDate = (date: string) => isoWeek(new Date(`${date}T12:00:00`));
export function moveDateToWeek(date: string, week: string): string {
    const weekday = (new Date(`${date}T12:00:00`).getDay() || 7) - 1;
    const day = weekMonday(week);
    day.setUTCDate(day.getUTCDate() + weekday);
    return day.toISOString().slice(0, 10);
}
export const weekRange = (week: string) => { const monday = weekMonday(week); const sunday = new Date(monday); sunday.setUTCDate(monday.getUTCDate() + 6); const fmt = (date: Date) => `${String(date.getUTCDate()).padStart(2, "0")}.${String(date.getUTCMonth() + 1).padStart(2, "0")}`; return `${fmt(monday)}–${fmt(sunday)}`; };
const slug = (text: string) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "odcinek";
export const episodeId = (week: string, title: string) => `${week.toLowerCase()}-${slug(title)}`;
export function newEpisode(fields: Partial<Episode> & {
    tytul_roboczy: string;
    tydzien: string;
}): Episode {
    return {
        id: episodeId(fields.tydzien, fields.tytul_roboczy), tytul_yt: "", mackaId: "", temat: "", cel: ["marka"], problem_odbiorcy: "", obietnica: "", status: "scenariusz", data_publikacji: "",
        hak: "", sceny: [], wezwanie: "", link_utm: "", rozdzialy_yt: "", lista_ujec: [], dane_pokazowe: "",
        materialy: [], dlugosc_docelowa: "", format: "16:9, 1080p", napisy: true, napisy_styl: "", rolka: [], miniatura_tekst: "", miniatura_tlo: "", uwagi_montazowe: "",
        pliki_wynikowe: { film: "", rolka: "", miniatura: "" }, opis_yt: "", tagi: "", opis_rolki: "", link_yt: "", link_ig: "",
        kontrola: { dane_klientow: false, hasla: false, liczby_potwierdzone: false, zgoda_klienta: "nie dotyczy" }, uwagi_akceptacji: "", wyniki: { d7: emptyMetrics(), d28: emptyMetrics() },
        ...fields,
    };
}
const sharedReceptors: Receptors = {
    odczucia: "„robimy to na około, bo nie wiemy, jak inaczej”, bezradność wobec platformy, zmęczenie ręczną robotą",
    zalezy: "czas",
    obiekcje: "„nie zrozumiem tego”, „AI poleje wodę w ważnej sprawie”, „u nas się nie da”, „to drogie”",
};
const starterArms: Array<Omit<Tentacle, "id">> = [
    { nazwa: "Obsługa klienta i marketplace'y — także zagraniczne", problem: "Jak obsługiwać klientów szybko i spójnie na wielu rynkach i kanałach?", receptory: sharedReceptors, produkty: ["agent BOK"] },
    { nazwa: "Sklepy PL i DE na Shopify i Shoper", problem: "Jak uruchomić i rozwijać sklep dopasowany do polskiej i niemieckiej sprzedaży?", receptory: sharedReceptors, produkty: ["wdrożenie sklepu", "narzędzia do sklepów"] },
    { nazwa: "Powtarzalna praca → automatyzacje", problem: "Jak odzyskać czas tracony na czynności, które codziennie wyglądają tak samo?", receptory: sharedReceptors, produkty: ["procesy w n8n", "agent BOK"] },
    { nazwa: "Systemy: SellAsist i BaseLinker", problem: "Jak połączyć system sprzedaży z resztą firmy bez ręcznego przepisywania danych?", receptory: sharedReceptors, produkty: ["integracje"] },
    { nazwa: "AI w firmie", problem: "Jak wdrożyć AI do prawdziwej pracy i zachować kontrolę człowieka?", receptory: sharedReceptors, produkty: ["agent BOK", "procesy w n8n", "panel OS"] },
    { nazwa: "Dla początkujących — jak zacząć", problem: "Od czego zacząć, kiedy narzędzia i automatyzacje wydają się zbyt techniczne?", receptory: sharedReceptors, produkty: ["sklep od zera"] },
];
export const starterOctopus = (): Octopus => ({
    czym_sie_zajmuje: "Wdrażam sklepy na Shoper i Shopify, dopisuję funkcje, których nie ma w sklepie z aplikacjami, spinam je z SellAsist i BaseLinkerem i buduję automatyzacje w n8n — między innymi agenta obsługi klienta.",
    idealny_klient: "Firma, która sprzedaje na kilku marketplace'ach i we własnym sklepie, prowadzi zamówienia w SellAsist albo BaseLinkerze, a wiadomości od klientów przychodzą na kilka skrzynek. Obsługą zajmuje się 1–2 osoby, które toną w powtarzalnych pytaniach.",
    co_chce_osiagnac: "Zautomatyzować pracę, żeby odzyskać czas, który zjada praca powtarzalna.",
    macki: starterArms.map((arm, index) => ({ id: `ramie-${index + 1}`, ...arm, receptory: { ...sharedReceptors }, produkty: [...(arm.produkty ?? [])] })),
});
const starterTitles: Array<Array<[
    string,
    ContentFormat
]>> = [
    [
        ["Jak uporządkować pytania z kilku marketplace'ów", "kroki"], ["5 odpowiedzi, które warto przygotować raz", "listy"], ["Dlaczego klient pyta drugi raz", "obserwacje"], ["Obsługa zagraniczna bez chaosu językowego", "wskazówki"], ["Najczęstsze mity o automatycznej odpowiedzi", "mity"], ["Kiedy odpowiedź musi zatwierdzić człowiek", "lekcje"], ["Jak skrócić czas pierwszej odpowiedzi", "korzyści"], ["Jedna skrzynka kontra kilka paneli", "kontrasty"], ["Pytania, które ujawniają lukę w procesie", "pytania"], ["Prosty standard dobrej odpowiedzi", "cechy"],
    ],
    [
        ["Shopify czy Shoper — jak wybrać na start", "kontrasty"], ["Checklista sklepu gotowego do sprzedaży", "listy"], ["7 błędów przed uruchomieniem sklepu", "błędy"], ["Co zmienia sprzedaż na rynek niemiecki", "obserwacje"], ["Funkcje, których zwykle brakuje po wdrożeniu", "przykłady"], ["Jak zaplanować strukturę kategorii", "kroki"], ["Sklep prosty dla klienta i obsługi", "cechy"], ["Narzędzia przydatne po premierze", "narzędzia"], ["Pierwszy tydzień sklepu — co sprawdzać", "wskazówki"], ["Mit: platforma sama rozwiąże proces", "mity"],
    ],
    [
        ["Po czym poznać, że daną pracę warto zautomatyzować", "cechy"],
        ["Zadania w sklepie, które da się zautomatyzować — przykłady z prawdziwej firmy", "przykłady"],
        ["Ten sam dzień obsługi: ręcznie i z automatem", "kontrasty"],
        ["Błędy, które popełniłem przy pierwszej automatyzacji", "błędy"],
        ["Człowiek w pętli: automat przygotowuje, człowiek klika „wyślij”", "wskazówki"],
        ["Jak sprawdzić automat, zanim dostanie prawo do zmian w systemie", "lekcje"],
        ["Automat, który wie, czego nie wie", "obserwacje"],
        ["Arkusz Google jako panel sterowania automatem", "narzędzia"],
        ["n8n w minutę — co to jest i do czego się nadaje", "analogie"],
        ["Kod zamiast kolejnego abonamentu", "kontrasty"],
        ["Jak policzyć, ile czasu zjada powtarzalna praca", "wyzwania"],
        ["Jak w firmie robiliśmy rzeczy „na około” — i co to kosztowało", "historie"],
    ],
    [
        ["SellAsist i BaseLinker — do czego służą", "analogie"], ["Co połączyć ze sklepem w pierwszej kolejności", "kroki"], ["Najczęstsze błędy przy integracji", "błędy"], ["Jak nie zgubić zamówienia między systemami", "wskazówki"], ["5 sygnałów, że integracja wymaga poprawy", "listy"], ["Jeden proces w dwóch systemach", "przykłady"], ["Ręczny eksport kontra automatyczna synchronizacja", "kontrasty"], ["Narzędzia do sprawdzania przepływu danych", "narzędzia"], ["Pytania przed rozpoczęciem integracji", "pytania"], ["Czego uczy pierwsze nieudane połączenie", "lekcje"],
    ],
    [
        ["AI w firmie bez oddawania mu decyzji", "wskazówki"], ["Agent AI a zwykły czat", "kontrasty"], ["Prezentacja panelu OS", "narzędzia"], ["Jak sprawdzić jakość odpowiedzi AI", "kroki"], ["Mity o AI w małej firmie", "mity"], ["Gdzie AI oszczędza najwięcej czasu", "korzyści"], ["Błędy w pierwszym wdrożeniu AI", "błędy"], ["Człowiek w pętli na prostym przykładzie", "przykłady"], ["Pytania przed podłączeniem AI do danych", "pytania"], ["Czego AI nie powinno robić samo", "obserwacje"],
    ],
    [
        ["Od czego zacząć sklep internetowy", "kroki"], ["10 pojęć, które warto znać", "listy"], ["Pierwsza automatyzacja bez kodowania", "narzędzia"], ["Jak wybrać pierwszy proces do poprawy", "wskazówki"], ["Błędy początkujących w e-commerce", "błędy"], ["Mit: wszystko trzeba umieć samemu", "mity"], ["Prosty sklep kontra sklep przeładowany", "kontrasty"], ["Pytania przed wyborem platformy", "pytania"], ["Historia pierwszego wdrożenia krok po kroku", "historie"], ["Nawyki, które porządkują pracę w sklepie", "nawyki"],
    ],
];
export const starterTopics = (): Topic[] => starterTitles.flatMap((items, armIndex) => items.map(([tytul, format], itemIndex) => ({
    id: `start-r${armIndex + 1}-p${itemIndex + 1}`,
    tytul,
    mackaId: `ramie-${armIndex + 1}`,
    problem: starterArms[armIndex].problem,
    zrodlo: "Plan treści",
    format,
    priorytet: armIndex === 4 && itemIndex === 2 ? "wysoki" : "średni",
    status: armIndex === 4 && itemIndex === 2 ? "ma kartę" : "pomysł",
    ...(armIndex === 4 && itemIndex === 2 ? { odcinekId: "2026-w40-panel-os" } : {}),
})));
export const starterEpisodes = (): Episode[] => [newEpisode({
        id: "2026-w40-panel-os",
        tytul_roboczy: "Prezentacja panelu OS",
        tytul_yt: "Zbudowałem własny panel do prowadzenia firmy. Pracuje w nim AI",
        mackaId: "ramie-5",
        temat: "Prezentacja panelu OS",
        tematId: "start-r5-p3",
        cel: ["reklama", "marka"],
        problem_odbiorcy: "Mam kilka aplikacji i trzy arkusze, a i tak wszystko trzymam w głowie — i żaden gotowy program nie pasuje do tego, jak naprawdę pracujemy.",
        obietnica: "Widz widzi, jak wygląda cała firma w jednym panelu — od kalendarza po filmy na YouTube — i wie, z jakich pięciu elementów taki panel musi się składać, żeby naprawdę działał.",
        status: "do nagrania",
        tydzien: "2026-W40",
        hak: "To jest cała moja firma w jednym panelu. Kalendarz, zadania, filmy, notatki, raporty, pieniądze — wszystko w jednym miejscu, które zbudowałem pod siebie.",
        sceny: [
            { ekran: "Pulpit i szybkie przejścia po modułach", slychac: "Hak — cała firma w jednym miejscu", minuty: 25 },
            { ekran: "Plansza: osobne narzędzia łączą się w panel", slychac: "Problem — firma rozsypana po zakładkach", minuty: 45 },
            { ekran: "Menu modułów", slychac: "Czym jest panel OS", minuty: 35 },
            { ekran: "Pulpit", slychac: "Zwykły początek dnia w panelu", minuty: 40 },
            { ekran: "Kalendarz i eksport .ics", slychac: "Plan dnia i przypomnienia", minuty: 40 },
            { ekran: "Kanban i Zespół", slychac: "AI przygotowuje, człowiek decyduje", minuty: 60 },
            { ekran: "Treści: ośmiornica, tablica, karta i paczka", slychac: "Film od pomysłu do YouTube", minuty: 90 },
            { ekran: "Baza wiedzy i mapa 3D", slychac: "Notatki jako mapa", minuty: 40 },
            { ekran: "Raporty, Budżet i Cele", slychac: "Wieczorne podsumowanie", minuty: 50 },
            { ekran: "Wyszukiwarka Ctrl K", slychac: "Jedna wyszukiwarka", minuty: 25 },
            { ekran: "Panel i ekran logowania", slychac: "Pięć elementów dobrego panelu", minuty: 65 },
            { ekran: "Kanban i Pulpit", slychac: "Trzy pułapki", minuty: 35 },
            { ekran: "dawidszolc.pl/panel-os/", slychac: "Jak mieć taki panel", minuty: 40 },
        ],
        wezwanie: "Zbuduję Ci taki panel pod Twój sposób pracy za 999 zł netto. Co dokładnie wchodzi w cenę, masz na stronie — link w opisie.",
        link_utm: "https://dawidszolc.pl/panel-os/?utm_source=youtube&utm_medium=video&utm_campaign=2026-w40-panel-os",
        lista_ujec: ["Pulpit", "Kalendarz i eksport .ics", "Kanban i Zespół", "Treści: ośmiornica, tablica, karta, paczka", "Baza wiedzy: lista i mapa 3D", "Raporty, Budżet i Cele", "Ctrl K", "Logowanie i Połączenia", "Strona panel-os"],
        dane_pokazowe: "Wyłącznie tryb nagrywania: neutralne nazwy i liczby pokazowe, bez klientów, prywatnych kwot, adresów i danych logowania.",
        materialy: [{ plik: "ujęcia panelu", co: "kopia pokazowa", zamazac: "nic; zatrzymać nagranie, jeśli pojawi się prywatna informacja" }],
        dlugosc_docelowa: "8–10 min",
        format: "16:9, 1080p",
        napisy: true,
        napisy_styl: "Lexend, biel i zieleń",
        rolka: [{ od: "", do: "", hak: "W moim zespole są trzy osoby. Dwie z nich to AI.", napis: "Ja + 2 agenty AI · jeden panel" }],
        miniatura_tekst: "CAŁA FIRMA W 1 PANELU",
        miniatura_tlo: "Zdjęcie autora i mapa modułów w oknie panelu",
        uwagi_montazowe: "Hak bez planszy tytułowej; szybkie cięcia, potem przybliżenia na pokazywane moduły i podświetlony kursor.",
        opis_yt: "Cała moja firma w jednym panelu: kalendarz, zadania, zespół z dwoma agentami AI, filmy od pomysłu do YouTube, baza wiedzy na mapie, raporty i budżet. Dane w filmie są pokazowe.",
        tagi: "panel do firmy, AI w firmie, agenci AI, automatyzacja, e-commerce, zarządzanie zadaniami, system dla firmy, produktywność",
        opis_rolki: "W moim zespole są trzy osoby: ja i dwa agenty AI. Jeden pisze scenariusze, drugi montuje, a ja zatwierdzam. Wszystko w jednym panelu.",
    })];
export const demoEpisodes = (): Episode[] => [
    ...starterEpisodes(),
    newEpisode({ tytul_roboczy: "Kalkulator wyceny w arkuszu", tydzien: "2026-W41", status: "montaż", temat: "Szablon kalkulatora wyceny do pobrania", tytul_yt: "Kalkulator wyceny w arkuszu — szablon do pobrania", dlugosc_docelowa: "10 min" }),
    newEpisode({ tytul_roboczy: "Agent AI w obsłudze klienta", tydzien: "2026-W39", status: "wyniki", temat: "Jak agent AI odpowiada klientom sklepu", tytul_yt: "Agent AI odpowiada klientom sklepu — jak to działa", data_publikacji: "2026-09-17", link_yt: "https://www.youtube.com/watch?v=DEMOagentBK" }),
    newEpisode({ tytul_roboczy: "Sklep w tydzień", tydzien: "2026-W36", status: "wyniki", temat: "Sklep internetowy od zera", tytul_yt: "Sklep internetowy w tydzień — od zera do pierwszego zamówienia", data_publikacji: "2026-08-25", link_yt: "https://www.youtube.com/watch?v=DEMOsklep01",
        wyniki: { d7: { wyswietlenia: 1480, ctr: 6.8, sredni_czas: "3:58", klikniecia: 42, wyswietlenia_rolki: 2100 }, d28: { wyswietlenia: 2950, ctr: 6.1, sredni_czas: "4:01", klikniecia: 77, wyswietlenia_rolki: 3900 } } }),
];
export const recordingMinutes = (episode: Episode) => episode.sceny.reduce((sum, scene) => sum + (Number(scene.minuty) || 0), 0);
export const formatMinutes = (minutes: number) => `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}m`;
export const utmLink = (episode: Episode) => `https://dawidszolc.pl/?utm_source=youtube&utm_medium=video&utm_campaign=${episode.tydzien.toLowerCase()}`;
export function missingToLeave(episode: Episode): string[] {
    const missing: string[] = [];
    switch (episode.status) {
        case "scenariusz":
            if (!episode.hak.trim())
                missing.push("początek (hak)");
            if (!episode.sceny.some((scene) => scene.slychac.trim() || scene.ekran.trim()))
                missing.push("punkty filmu");
            break;
        case "zaplanowane":
            if (!episode.data_publikacji)
                missing.push("data publikacji");
            break;
        case "opublikowane":
            if (!episode.link_yt.trim())
                missing.push("link YouTube");
            break;
    }
    return missing;
}
const yamlOptions = { lineWidth: 0, defaultStringType: "QUOTE_DOUBLE", defaultKeyType: "PLAIN" } as const;
const clean = <T extends Record<string, unknown>>(value: T) => Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined));
const metricsOut = (metrics: Metrics) => clean({ ...metrics }) as Record<string, unknown>;
export function episodeToMarkdown(episode: Episode, tentacleName: string): string {
    const front = {
        id: episode.id, tytul_roboczy: episode.tytul_roboczy, tytul_yt: episode.tytul_yt, macka: tentacleName, temat: episode.temat, format_tresci: episode.formatTresci ?? "", cel: episode.cel, status: episode.status, tydzien: episode.tydzien,
        data_publikacji: episode.data_publikacji || "", problem_odbiorcy: episode.problem_odbiorcy, obietnica: episode.obietnica,
        wezwanie: { tekst: episode.wezwanie, link_utm: episode.link_utm }, rozdzialy_yt: episode.rozdzialy_yt.split("\n").map((line) => line.trim()).filter(Boolean),
        czas_nagrania_suma: formatMinutes(recordingMinutes(episode)), dane_pokazowe: episode.dane_pokazowe,
        dlugosc_docelowa: episode.dlugosc_docelowa, format: episode.format, napisy: { tak: episode.napisy, styl: episode.napisy_styl },
        rolka: episode.rolka.map((reel) => ({ od: reel.od, do: reel.do, hak: reel.hak, napis: reel.napis })), miniatura: { tekst: episode.miniatura_tekst, tlo: episode.miniatura_tlo },
        uwagi_montazowe: episode.uwagi_montazowe, pliki_wynikowe: episode.pliki_wynikowe,
        opis_yt: episode.opis_yt, tagi: episode.tagi, opis_rolki: episode.opis_rolki, linki_po_publikacji: { youtube: episode.link_yt, instagram: episode.link_ig },
        kontrola: episode.kontrola, uwagi_akceptacji: episode.uwagi_akceptacji, wyniki: { dzien_7: metricsOut(episode.wyniki.d7), dzien_28: metricsOut(episode.wyniki.d28) },
    };
    return `---\n${stringify(front, yamlOptions).trimEnd()}\n---\n\n${bodySections(episode)}`;
}
const bodySections = (episode: Episode, withScript = true) => [
    withScript ? `## Hak\n${episode.hak || "…"}` : "",
    withScript ? `## Sceny\n${episode.sceny.map((scene, index) => `${index + 1}. **Ekran:** ${scene.ekran} **Słychać:** ${scene.slychac} *(~${scene.minuty} min nagrania)*`).join("\n") || "…"}` : "",
    withScript ? `## Lista ujęć\n${episode.lista_ujec.map((item) => `- ${item}`).join("\n") || "- …"}` : "",
    `## Materiały i zamazania\n| plik | co pokazuje | zamazać |\n|---|---|---|\n${episode.materialy.map((item) => `| ${item.plik.replace(/\|/g, "/")} | ${item.co.replace(/\|/g, "/")} | ${item.zamazac.replace(/\|/g, "/")} |`).join("\n") || "| … | … | … |"}`,
].filter(Boolean).join("\n\n") + "\n";
export function codexPackage(episode: Episode): string {
    const front = {
        id: episode.id, tytul_roboczy: episode.tytul_roboczy, tydzien: episode.tydzien, dlugosc_docelowa: episode.dlugosc_docelowa, format: episode.format,
        napisy: { tak: episode.napisy, styl: episode.napisy_styl }, rolka: episode.rolka.map((reel) => ({ od: reel.od, do: reel.do, hak: reel.hak, napis: reel.napis, format: "9:16" })),
        miniatura: { tekst: episode.miniatura_tekst, tlo: episode.miniatura_tlo }, uwagi_montazowe: episode.uwagi_montazowe,
        ...(episode.animacje?.length ? { animacje_ai: { styl: episode.animacjeStyl ?? "", lista: episode.animacje } } : {}),
        do_uzupelnienia_po_montazu: ["rozdzialy_yt", "pliki_wynikowe.film", "pliki_wynikowe.rolka", "pliki_wynikowe.miniatura"],
    };
    return `---\n${stringify(front, yamlOptions).trimEnd()}\n---\n\n${bodySections(episode, false)}`;
}
const text = (value: unknown) => (typeof value === "string" ? value : value === null || value === undefined ? "" : String(value));
const num = (value: unknown) => (value === null || value === undefined || value === "" ? null : Number.isFinite(Number(value)) ? Number(value) : null);
const metricsIn = (value: unknown): Metrics => { const data = (value ?? {}) as Record<string, unknown>; return { wyswietlenia: num(data.wyswietlenia), ctr: num(data.ctr), sredni_czas: text(data.sredni_czas), klikniecia: num(data.klikniecia), wyswietlenia_rolki: num(data.wyswietlenia_rolki) }; };
const section = (body: string, title: string) => { const match = body.match(new RegExp(`^## ${title}\\s*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m")); return match ? match[1].trim() : ""; };
const placeholder = (value: string) => (/^[…. ]*$/.test(value) ? "" : value);
export function parseAnimations(source: string): {
    styl: string;
    lista: AiAnimation[];
} {
    const styl = (source.match(/```\n([\s\S]*?)\n```/)?.[1] ?? source.match(/`(Style:[^`]+)`/)?.[1] ?? "").trim();
    const lista = source.split("\n").filter((line) => /^\|\s*[A-Z]\d+\s*\|/.test(line)).map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
        .map((cells) => { const [nr, punkt, pod, czas, prompt, napis] = cells.length >= 6 ? cells : [cells[0], "", ...cells.slice(1)]; return { nr, punkt, pod, czas, prompt, napis }; });
    return { styl, lista };
}
export function markdownToEpisode(source: string, tentacles: Tentacle[], existing?: Episode): Episode {
    const match = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!match)
        throw new Error("Plik nie zaczyna się od nagłówka YAML (--- … ---).");
    const data = (parse(match[1]) ?? {}) as Record<string, unknown>;
    const body = match[2];
    const id = text(data.id).trim();
    if (!id)
        throw new Error("W nagłówku brakuje pola id.");
    const tentacleName = text(data.macka).trim().toLowerCase();
    const tentacle = tentacles.find((item) => item.nazwa.trim().toLowerCase() === tentacleName);
    const status = statuses.some((item) => item.id === data.status) ? (data.status as Status) : existing?.status ?? "scenariusz";
    const wezwanie = (data.wezwanie ?? {}) as Record<string, unknown>;
    const napisy = data.napisy as Record<string, unknown> | boolean | undefined;
    const miniatura = (data.miniatura ?? {}) as Record<string, unknown>;
    const linki = (data.linki_po_publikacji ?? {}) as Record<string, unknown>;
    const kontrola = (data.kontrola ?? {}) as Record<string, unknown>;
    const wyniki = (data.wyniki ?? {}) as Record<string, unknown>;
    const pliki = (data.pliki_wynikowe ?? {}) as Record<string, unknown>;
    const cel = (Array.isArray(data.cel) ? data.cel : [data.cel]).filter((item): item is "reklama" | "marka" => item === "reklama" || item === "marka");
    const hak = placeholder(section(body, "Hak"));
    const sceny = section(body, "Sceny").split("\n").map((line) => line.match(/^\s*\d+\.\s*\*\*Ekran:\*\*\s*(.*?)\s*\*\*Słychać:\*\*\s*(.*?)\s*(?:\*\(~?(\d+)\s*min[^)]*\)\*)?\s*$/)).filter((item): item is RegExpMatchArray => Boolean(item)).map((item) => ({ ekran: item[1], slychac: item[2], minuty: Number(item[3] ?? 0) })).filter((scene) => placeholder(scene.ekran) || placeholder(scene.slychac));
    const lista = section(body, "Lista ujęć").split("\n").map((line) => line.replace(/^\s*[-*]\s*/, "").trim()).filter((line) => placeholder(line));
    const materialy = section(body, "Materiały i zamazania").split("\n").filter((line) => line.trim().startsWith("|")).slice(2).map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim())).filter((cells) => cells.length >= 3 && cells.some((cell) => placeholder(cell))).map(([plik, co, zamazac]) => ({ plik, co, zamazac }));
    const base = existing ?? newEpisode({ tytul_roboczy: text(data.tytul_roboczy) || id, tydzien: text(data.tydzien) || "" });
    const fromText = (key: keyof Episode) => (data[key] === undefined ? (base[key] as string) : text(data[key]));
    return {
        ...base, id, tytul_roboczy: fromText("tytul_roboczy"), tytul_yt: fromText("tytul_yt"), mackaId: tentacle?.id ?? base.mackaId, temat: fromText("temat"), formatTresci: isContentFormat(data.format_tresci) ? data.format_tresci : base.formatTresci,
        cel: cel.length ? cel : base.cel, problem_odbiorcy: fromText("problem_odbiorcy"), obietnica: fromText("obietnica"), status, tydzien: fromText("tydzien"), data_publikacji: fromText("data_publikacji"),
        hak: hak || base.hak, sceny: sceny.length ? sceny : base.sceny, wezwanie: wezwanie.tekst === undefined ? base.wezwanie : text(wezwanie.tekst), link_utm: wezwanie.link_utm === undefined ? base.link_utm : text(wezwanie.link_utm),
        rozdzialy_yt: Array.isArray(data.rozdzialy_yt) ? data.rozdzialy_yt.map(text).join("\n") : base.rozdzialy_yt,
        lista_ujec: lista.length ? lista : base.lista_ujec, dane_pokazowe: fromText("dane_pokazowe"), materialy: materialy.length ? materialy : base.materialy,
        dlugosc_docelowa: fromText("dlugosc_docelowa"), format: fromText("format"), napisy: typeof napisy === "boolean" ? napisy : napisy?.tak === undefined ? base.napisy : Boolean(napisy.tak), napisy_styl: typeof napisy === "object" && napisy?.styl !== undefined ? text(napisy.styl) : base.napisy_styl,
        rolka: Array.isArray(data.rolka) ? (data.rolka as Record<string, unknown>[]).map((reel) => ({ od: text(reel.od), do: text(reel.do), hak: text(reel.hak), napis: text(reel.napis) })) : base.rolka,
        miniatura_tekst: miniatura.tekst === undefined ? base.miniatura_tekst : text(miniatura.tekst), miniatura_tlo: miniatura.tlo === undefined ? base.miniatura_tlo : text(miniatura.tlo), uwagi_montazowe: fromText("uwagi_montazowe"),
        pliki_wynikowe: { film: pliki.film === undefined ? base.pliki_wynikowe.film : text(pliki.film), rolka: pliki.rolka === undefined ? base.pliki_wynikowe.rolka : text(pliki.rolka), miniatura: pliki.miniatura === undefined ? base.pliki_wynikowe.miniatura : text(pliki.miniatura) },
        opis_yt: fromText("opis_yt"), tagi: Array.isArray(data.tagi) ? data.tagi.map(text).join(", ") : fromText("tagi"), opis_rolki: fromText("opis_rolki"),
        link_yt: linki.youtube === undefined ? base.link_yt : text(linki.youtube), link_ig: linki.instagram === undefined ? base.link_ig : text(linki.instagram),
        kontrola: { dane_klientow: kontrola.dane_klientow === undefined ? base.kontrola.dane_klientow : kontrola.dane_klientow === true, hasla: kontrola.hasla === undefined ? base.kontrola.hasla : kontrola.hasla === true, liczby_potwierdzone: kontrola.liczby_potwierdzone === undefined ? base.kontrola.liczby_potwierdzone : kontrola.liczby_potwierdzone === true, zgoda_klienta: kontrola.zgoda_klienta === "tak" || kontrola.zgoda_klienta === true ? "tak" : kontrola.zgoda_klienta === "nie" || kontrola.zgoda_klienta === false ? "nie" : kontrola.zgoda_klienta === undefined ? base.kontrola.zgoda_klienta : "nie dotyczy" },
        uwagi_akceptacji: fromText("uwagi_akceptacji"), wyniki: { d7: wyniki.dzien_7 === undefined ? base.wyniki.d7 : metricsIn(wyniki.dzien_7), d28: wyniki.dzien_28 === undefined ? base.wyniki.d28 : metricsIn(wyniki.dzien_28) },
    };
}
export function downloadText(filename: string, content: string) {
    const url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const panelOsExampleArm = { nazwa: "Narzędzia dla firmy — porządek w pracy i w głowie", problem: "Jak ogarnąć firmę, zadania i myśli w jednym miejscu, zamiast skakać między Notion, Trello i kartkami?" };
export const panelOsExampleTopic: Omit<Topic, "mackaId"> = {
    id: "przyklad-panel-os", tytul: "Jeden panel zamiast Notion i Trello — koniec bałaganu w firmie i w głowie", problem: "Sprawy rozsiane po pięciu aplikacjach, kartkach i pamięci — nic nie jest pod kontrolą.",
    zrodlo: "Własna obserwacja", format: "narzędzia", priorytet: "wysoki", status: "ma kartę", mocny: true, wzmocnienia: ["Detail", "Design", "Distinctions"],
    odczucia: [
        { typ: "obawy", cytat: "„Boję się, że przeniosę wszystko do nowego narzędzia i znowu porzucę je po tygodniu.”", tytuly: [{ format: "listy", tytul: "5 powodów, dla których porzucałem Notion i Trello (i co zmieniłem)" }, { format: "błędy", tytul: "3 błędy, przez które każdy system do zadań mi umierał" }] },
        { typ: "niepokoje", cytat: "„Niepokoi mnie, że ważne sprawy giną między notatkami, mailami i kartkami.”", tytuly: [{ format: "kroki", tytul: "Jak w 3 krokach zebrałem wszystkie sprawy w jednym miejscu" }, { format: "przykłady", tytul: "12 spraw, które wcześniej mi uciekały, a teraz pilnuje ich panel" }] },
        { typ: "frustracje", cytat: "„Frustruje mnie, że w Notion więcej czasu układam strony niż pracuję.”", tytuly: [{ format: "kontrasty", tytul: "Jak planowałem kiedyś w Notion vs. jak planuję dziś w panelu" }, { format: "wyzwania", tytul: "Największy problem z Notion i Trello (i jak go rozwiązałem)" }] },
        { typ: "niejasności", cytat: "„Nie wiem, od czego zacząć porządkowanie, kiedy wszystko jest pilne.”", tytuly: [{ format: "wskazówki", tytul: "7 wskazówek, jak zacząć porządek w firmie, gdy wszystko jest pilne" }, { format: "pytania", tytul: "Od czego ty zaczynasz dzień — od maili czy od planu?" }] },
        { typ: "wątpliwości", cytat: "„Nie jestem pewien, czy własny panel to nie przerost formy nad treścią.”", tytuly: [{ format: "mity", tytul: "5 mitów o własnym panelu do firmy" }, { format: "korzyści", tytul: "8 nieoczywistych korzyści z jednego panelu do firmy i życia" }] },
        { typ: "pragnienia", cytat: "„Chcę rano otworzyć jedną stronę i od razu wiedzieć, co dziś robię.”", tytuly: [{ format: "przykłady", tytul: "Mój poranek z panelem — co widzę na pulpicie" }, { format: "nawyki", tytul: "3 nawyki, dzięki którym panel naprawdę działa" }] },
        { typ: "marzenia", cytat: "„Marzę o głowie wolnej od listy rzeczy do zapamiętania.”", tytuly: [{ format: "historie", tytul: "Kiedyś trzymałem wszystko w głowie. Aż pewnego dnia…" }, { format: "analogie", tytul: "Panel jest jak drugi mózg, który niczego nie zapomina" }] },
        { typ: "nadzieje", cytat: "„Mam nadzieję, że jeden system ogarnie i firmę, i życie prywatne.”", tytuly: [{ format: "cechy", tytul: "4 cechy systemu, który ogarnia firmę i życie naraz" }, { format: "obserwacje", tytul: "Miesiąc z jednym panelem do wszystkiego. Co zauważyłem?" }] },
        { typ: "dążenia", cytat: "„Chcę mieć system, który rośnie razem z firmą, a nie ją ogranicza.”", tytuly: [{ format: "narzędzia", tytul: "Notion, Trello czy własny panel — co wybrać dla firmy" }, { format: "lekcje", tytul: "Czego nauczyłem się, budując własny panel do firmy" }] },
        { typ: "cele", cytat: "„Chcę co tydzień publikować film i nie gubić żadnego etapu.”", tytuly: [{ format: "kroki", tytul: "Jak planuję film od pomysłu do publikacji w 6 krokach" }, { format: "cytaty", tytul: "„Co nie jest zapisane, nie istnieje” — jak to zmieniło moją pracę" }] },
    ],
};
export type OctopusArea = {
    klucz: RegExp;
    nazwa: string;
    problem: string;
    produkty: string[];
    uwagi: string;
    tematy: [
        tytul: string,
        d: StrongD[],
        zrodlo: "claude" | "stary" | "ok",
        uwaga: string
    ][];
};
export const octopusAreas8: OctopusArea[] = [
    { klucz: /marketplace/i, nazwa: "Marketplace'y zagraniczne i polskie", problem: "Jak obsługiwać klientów szybko i spójnie na wielu rynkach i kanałach?", produkty: ["agent BOK"], uwagi: "Propozycja Claude (do weryfikacji): nowy problem — „Jak sprzedawać na wielu marketplace'ach w Polsce i za granicą i nie zgubić się w zasadach, opłatach i ofertach?”, bo obsługa klienta ma teraz własny obszar. Dodać do „prowadzi do”: Strażnik stanów i ofert, Wejście do Niemiec, Kalkulator zysku.", tematy: [
            ["Allegro, Amazon, Kaufland, Empik, Erli, eMAG — od którego marketplace'u zacząć", [], "claude", ""],
            ["Kaufland.de czy Amazon.de — gdzie polskiemu sklepowi łatwiej wejść do Niemiec", [], "claude", ""],
            ["Jedna oferta na sześciu marketplace'ach — jak nie zwariować przy zmianie ceny", [], "claude", ""],
            ["Ceny w złotówkach, euro i lejach — jak ustalać ceny na różnych rynkach", [], "claude", ""],
            ["Zdrowie konta i wstrzymane wypłaty na Amazonie — co sprawdzać co tydzień", [], "claude", ""],
            ["Zasady marketplace'ów się zmieniają — jak być na bieżąco i nie stracić ofert", [], "claude", ""],
            ["Dane producenta (GPSR) w ofertach — co musi być i skąd to wziąć", [], "claude", ""],
            ["eMAG — sprzedaż z Polski do Rumunii, Bułgarii i na Węgry", [], "claude", ""],
            ["Empik i Erli — mniejsze marketplace'y: kiedy warto", [], "claude", ""],
            ["Zwroty z zagranicy — jak je ogarnąć, żeby nie zjadły zysku", [], "claude", ""],
            ["Ile naprawdę kosztuje sprzedaż na każdym marketplace — prowizje obok siebie", ["Data"], "claude", "potrzebne dane z cenników"],
            ["LUCID, Impressum, VAT ID — przez co Amazon.de wyłącza oferty i jak tego uniknąć", ["Data", "Detail"], "claude", ""],
            ["Sprzedaż na 6 marketplace'ach naraz — dzień w firmie klienta od środka", ["Detail", "Design"], "claude", ""],
            ["Najgorszy dzień na marketplace — co się posypało i jak to naprawiłem", ["Drama"], "claude", "potrzebna prawdziwa historia"],
            ["Marketplace czy własny sklep — gdzie budować sprzedaż, moja opinia", ["Distinctions"], "claude", ""],
        ] },
    { klucz: /sklep|shopify|shoper/i, nazwa: "Sklepy PL i DE na Shopify i Shoper", problem: "Jak uruchomić i rozwijać sklep dopasowany do polskiej i niemieckiej sprzedaży?", produkty: ["wdrożenie sklepu", "narzędzia do sklepów"], uwagi: "Propozycja Claude (do weryfikacji): dodać do „prowadzi do”: Kalkulator nietypowych produktów, Wejście do Niemiec.", tematy: [
            ["Shopify czy Shoper — jak wybrać na start", [], "stary", ""],
            ["Checklista sklepu gotowego do sprzedaży", [], "stary", ""],
            ["7 błędów przed uruchomieniem sklepu", [], "stary", ""],
            ["Co zmienia sprzedaż na rynek niemiecki", [], "stary", ""],
            ["Funkcje, których zwykle brakuje po wdrożeniu", [], "stary", ""],
            ["Jak zaplanować strukturę kategorii", [], "stary", ""],
            ["Sklep prosty dla klienta i dla obsługi", [], "stary", ""],
            ["Narzędzia przydatne po premierze sklepu", [], "stary", ""],
            ["Pierwszy tydzień sklepu — co sprawdzać", [], "stary", ""],
            ["Mit: platforma sama rozwiąże proces", [], "stary", ""],
            ["Sklep od zera na ekranie — od pustego Shopify do pierwszego zamówienia", ["Detail", "Design"], "claude", ""],
            ["Jak sklep firmy klienta wchodził do Niemiec — co poszło dobrze, a co nie", ["Drama", "Distinctions"], "claude", "Dawid decyduje, ile może pokazać"],
            ["Sklep w Niemczech to nie tylko tłumaczenie — Impressum, regulamin, płatności, dostawa", ["Detail", "Data"], "claude", ""],
            ["Krótsza droga do zakupu — funkcje, które dopisuję, bo nie ma ich w aplikacjach", ["Detail", "Distinctions"], "claude", ""],
            ["Ile kosztuje sklep na Shopify i na Shoperze przez pierwszy rok", ["Data"], "claude", "potrzebne dane z cenników"],
        ] },
    { klucz: /automaty|powtarzaln/i, nazwa: "Powtarzalna praca → automatyzacje n8n", problem: "Jak odzyskać czas tracony na czynności, które codziennie wyglądają tak samo?", produkty: ["procesy w n8n", "agent BOK"], uwagi: "Propozycja Claude (do weryfikacji): dodać do „prowadzi do”: Strażnik stanów i ofert.", tematy: [
            ["Po czym poznać, że daną pracę warto zautomatyzować", [], "stary", ""],
            ["Zadania w sklepie, które da się zautomatyzować — przykłady z prawdziwej firmy", [], "stary", ""],
            ["Błędy, które popełniłem przy pierwszej automatyzacji", [], "stary", ""],
            ["Jak sprawdzić automat, zanim dostanie prawo do zmian w systemie", [], "stary", ""],
            ["Automat, który wie, czego nie wie", [], "stary", ""],
            ["Arkusz Google jako panel sterowania automatem", [], "stary", ""],
            ["n8n w minutę — co to jest i do czego się nadaje", [], "stary", ""],
            ["Kod zamiast kolejnego abonamentu", [], "stary", ""],
            ["Jak policzyć, ile czasu zjada powtarzalna praca", [], "stary", ""],
            ["Automat, który sam kieruje zamówienia (magazyn, hurt czy detal, kraj)", [], "claude", ""],
            ["Ten sam dzień obsługi: ręcznie i z automatem", ["Detail", "Design"], "stary", ""],
            ["Jak w firmie robiliśmy rzeczy „na około” — i co to kosztowało", ["Drama"], "stary", ""],
            ["Strażnik stanów krok po kroku — automat, który pilnuje stanów w każdym kanale", ["Detail", "Design"], "claude", ""],
            ["Ile godzin w tygodniu zjada ręczna praca — liczby z prawdziwej firmy", ["Data"], "claude", "potrzebne dane"],
            ["Kiedy NIE automatyzować — moja opinia", ["Distinctions"], "claude", ""],
        ] },
    { klucz: /sellasist|baselinker|cms/i, nazwa: "Systemy CMS: SellAsist i BaseLinker", problem: "Jak połączyć system sprzedaży z resztą firmy bez ręcznego przepisywania danych?", produkty: ["integracje"], uwagi: "Propozycja Claude (do weryfikacji): dodać do „prowadzi do”: Migracja BaseLinker → SellAsist.", tematy: [
            ["SellAsist i BaseLinker — do czego służą", [], "stary", ""],
            ["Co połączyć ze sklepem w pierwszej kolejności", [], "stary", ""],
            ["Najczęstsze błędy przy integracji", [], "stary", ""],
            ["Jak nie zgubić zamówienia między systemami", [], "stary", ""],
            ["5 sygnałów, że integracja wymaga poprawy", [], "stary", ""],
            ["Jeden proces w dwóch systemach", [], "stary", ""],
            ["Ręczny eksport kontra automatyczna synchronizacja", [], "stary", ""],
            ["Narzędzia do sprawdzania przepływu danych", [], "stary", ""],
            ["Pytania przed rozpoczęciem integracji", [], "stary", ""],
            ["Czego uczy pierwsze nieudane połączenie", [], "stary", ""],
            ["BaseLinker czy SellAsist — co wybrałem i dlaczego", ["Distinctions"], "claude", ""],
            ["Podwyżki BaseLinkera — co mówią sprzedawcy i co z tym zrobić", ["Data"], "claude", ""],
            ["Przeprowadzka z BaseLinkera do SellAsist krok po kroku na ekranie", ["Detail", "Design"], "claude", ""],
            ["Integracja, która posypała się w najgorszym momencie — historia", ["Drama"], "claude", "potrzebna prawdziwa historia"],
            ["Jak SellAsist spina 6 marketplace'ów i 2 sklepy — schemat od środka", ["Design", "Detail"], "claude", ""],
        ] },
    { klucz: /\bAI\b/, nazwa: "Wdrażanie AI w firmie (jak to dobrze zrobić)", problem: "Jak wdrożyć AI do prawdziwej pracy i zachować kontrolę człowieka?", produkty: ["agent BOK", "procesy w n8n", "panel OS"], uwagi: "", tematy: [
            ["AI w firmie bez oddawania mu decyzji", [], "stary", ""],
            ["Agent AI a zwykły czat — czym się różnią", [], "stary", ""],
            ["Jak sprawdzić jakość odpowiedzi AI", [], "stary", ""],
            ["Mity o AI w małej firmie", [], "stary", ""],
            ["Gdzie AI oszczędza najwięcej czasu", [], "stary", ""],
            ["Błędy w pierwszym wdrożeniu AI", [], "stary", ""],
            ["Człowiek w pętli na prostym przykładzie", [], "stary", ""],
            ["Pytania przed podłączeniem AI do danych firmy", [], "stary", ""],
            ["Czego AI nie powinno robić samo", [], "stary", ""],
            ["AI do opisów produktów i tłumaczeń na niemiecki — co działa, a co trzeba poprawić", [], "claude", ""],
            ["Jak zbudowałem agenta obsługi klienta dla firmy z 6 marketplace'ami i 2 sklepami", ["Drama", "Distinctions"], "claude", ""],
            ["Agent BOK od środka — n8n, AI i zatwierdzanie na ekranie", ["Detail", "Design"], "claude", ""],
            ["Ile odpowiedzi AI człowiek musi poprawić — liczby z prawdziwego wdrożenia", ["Data"], "claude", "potrzebne dane z BOK"],
            ["Moje zasady pracy z AI w firmie", ["Distinctions"], "claude", ""],
            ["AI w moim panelu — co robi za mnie każdego dnia", ["Detail", "Design"], "claude", ""],
        ] },
    { klucz: /początkując/i, nazwa: "Dla początkujących — jak zacząć", problem: "Od czego zacząć, kiedy narzędzia i automatyzacje wydają się zbyt techniczne?", produkty: ["sklep od zera"], uwagi: "Propozycja Claude (do weryfikacji): dodać do „prowadzi do”: Kalkulator zysku (darmowy).", tematy: [
            ["Od czego zacząć sklep internetowy", [], "stary", ""],
            ["10 pojęć, które warto znać", [], "stary", ""],
            ["Pierwsza automatyzacja bez kodowania", [], "stary", ""],
            ["Jak wybrać pierwszy proces do poprawy", [], "stary", ""],
            ["Błędy początkujących w e-commerce", [], "stary", ""],
            ["Mit: wszystko trzeba umieć samemu", [], "stary", ""],
            ["Prosty sklep kontra sklep przeładowany", [], "stary", ""],
            ["Pytania przed wyborem platformy", [], "stary", ""],
            ["Nawyki, które porządkują pracę w sklepie", [], "stary", ""],
            ["Sklep czy marketplace na start — co jest prostsze", [], "claude", ""],
            ["Historia pierwszego wdrożenia krok po kroku", ["Drama"], "stary", ""],
            ["Pierwszy sklep i pierwsza automatyzacja w jeden weekend — na ekranie", ["Detail", "Design"], "claude", ""],
            ["Ile kosztuje start w e-commerce — sklep, marketplace, narzędzia", ["Data"], "claude", "potrzebne dane z cenników"],
            ["Czego żałuję, że nie wiedziałem na starcie", ["Distinctions"], "claude", ""],
            ["Pierwsze 30 dni sklepu — plan dzień po dniu", ["Design"], "claude", ""],
        ] },
    { klucz: /obsług/i, nazwa: "Obsługa Klienta", problem: "", produkty: [], uwagi: "Propozycja Claude (do weryfikacji): problem — „Jak odpowiadać klientom szybko i dobrze, kiedy pytania przychodzą z kilku marketplace'ów i sklepów naraz?”; prowadzi do: Agent BOK.", tematy: [
            ["Jak uporządkować pytania z kilku marketplace'ów", [], "stary", ""],
            ["5 odpowiedzi, które warto przygotować raz", [], "stary", ""],
            ["Dlaczego klient pyta drugi raz", [], "stary", ""],
            ["Obsługa zagraniczna bez chaosu językowego", [], "stary", ""],
            ["Najczęstsze mity o automatycznej odpowiedzi", [], "stary", ""],
            ["Kiedy odpowiedź musi zatwierdzić człowiek", [], "stary", ""],
            ["Jak skrócić czas pierwszej odpowiedzi", [], "stary", ""],
            ["Jedna skrzynka kontra kilka paneli", [], "stary", ""],
            ["Pytania, które ujawniają lukę w procesie", [], "stary", ""],
            ["Prosty standard dobrej odpowiedzi", [], "stary", ""],
            ["„Gdzie jest moja paczka?” — jedno pytanie, które zjada obsługę, i jak automat na nie odpowiada", ["Data", "Detail"], "claude", ""],
            ["Allegro ogranicza wiadomości do kupujących — co to zmienia w obsłudze", ["Data"], "claude", ""],
            ["Dzień w obsłudze klienta przed agentem BOK i po nim", ["Drama", "Design"], "claude", ""],
            ["Najtrudniejsza sprawa klienta, jaką obsłużyliśmy — i czego nas nauczyła", ["Drama"], "claude", "potrzebna prawdziwa historia"],
            ["Moje zasady dobrej odpowiedzi do klienta", ["Distinctions"], "claude", ""],
        ] },
    { klucz: /narzędzi/i, nazwa: "Narzędzia dla firmy E-Commerce", problem: "", produkty: ["Panel do zarządzania firmą i życiem", "Panel do szczegółowej analizy danych i liczb", "Panel do analizy marketingowej", "Kalkulator nietypowych produktów", "Strażnik stanów i ofert", "Kalkulator zysku na produkcie (darmowy)"], uwagi: "Propozycja Claude (do weryfikacji): problem — „Jak mieć firmę, liczby i marketing pod kontrolą w jednym miejscu, zamiast skakać między Excelem, Notion i panelami marketplace'ów?”", tematy: [
            ["Ile naprawdę zarabiasz na produkcie? Prowizja, wysyłka, reklama i zwroty w jednym rachunku", [], "claude", ""],
            ["Kalkulator zysku jako cennik — dodaj własne koszty i ustaw cenę, która się opłaca", [], "claude", ""],
            ["Sprzedałeś towar, którego nie było? Jak automat pilnuje stanów w każdym kanale", [], "claude", ""],
            ["Oferta zniknęła z Amazona — jak dowiedzieć się o tym od razu, a nie po tygodniu", [], "claude", ""],
            ["Kalkulator produktów na wymiar — klient sam liczy cenę kartonu albo rury", [], "claude", ""],
            ["Kiedy gotowa aplikacja do sklepu wystarczy, a kiedy potrzebne jest narzędzie na miarę", [], "claude", ""],
            ["Sprzedaż i koszty ze wszystkich kanałów w jednym widoku", [], "claude", ""],
            ["Które reklamy i treści naprawdę sprzedają", [], "claude", ""],
            ["Notion, Trello czy własny panel — co wybrać dla firmy", [], "claude", ""],
            ["Mój poranek z panelem — co widzę na pulpicie", [], "claude", ""],
            ["Jeden panel zamiast Notion i Trello — koniec bałaganu w firmie i w głowie", ["Detail", "Design", "Distinctions"], "ok", ""],
            ["Allegro liczy prowizję także od dostawy — ile to kosztuje na 100 zamówieniach", ["Data", "Detail"], "claude", "liczby do policzenia na prawdziwych stawkach"],
            ["Jak zbudowałem własny panel do firmy i życia — od bałaganu do porządku", ["Drama", "Distinctions"], "claude", ""],
            ["Budujemy kalkulator zysku na żywo — od pustej tabeli do cennika", ["Detail", "Design"], "claude", ""],
            ["Kalkulator kartonów na wymiar od środka — jak liczy cenę z 3 wymiarów, materiału i nadruku", ["Detail", "Design"], "claude", ""],
        ] },
];
export const areaTopicSource = { claude: "Claude — do weryfikacji", stary: "Stara ośmiornica — do weryfikacji", ok: "Dawid — zatwierdzone" } as const;
export const areaTopics = (area: OctopusArea, areaIndex: number, mackaId: string): Topic[] => area.tematy.map(([tytul, d, zrodlo, uwaga], index) => ({
    id: `o8-${areaIndex + 1}-${index + 1}`, tytul, mackaId, problem: uwaga, zrodlo: areaTopicSource[zrodlo], priorytet: "średni",
    status: zrodlo === "ok" ? "wybrany" : "pomysł", ...(d.length ? { mocny: true, wzmocnienia: d } : {}),
}));
const sameTitle = (a: string, b?: string) => Boolean(a.trim() && b?.trim()) && a.trim().toLowerCase() === b!.trim().toLowerCase();
export const cardMatchesTitle = (card: Episode, title: string) => sameTitle(title, card.pomyslTytul) || sameTitle(title, card.tytul_roboczy) || sameTitle(title, card.tytul_yt);
export const isApproved = (topic: Topic) => topic.zatwierdzony ?? topic.id === panelOsExampleTopic.id;
