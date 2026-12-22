import { createContext, useContext, useEffect, useRef, useState } from "react";
export const DataScopeContext = createContext<"live" | "demo">("live");
export const ChannelContext = createContext("");
const demoSeeds: Record<string, unknown> = {
    "module:wiedza": [{ "id": "demo-w1", "date": "2026-09-01", "title": "Jak opisać proces przed automatyzacją", "category": "Automatyzacje", "note": "Najpierw krok po kroku na kartce: kto, co, kiedy. Dopiero potem [[Mapa procesów w firmie]]. #procesy" }, { "id": "demo-w2", "date": "2026-09-02", "title": "Mapa procesów w firmie", "category": "Automatyzacje", "note": "Każdy proces: wejście, kroki, wyjście, właściciel. Zobacz [[Checklista wdrożenia automatyzacji]]. #procesy" }, { "id": "demo-w3", "date": "2026-09-03", "title": "Checklista wdrożenia automatyzacji", "category": "Automatyzacje", "note": "Tryb próbny, logi, ręczne zatwierdzanie na start, dopiero potem pełna automatyka. #wdrożenia" }, { "id": "demo-w4", "date": "2026-09-04", "title": "Webhooki — podstawy", "category": "Automatyzacje", "note": "Aplikacja wysyła zdarzenie pod adres, automat reaguje. Bezpieczeństwo: sekret w nagłówku. #integracje" }, { "id": "demo-w5", "date": "2026-09-05", "title": "Harmonogramy zadań", "category": "Automatyzacje", "note": "Co 15 minut sprawdza kolejkę, raz dziennie raport. [[Raport dzienny z automatu]] #procesy" }, { "id": "demo-w6", "date": "2026-09-06", "title": "Raport dzienny z automatu", "category": "Automatyzacje", "note": "Liczba spraw, ile do człowieka, ile błędów. Jedna wiadomość rano. #raporty" }, { "id": "demo-w7", "date": "2026-09-07", "title": "Karta produktu, która sprzedaje", "category": "Sklepy internetowe", "note": "Zdjęcia w użyciu, wymiary w tabeli, odpowiedzi na obiekcje. [[Opisy produktów z AI]] #sprzedaż" }, { "id": "demo-w8", "date": "2026-09-08", "title": "Zwroty — dobra polityka", "category": "Sklepy internetowe", "note": "Jasny termin, prosty formularz, informacja o kosztach. #obsługa-klienta" }, { "id": "demo-w9", "date": "2026-09-09", "title": "Obsługa klienta — szablony", "category": "Sklepy internetowe", "note": "Szablon to szkic, nie odpowiedź. Zawsze dopasuj do klienta. [[Asystent AI do obsługi klienta]] #obsługa-klienta" }, { "id": "demo-w10", "date": "2026-09-10", "title": "Konfiguracja sklepu krok po kroku", "category": "Sklepy internetowe", "note": "Domena, płatności, dostawy, regulamin, pierwsze produkty. #wdrożenia" }, { "id": "demo-w11", "date": "2026-09-11", "title": "Marketplace a własny sklep", "category": "Sklepy internetowe", "note": "Marketplace daje ruch, własny sklep daje marżę i dane o klientach. #sprzedaż" }, { "id": "demo-w12", "date": "2026-09-12", "title": "Asystent AI do obsługi klienta", "category": "AI", "note": "AI przygotowuje szkic, człowiek zatwierdza. Bramki: fakty, linki, obietnice. #ai" }, { "id": "demo-w13", "date": "2026-09-13", "title": "Opisy produktów z AI", "category": "AI", "note": "Podaj cechy i grupę docelową, poproś o trzy wersje, wybierz i popraw. #ai" }, { "id": "demo-w14", "date": "2026-09-14", "title": "Jak pisać polecenia dla AI", "category": "AI", "note": "Kontekst, zadanie, format odpowiedzi, przykład. [[Agenci AI w zespole]] #ai" }, { "id": "demo-w15", "date": "2026-09-15", "title": "Agenci AI w zespole", "category": "AI", "note": "Jeden pisze scenariusze, drugi montuje. Każdy ma swoją kolumnę w Kanbanie. #zespół" }, { "id": "demo-w16", "date": "2026-09-16", "title": "Czego nie dawać AI", "category": "AI", "note": "Hasła, klucze, dane klientów bez zgody — nigdy. #bezpieczeństwo" }, { "id": "demo-w17", "date": "2026-09-17", "title": "Ośmiornica tematów", "category": "Marketing", "note": "Głowa = grupa docelowa, ramiona = tematy, przyssawki = pomysły. [[Kalendarz publikacji]] #treści" }, { "id": "demo-w18", "date": "2026-09-18", "title": "Kalendarz publikacji", "category": "Marketing", "note": "Jeden film tygodniowo, rolka z każdego filmu. #treści" }, { "id": "demo-w19", "date": "2026-09-19", "title": "Hak w pierwszych 15 sekundach", "category": "Marketing", "note": "Obietnica + dowód na ekranie. Bez planszy tytułowej. #youtube" }, { "id": "demo-w20", "date": "2026-09-20", "title": "Miniatura — zasady", "category": "Marketing", "note": "Maksymalnie 4 słowa, jeden kolor akcentu, twarz albo przedmiot. #youtube" }, { "id": "demo-w21", "date": "2026-09-21", "title": "Link w opisie z UTM", "category": "Marketing", "note": "Każdy film ma własny parametr kampanii — widać, co przyprowadza klientów. #analityka" }, { "id": "demo-w22", "date": "2026-09-22", "title": "Panel dla małej firmy", "category": "Pomysły", "note": "Moduły pod sposób pracy klienta, logowanie, dane na jego serwerze. [[Mapa procesów w firmie]] #produkty" }, { "id": "demo-w23", "date": "2026-09-23", "title": "Kurs: automatyzacje od zera", "category": "Pomysły", "note": "Pięć lekcji, jeden projekt na koniec. #produkty" }, { "id": "demo-w24", "date": "2026-09-24", "title": "Seria filmów o narzędziach", "category": "Pomysły", "note": "Jedno narzędzie, jeden problem, jedno rozwiązanie. [[Ośmiornica tematów]] #treści" }],
    "filmy:lista": [
        { id: "demo-f1", url: "https://example.com/film-1", title: "Jak zaplanować tydzień w 15 minut", author: "Kanał o produktywności", image: "", site: "YouTube", seconds: 742, status: "do", addedAt: "2026-10-10T09:00:00.000Z", tags: ["Produktywność"], pinned: true },
        { id: "demo-f2", url: "https://example.com/film-2", title: "Automatyzacje w małej firmie — od czego zacząć", author: "Akademia automatyzacji", image: "", site: "YouTube", seconds: 1835, status: "oglądam", addedAt: "2026-10-09T18:00:00.000Z", tags: ["Automatyzacje"], stopAt: "12:30" },
        { id: "demo-f3", url: "https://example.com/film-3", title: "Miniatury, które klikają się same", author: "Szkoła YouTube", image: "", site: "YouTube", seconds: 615, status: "obejrzane", addedAt: "2026-10-07T20:00:00.000Z", watchedAt: "2026-10-08T21:00:00.000Z", rating: 4, note: "Maksymalnie 4 słowa i jeden kolor akcentu.", tags: ["YouTube"] },
    ],
    "categories:wiedza": ["Automatyzacje", "Sklepy internetowe", "AI", "Marketing", "Pomysły"],
    "raporty:dni": [{ "id": "demo-r1", "date": "2026-09-24", "done": ["Scenariusz odcinka o panelu", "Poprawki w kalendarzu"], "note": "Dobry dzień, dużo skupienia." }, { "id": "demo-r2", "date": "2026-09-25", "done": ["Nagranie próbne", "Opis produktu dla klienta"] }, { "id": "demo-r3", "date": "2026-09-26", "done": ["Miniatura — dwie wersje", "Spotkanie o automatyzacji"], "note": "Wybrana wersja z mapą modułów." }, { "id": "demo-r4", "date": "2026-09-27", "done": ["Plan publikacji na październik"] }, { "id": "demo-r5", "date": "2026-09-28", "done": ["Karta odcinka uzupełniona", "Paczka dla montażu"] }, { "id": "demo-r6", "date": "2026-09-29", "done": ["Połączenie z kanałem", "Test widoku na telefonie"], "note": "Kanał połączony." }],
    "raporty:do-zrobienia": [{ "id": "demo-t1", "text": "Nagrać odcinek o panelu" }, { "id": "demo-t2", "text": "Wysłać nagranie do montażu" }, { "id": "demo-t3", "text": "Odpowiedzieć na komentarze" }, { "id": "demo-t4", "text": "Zaplanować kolejny temat" }],
    "budget:2026-09-import-2": [
        { id: "demo-b1", date: "2026-09-03", description: "Zakupy spożywcze", category: "Jedzenie", amount: 86.4, direction: "wydatek" },
        { id: "demo-b2", date: "2026-09-06", description: "Bilet miesięczny", category: "Transport", amount: 119, direction: "wydatek" },
        { id: "demo-b3", date: "2026-09-10", description: "Projekt demonstracyjny", category: "Praca", amount: 4200, direction: "przychód", pool: "wpływy" },
        { id: "demo-b4", date: "2026-09-14", description: "Materiały biurowe", category: "Biznes", amount: 148.5, direction: "wydatek" },
        { id: "demo-b5", date: "2026-09-21", description: "Subskrypcje", category: "Subskrypcje", amount: 79, direction: "wydatek" },
    ],
    "budget:goals": [
        { id: "demo-g1", name: "Poduszka finansowa", month: "2026-09", target: 5000, saved: 3200 },
        { id: "demo-g2", name: "Nowy sprzęt", month: "2026-10", target: 2800, saved: 950 },
        { id: "demo-g3", name: "Budżet szkoleniowy", month: "2026-11", target: 1500, saved: 600 },
    ],
    "team": [
        { id: "demo-t1", title: "Dopiąć scenariusz prezentacji", owner: "Dawid", status: "Do sprawdzenia", project: "DOS OS" },
        { id: "demo-t2", title: "Zmontować odcinek o panelu", owner: "Codex", status: "W toku", project: "dawidszolc.pl" },
        { id: "demo-t3", title: "Przygotować opis odcinka", owner: "Claude", status: "Do zrobienia", project: "dawidszolc.pl" },
        { id: "demo-t4", title: "Zweryfikować eksport kalendarza", owner: "Codex", status: "Gotowe", project: "DOS OS" },
        { id: "demo-t5", title: "Ułożyć plan publikacji", owner: "Dawid", status: "W toku", project: "dawidszolc.pl" },
    ],
    "kanban": [
        { id: "demo-k1", title: "Lista tematów na październik", project: "DS", status: "Pomysły" },
        { id: "demo-k2", title: "Scenariusz prezentacji panelu", project: "DS", status: "W realizacji" },
        { id: "demo-k3", title: "Test widoku mobilnego", project: "DOS OS", status: "Do sprawdzenia" },
        { id: "demo-k4", title: "Eksport wydarzeń .ics", project: "DOS OS", status: "Gotowe" },
        { id: "demo-k5", title: "Opis nowego filmu", project: "DS", status: "Pomysły" },
        { id: "demo-k6", title: "Kalendarz publikacji", project: "DS", status: "W realizacji" },
    ],
};
let csrfToken = "";
const saveQueues = new Map<string, Promise<unknown>>();
export function setCsrfToken(token: string): void { csrfToken = token; }
export const getCsrfToken = () => csrfToken;
export async function api<T>(action: string, method: "GET" | "POST" | "PUT" = "GET", body?: unknown, params?: Record<string, string>): Promise<T> {
    const query = new URLSearchParams({ action, ...(params ?? {}) });
    const response = await fetch(`/api/index.php?${query.toString()}`, {
        method, credentials: "same-origin",
        headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(method === "GET" ? {} : { "X-CSRF-Token": csrfToken }) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
        throw new Error(typeof data.error === "string" ? data.error : `Błąd serwera: ${response.status}`);
    return data as T;
}
export function useStoredState<T>(key: string, initial: T | (() => T), options: {
    scoped?: boolean;
} = {}): [
    T,
    (value: T | ((current: T) => T)) => void,
    boolean
] {
    const scope = useContext(DataScopeContext);
    const channel = useContext(ChannelContext);
    const base = channel && !key.startsWith("team:") && !/^(imports:)?(prywatne:|todo:)/.test(key) ? `${channel}:${key}` : key;
    const storageKey = options.scoped === false || scope === "live" ? base : `demo:${base}`;
    const isDev = import.meta.env.DEV;
    const hydrated = useRef(false);
    const dirty = useRef(false);
    const [hydrationVersion, setHydrationVersion] = useState(0);
    const localChange = useRef(false);
    const received = useRef<unknown>(undefined);
    const [value, setValue] = useState<T>(() => {
        const supplied = typeof initial === "function" ? (initial as () => T)() : initial;
        const fallback = (scope === "demo" && Object.prototype.hasOwnProperty.call(demoSeeds, key) ? demoSeeds[key] : supplied) as T;
        if (!isDev)
            return fallback;
        try {
            const saved = window.localStorage.getItem(`dos-os:${storageKey}`);
            return saved ? JSON.parse(saved) as T : fallback;
        }
        catch {
            return fallback;
        }
    });
    useEffect(() => {
        if (isDev) {
            hydrated.current = true;
            return;
        }
        let cancelled = false;
        api<{
            value: T | null;
        }>("data", "GET", undefined, { key: storageKey }).then((result) => {
            if (cancelled)
                return;
            if (result.value !== null && !dirty.current)
                setValue(result.value);
            hydrated.current = true;
            setHydrationVersion((current) => current + 1);
        }).catch(() => { if (!cancelled)
            window.dispatchEvent(new Event("dos-os:sync-error")); });
        return () => { cancelled = true; };
    }, [isDev, storageKey]);
    useEffect(() => {
        const listener = (event: Event) => {
            const detail = (event as CustomEvent<{
                key: string;
                value: T;
                source: object;
            }>).detail;
            if (detail.key !== storageKey || detail.source === localChange)
                return;
            received.current = detail.value;
            dirty.current = true;
            setValue(detail.value);
        };
        window.addEventListener("dos-os:stored", listener);
        return () => window.removeEventListener("dos-os:stored", listener);
    }, [storageKey]);
    useEffect(() => {
        if (received.current !== undefined) {
            if (received.current === value)
                received.current = undefined;
            return;
        }
        if (localChange.current) {
            localChange.current = false;
            window.dispatchEvent(new CustomEvent("dos-os:stored", { detail: { key: storageKey, value, source: localChange } }));
        }
        if (isDev) {
            try {
                window.localStorage.setItem(`dos-os:${storageKey}`, JSON.stringify(value));
            }
            catch { }
        }
        else if (hydrated.current && dirty.current) {
            const previous = saveQueues.get(storageKey) ?? Promise.resolve();
            const next = previous.catch(() => undefined).then(() => api("data", "PUT", { value }, { key: storageKey }));
            saveQueues.set(storageKey, next);
            next.catch(() => window.dispatchEvent(new Event("dos-os:sync-error")));
        }
    }, [hydrationVersion, isDev, storageKey, value]);
    return [value, (next) => { dirty.current = true; localChange.current = true; received.current = undefined; setValue(next); }, isDev || hydrationVersion > 0];
}
export function newId(): string {
    return window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
export function isoDate(date = new Date()): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export async function saveBlob(key: string, value: string | null): Promise<void> {
    if (import.meta.env.DEV) {
        if (value === null)
            window.localStorage.removeItem(`dos-os:${key}`);
        else
            window.localStorage.setItem(`dos-os:${key}`, JSON.stringify(value));
        return;
    }
    await api("data", "PUT", { value }, { key });
}
export async function loadBlob(key: string): Promise<string | null> {
    if (import.meta.env.DEV) {
        const saved = window.localStorage.getItem(`dos-os:${key}`);
        return saved ? JSON.parse(saved) as string : null;
    }
    return (await api<{
        value: string | null;
    }>("data", "GET", undefined, { key })).value;
}
