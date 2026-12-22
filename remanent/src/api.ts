import type { Produkt, Status, StatusZamowienia } from "./types";

/** Zapytanie do backendu. Bez `body` → GET, z `body` → POST (z nagłówkiem chroniącym przed CSRF). */
export async function api<T>(action: string, body?: unknown, query = ""): Promise<T> {
  const response = await fetch(`/api/index.php?action=${action}${query}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    headers: body === undefined ? { accept: "application/json" } : { "content-type": "application/json", "X-Remanent": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Serwer nie odpowiedział poprawnie (HTTP ${response.status}).`);
  }
  if (!response.ok) throw new Error((data as { error?: string })?.error || `Błąd HTTP ${response.status}`);
  return data as T;
}

export const DOSTAWCY_KOLEJNOSC = ["Dostawca A", "Dostawca B", "Dostawca C"];
export function dostawcy(produkty: Produkt[]): string[] {
  const all = [...new Set(produkty.map((p) => p.dostawca))];
  return all.sort((a, b) => {
    const ia = DOSTAWCY_KOLEJNOSC.indexOf(a), ib = DOSTAWCY_KOLEJNOSC.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, "pl");
  });
}

export const STATUS: Record<Status, { nazwa: string; klasa: string }> = {
  zamowic: { nazwa: "Zamówić już", klasa: "s-red" },
  pomyslec: { nazwa: "Pomyśleć o zamówieniu", klasa: "s-orange" },
  dobrac: { nazwa: "Do dobrania", klasa: "s-blue" },
  dobrze: { nazwa: "Dobrze", klasa: "s-green" },
  brak: { nazwa: "Brak sprzedaży", klasa: "s-gray" },
  niepoliczone: { nazwa: "Nie policzone", klasa: "s-gray" },
  nie: { nazwa: "Nie liczę", klasa: "s-gray" },
};

export const STATUS_ZAMOWIENIA: Record<StatusZamowienia, string> = {
  w_trakcie: "W trakcie zamówienia",
  w_drodze: "Zamówione",
  czesciowo: "Przyszło częściowo",
  braki: "Przyszło mniej",
  przyjete: "Przyjęte",
  zamkniete: "Zamknięte",
};

const fmt = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });
export const n = (v: number) => fmt.format(v);
export const proc = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
export const dataKrotka = (t: string) => (t ? `${t.slice(8, 10)}.${t.slice(5, 7)} ${t.slice(11, 16)}` : "—");

/** Funkcje, które admin rozdaje w zakładce „Dostępy” (to samo co FUNKCJE w public/api/index.php). */
export const FUNKCJE: { id: string; nazwa: string; grupa: string; opis: string }[] = [
  { id: "zamow", nazwa: "Zamówienia", grupa: "Zakupy", opis: "tablica: zamówić już, w trakcie, pomyśleć, zamówione + mail do dostawcy" },
  { id: "droga", nazwa: "W drodze", grupa: "Zakupy", opis: "terminy dostaw, alerty „przyszło mniej” i decyzja co z resztą" },
  { id: "przyjete", nazwa: "Przyjęte przez magazyn", grupa: "Zakupy", opis: "co i ile przyjęła hala, z datą i osobą" },
  { id: "przyjecie", nazwa: "Przyjęcie dostaw", grupa: "Hala 1", opis: "wpisywanie, ile naprawdę przyszło" },
  { id: "stany", nazwa: "Stany", grupa: "Zakupy", opis: "podgląd stanów wszystkich produktów" },
  { id: "strata", nazwa: "Zgłaszanie strat", grupa: "Zakupy", opis: "przycisk „Strata” w zakładce Stany" },
  { id: "produkcja-plan", nazwa: "Plan produkcji", grupa: "Produkcja", opis: "w budowie — co zrobić, liczone automatycznie z braków" },
  { id: "produkcja-zrobione", nazwa: "Zrobione i w transporcie", grupa: "Produkcja", opis: "w budowie — oznaczanie zrobionego i wysłanego na Halę 2" },
  { id: "produkcja-tektura", nazwa: "Tektura", grupa: "Produkcja", opis: "w budowie — stany i zamawianie tektury" },
  { id: "hala2-przyjecie", nazwa: "Przyjęcie z produkcji", grupa: "Hala 2", opis: "w budowie — przyjęcie towaru z Produkcji" },
  { id: "hala2-palety", nazwa: "Kompletowanie palet", grupa: "Hala 2", opis: "w budowie — palety do skompletowania" },
  { id: "hala2-stany", nazwa: "Stany Hali 2", grupa: "Hala 2", opis: "w budowie — stany produktów Hali 2" },
  { id: "remanent", nazwa: "Remanent", grupa: "Admin", opis: "liczenie stanów — różnice idą jako korekta" },
  { id: "dziennik", nazwa: "Dziennik ruchów", grupa: "Admin", opis: "każdy ruch: kto, kiedy, ile" },
  { id: "produkty", nazwa: "Produkty", grupa: "Admin", opis: "lista produktów: dostawca, sztuk w paczce, 100% ręcznie" },
  { id: "powiazania", nazwa: "Powiązania Sellasist", grupa: "Admin", opis: "kontrola ofert z zamówień: brak powiązania, zła paczka, przypisania" },
];

/** Data dostawy do pokazania: „pt 21.11”. */
export const dzienTerminu = (t?: string) => {
  if (!t) return "";
  const d = new Date(`${t}T12:00:00`);
  return `${["nd", "pn", "wt", "śr", "cz", "pt", "sb"][d.getDay()]} ${t.slice(8, 10)}.${t.slice(5, 7)}`;
};
/** Ile dni do terminu (ujemne = po terminie). */
export const dniDo = (t: string) => Math.round((new Date(`${t}T12:00:00`).getTime() - new Date(new Date().toDateString()).getTime() - 12 * 3600_000) / 86_400_000);

/** Dostawcy, od których kupujemy (Ustawienia → Dostawcy) — tylko ich produkty są na tablicy zamówień. */
export const dostawcyZakupu = (d: { ustawienia: { dostawcy: { nazwa: string }[] } }) => d.ustawienia.dostawcy.map((x) => x.nazwa);

/** Grupa produktu do remanentu: z cennika, a gdy brak — kategoria produktu. */
export function grupaProduktu(p: { grupa?: string; kategoria: string }): string {
  return p.grupa || p.kategoria || "Inne";
}
/** Kolejność grup na liście remanentu — wpisz swoje grupy, reszta pójdzie na koniec alfabetycznie. */
export const GRUPY_KOLEJNOSC = ["Kartony", "Materiały", "Inne"];
