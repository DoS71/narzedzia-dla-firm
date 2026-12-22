-- Panel BOK — schemat bazy MySQL / MariaDB (Hostido).
-- Wykonuje go instalator. Każda instrukcja jest idempotentna (IF NOT EXISTS),
-- więc ponowne uruchomienie nie niszczy danych.
-- Czas zapisujemy w UTC jako DATETIME; panel przelicza na Europe/Warsaw.
-- Unikalność długich identyfikatorów (sprawa_id, msg_id) trzymamy na skrótach
-- SHA-256: indeks na VARCHAR(255) w utf8mb4 nie mieści się w starszych MariaDB.

CREATE TABLE IF NOT EXISTS uzytkownicy (
  id INT AUTO_INCREMENT PRIMARY KEY,
  login VARCHAR(64) NOT NULL,
  nazwa VARCHAR(120) NOT NULL,
  rola VARCHAR(16) NOT NULL DEFAULT 'bok',
  haslo_hash VARCHAR(255) NOT NULL,
  totp_sekret VARCHAR(64) NOT NULL,
  totp_potwierdzony TINYINT NOT NULL DEFAULT 0,
  aktywny TINYINT NOT NULL DEFAULT 1,
  utworzono DATETIME NOT NULL,
  ostatnie_logowanie DATETIME NULL,
  UNIQUE KEY uq_login (login)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rozmowy (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sprawa_klucz CHAR(64) NOT NULL,
  sprawa_id VARCHAR(500) NOT NULL,
  status VARCHAR(16) NOT NULL,
  kolejka VARCHAR(16) NOT NULL DEFAULT '',
  rodzaj VARCHAR(32) NOT NULL DEFAULT '',
  kanal VARCHAR(32) NOT NULL DEFAULT '',
  konto VARCHAR(190) NOT NULL DEFAULT '',
  konto_platformy VARCHAR(190) NOT NULL DEFAULT '',
  kanal_odpowiedzi VARCHAR(16) NOT NULL DEFAULT '',
  do_kogo VARCHAR(1000) NOT NULL DEFAULT '',
  link_panel VARCHAR(1000) NOT NULL DEFAULT '',
  klient VARCHAR(255) NOT NULL DEFAULT '',
  temat VARCHAR(500) NOT NULL DEFAULT '',
  temat_odpowiedzi VARCHAR(500) NOT NULL DEFAULT '',
  order_id VARCHAR(64) NOT NULL DEFAULT '',
  zamowienie MEDIUMTEXT NULL,
  szkic_ai MEDIUMTEXT NULL,
  szkic_operatora MEDIUMTEXT NULL,
  instrukcja TEXT NULL,
  powody TEXT NULL,
  meta MEDIUMTEXT NULL,
  przypisana_do INT NULL,
  ostatnia_od VARCHAR(16) NOT NULL DEFAULT 'klient',
  ostatnia_wiadomosc DATETIME NOT NULL,
  utworzono DATETIME NOT NULL,
  zmieniono DATETIME NOT NULL,
  zamknieta DATETIME NULL,
  UNIQUE KEY uq_sprawa (sprawa_klucz),
  KEY ix_status (status, ostatnia_wiadomosc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wiadomosci (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rozmowa_id INT NOT NULL,
  msg_klucz CHAR(64) NULL,
  msg_id VARCHAR(500) NULL,
  klucz VARCHAR(64) NULL,
  kierunek VARCHAR(4) NOT NULL,
  zrodlo VARCHAR(16) NOT NULL,
  temat VARCHAR(500) NOT NULL DEFAULT '',
  tresc MEDIUMTEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT '',
  blad TEXT NULL,
  autor_id INT NULL,
  zewn_id VARCHAR(500) NULL,
  utworzono DATETIME NOT NULL,
  UNIQUE KEY uq_msg (msg_klucz),
  UNIQUE KEY uq_klucz (klucz),
  KEY ix_rozmowa (rozmowa_id, utworzono)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zdarzenia (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rozmowa_id INT NULL,
  uzytkownik_id INT NULL,
  typ VARCHAR(32) NOT NULL,
  opis TEXT NULL,
  utworzono DATETIME NOT NULL,
  KEY ix_rozmowa (rozmowa_id, utworzono)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zaufane_urzadzenia (
  id INT AUTO_INCREMENT PRIMARY KEY,
  uzytkownik_id INT NOT NULL,
  skrot CHAR(64) NOT NULL,
  klucz CHAR(64) NOT NULL,
  wygasa INT NOT NULL,
  utworzono DATETIME NOT NULL,
  przegladarka VARCHAR(160) NOT NULL DEFAULT '',
  UNIQUE KEY uq_skrot (skrot)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proby_logowania (
  klucz CHAR(64) PRIMARY KEY,
  licznik INT NOT NULL DEFAULT 0,
  pierwsza INT NOT NULL DEFAULT 0,
  blokada_do INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ustawienia (
  klucz VARCHAR(64) PRIMARY KEY,
  wartosc TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
