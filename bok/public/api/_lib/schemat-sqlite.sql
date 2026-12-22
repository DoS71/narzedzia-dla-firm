-- Panel BOK — ten sam schemat dla SQLite. Używany WYŁĄCZNIE lokalnie
-- (testy, podgląd w `npm run dev`). Produkcja na Hostido stoi na MySQL —
-- zmiana w jednym pliku wymaga tej samej zmiany w schemat-mysql.sql.

CREATE TABLE IF NOT EXISTS uzytkownicy (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  login TEXT NOT NULL UNIQUE,
  nazwa TEXT NOT NULL,
  rola TEXT NOT NULL DEFAULT 'bok',
  haslo_hash TEXT NOT NULL,
  totp_sekret TEXT NOT NULL,
  totp_potwierdzony INTEGER NOT NULL DEFAULT 0,
  aktywny INTEGER NOT NULL DEFAULT 1,
  utworzono TEXT NOT NULL,
  ostatnie_logowanie TEXT NULL
);

CREATE TABLE IF NOT EXISTS rozmowy (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sprawa_klucz TEXT NOT NULL UNIQUE,
  sprawa_id TEXT NOT NULL,
  status TEXT NOT NULL,
  kolejka TEXT NOT NULL DEFAULT '',
  rodzaj TEXT NOT NULL DEFAULT '',
  kanal TEXT NOT NULL DEFAULT '',
  konto TEXT NOT NULL DEFAULT '',
  konto_platformy TEXT NOT NULL DEFAULT '',
  kanal_odpowiedzi TEXT NOT NULL DEFAULT '',
  do_kogo TEXT NOT NULL DEFAULT '',
  link_panel TEXT NOT NULL DEFAULT '',
  klient TEXT NOT NULL DEFAULT '',
  temat TEXT NOT NULL DEFAULT '',
  temat_odpowiedzi TEXT NOT NULL DEFAULT '',
  order_id TEXT NOT NULL DEFAULT '',
  zamowienie TEXT NULL,
  szkic_ai TEXT NULL,
  szkic_operatora TEXT NULL,
  instrukcja TEXT NULL,
  powody TEXT NULL,
  meta TEXT NULL,
  przypisana_do INTEGER NULL,
  ostatnia_od TEXT NOT NULL DEFAULT 'klient',
  ostatnia_wiadomosc TEXT NOT NULL,
  utworzono TEXT NOT NULL,
  zmieniono TEXT NOT NULL,
  zamknieta TEXT NULL
);
CREATE INDEX IF NOT EXISTS ix_rozmowy_status ON rozmowy (status, ostatnia_wiadomosc);

CREATE TABLE IF NOT EXISTS wiadomosci (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rozmowa_id INTEGER NOT NULL,
  msg_klucz TEXT NULL UNIQUE,
  msg_id TEXT NULL,
  klucz TEXT NULL UNIQUE,
  kierunek TEXT NOT NULL,
  zrodlo TEXT NOT NULL,
  temat TEXT NOT NULL DEFAULT '',
  tresc TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT '',
  blad TEXT NULL,
  autor_id INTEGER NULL,
  zewn_id TEXT NULL,
  utworzono TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_wiadomosci_rozmowa ON wiadomosci (rozmowa_id, utworzono);

CREATE TABLE IF NOT EXISTS zdarzenia (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rozmowa_id INTEGER NULL,
  uzytkownik_id INTEGER NULL,
  typ TEXT NOT NULL,
  opis TEXT NULL,
  utworzono TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_zdarzenia_rozmowa ON zdarzenia (rozmowa_id, utworzono);

CREATE TABLE IF NOT EXISTS zaufane_urzadzenia (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uzytkownik_id INTEGER NOT NULL,
  skrot TEXT NOT NULL UNIQUE,
  klucz TEXT NOT NULL,
  wygasa INTEGER NOT NULL,
  utworzono TEXT NOT NULL,
  przegladarka TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS proby_logowania (
  klucz TEXT PRIMARY KEY,
  licznik INTEGER NOT NULL DEFAULT 0,
  pierwsza INTEGER NOT NULL DEFAULT 0,
  blokada_do INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ustawienia (
  klucz TEXT PRIMARY KEY,
  wartosc TEXT NULL
);
