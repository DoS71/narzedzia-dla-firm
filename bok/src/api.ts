// Klient API panelu. Każde żądanie zmieniające dane niesie token CSRF z sesji.

export type Status = "do_odpisania" | "w_trakcie" | "zamknieta";
export type Widok = Status | "moje" | "amazon_reklamacje";

export type Uzytkownik = { id: number; login: string; nazwa: string; rola: "admin" | "bok" };

export type RozmowaSkrot = {
  id: number;
  sprawa_id: string;
  status: Status;
  kolejka: string;
  rodzaj: string;
  kanal: string;
  konto: string;
  konto_platformy: string;
  kanal_odpowiedzi: "mail" | "panel" | "";
  do_kogo: string;
  link_panel: string;
  klient: string;
  temat: string;
  order_id: string;
  przypisana_do: number | null;
  ostatnia_od: "klient" | "my";
  ostatnia_wiadomosc: string;
  utworzono: string;
  zamknieta: string | null;
  ma_szkic: boolean;
  test?: boolean;
  podglad?: string;
  liczba_wiadomosci?: number;
};

export type Zamowienie = {
  id?: string;
  data?: string;
  status_zamowienia?: string | null;
  konto?: string | null;
  spor?: boolean;
  numer_przesylki?: string | null;
  przewoznik?: string | null;
  link_sledzenia?: string | null;
  status_przesylki?: string | null;
  punkt_odbioru?: string | null;
  faktura_numer?: string | null;
  liczba_paczek?: number | null;
  oplacone?: boolean | null;
  pobranie?: boolean | null;
  pozycje?: string[];
};

export type Rozmowa = RozmowaSkrot & {
  temat_odpowiedzi: string;
  szkic_ai: string;
  szkic_operatora: string | null;
  instrukcja: string;
  powody: string;
  zamowienie: Zamowienie | null;
  meta: Record<string, unknown>;
};

export type Wiadomosc = {
  id: number;
  kierunek: "in" | "out";
  zrodlo: "klient" | "panel" | "reczna" | "historia" | string;
  temat: string;
  tresc: string;
  status: "" | "wysylanie" | "wyslane" | "blad" | "nieznany" | "reczna";
  blad: string | null;
  autor: string | null;
  utworzono: string;
};

export type Zdarzenie = { id: number; typ: string; opis: string; kto: string | null; utworzono: string };

export type Szczegoly = {
  rozmowa: Rozmowa;
  wiadomosci: Wiadomosc[];
  zdarzenia: Zdarzenie[];
  uzytkownicy: { id: number; nazwa: string }[];
};

export type Liczniki = Record<Widok, number>;

export type Lista = {
  rozmowy: RozmowaSkrot[];
  jest_wiecej: boolean;
  liczniki: Liczniki;
  kanaly: string[];
  ostatni_ingest: string | null;
};

export class BladApi extends Error {
  constructor(public code: number, message: string, public dane: Record<string, unknown> = {}) {
    super(message);
  }
}

let csrf = "";
export const ustawCsrf = (token?: string) => { if (token) csrf = token; };

export async function api<T = Record<string, unknown>>(action: string, opts: { body?: unknown; query?: Record<string, string | number | undefined> } = {}): Promise<T> {
  const params = new URLSearchParams({ action });
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== "") params.set(k, String(v));
  const post = opts.body !== undefined;
  let res: Response;
  try {
    res = await fetch(`/api/?${params}`, {
      method: post ? "POST" : "GET",
      credentials: "same-origin",
      headers: post ? { "Content-Type": "application/json", "X-CSRF-Token": csrf } : {},
      body: post ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new BladApi(0, "Brak połączenia z serwerem. Sprawdź internet i spróbuj jeszcze raz.");
  }
  const data = await res.json().catch(() => ({}));
  if (data && typeof data.csrf === "string") ustawCsrf(data.csrf);
  if (!res.ok) throw new BladApi(res.status, data?.error || `Błąd serwera (${res.status}).`, data);
  return data as T;
}

// Klucz wysyłki: jeden na kliknięcie „Wyślij". randomUUID bywa niedostępne poza HTTPS.
export const nowyKlucz = (): string => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b: number) => b.toString(16).padStart(2, "0")).join("");
};

// ── formatowanie ───────────────────────────────────────────────────────
const strefa = "Europe/Warsaw";
export const dataCzas = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pl-PL", { timeZone: strefa, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

export function ileTemu(iso: string | null, teraz = Date.now()): string {
  if (!iso) return "—";
  const min = Math.max(0, Math.round((teraz - new Date(iso).getTime()) / 60000));
  if (min < 1) return "przed chwilą";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h`;
  return `${Math.floor(h / 24)} dni`;
}
export const godzinOd = (iso: string | null, teraz = Date.now()) => (iso ? (teraz - new Date(iso).getTime()) / 3600000 : 0);

export const NAZWY_KANALOW: Record<string, string> = {
  allegro: "Allegro", amazon: "Amazon", ebay: "eBay", erli: "Erli", emag: "eMAG", kaufland: "Kaufland",
  empik: "Empik", temu: "Temu", sklep: "Sklep", nierozpoznany: "Inne", nieznany: "Inne",
};
export const nazwaKanalu = (k: string) => NAZWY_KANALOW[k] ?? (k ? k[0].toUpperCase() + k.slice(1) : "Inne");

// Drugi bezpiecznik po serwerze: href tylko dla https://.
export const bezpiecznyLink = (u?: string | null) => (u && /^https:\/\/[^\s<>"]+$/i.test(u) ? u : "");

export const NAZWY_STATUSOW: Record<Status, string> = { do_odpisania: "Do odpisania", w_trakcie: "W trakcie", zamknieta: "Zamknięta" };
export const NAZWY_KOLEJEK: Record<string, string> = { wysylka: "Szkic gotowy", sprawdzenie: "Do sprawdzenia", zwroty: "Zwrot / reklamacja", zamkniete: "Podziękowanie" };
