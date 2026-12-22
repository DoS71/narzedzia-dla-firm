export type Rola = "admin" | "zakupy" | "hala1" | "produkcja" | "hala2" | "pracownik";
export type Status = "zamowic" | "pomyslec" | "dobrac" | "dobrze" | "brak" | "niepoliczone" | "nie";

export interface Uzytkownik {
  id: string;
  login: string;
  imie: string;
  rola: Rola;
  dostepy: string[];
}

export interface Produkt {
  sku: string;
  dostawca: string;
  opis: string;
  kategoria: string;
  grupa?: string; // grupa do remanentu (z cennika), np. Torty, Pizza, Podkłady
  sklep?: string;
  paczka: number;
  stoReczne: number;
  liczyc: boolean;
  stan: number;
  wDrodze: number;
  tydz: number;
  sto: number;
  procent: number | null;
  status: Status;
  doStu: number;
}

export interface PozycjaZamowienia {
  sku: string;
  zamowiono: number;
  przyjeto: number;
}

export type StatusZamowienia = "w_trakcie" | "w_drodze" | "czesciowo" | "braki" | "przyjete" | "zamkniete";

export interface Zamowienie {
  id: string;
  dostawca: string;
  utworzono: string;
  zmieniono: string;
  kto: string;
  status: StatusZamowienia;
  termin?: string; // planowana data dostawy RRRR-MM-DD
  wyslano?: string;
  uwagi: string;
  alert: boolean;
  pozycje: PozycjaZamowienia[];
  przyjecia: { kiedy: string; kto: string; pozycje: { sku: string; ilosc: number }[] }[];
}

export interface Ustawienia {
  progCzerwony: number;
  progPomaranczowy: number;
  progNiebieski: number;
  tygodnie: number;
  dniDostawy: number;
  dataStartu: string;
  ostatniSync: string;
  syncOpis: string;
  tokenUstawiony: boolean;
  dostawcy: Dostawca[];
  statusyPomijane: string;
  statusyWyslane: string;
  statusyZwrot: string;
  saStatusy: { nazwa: string; ile: number; typ: "wyslane" | "zwrot" | "czeka" | "pomijane" }[];
  saPobranoDo: string;
  saSync: string;
  saOpis: string;
}

export interface Dostawca {
  nazwa: string;
  email: string;
  dni: number;
}

export interface Nieprzypisany {
  klucz?: string; // kod (małe litery) albo „nazwa:…” — tym przypisujemy
  kod: string;
  nazwa: string;
  ilosc: number;
  zamowien: number;
  ostatnie: string;
}

export interface Dane {
  user: Uzytkownik;
  produkty: Produkt[];
  zamowienia: Zamowienie[];
  ustawienia: Ustawienia;
  uzytkownicy?: Uzytkownik[];
  nieprzypisane?: Nieprzypisany[];
}

export interface Ruch {
  k: string;
  t: string;
  typ: "sprzedaz" | "zwrot" | "dostawa" | "strata" | "korekta" | "start";
  sku: string;
  il: number;
  op: string;
  kto: string;
}
