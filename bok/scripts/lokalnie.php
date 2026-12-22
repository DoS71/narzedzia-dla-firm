<?php
declare(strict_types=1);

// Lokalny panel BOK na SQLite — do `npm run dev`, testów i zrzutów ekranu.
// NIE do produkcji: stałe hasła, stały klucz TOTP, HTTPS wyłączony.
//
//   php scripts/lokalnie.php <katalog> [--demo] [--webhook=http://127.0.0.1:8788/]
//
// Konta: dawid / lokalne-haslo-1 (admin, Authenticator podłączony, klucz niżej)
//        bok / lokalne-haslo-2 (bok, Authenticator do podłączenia)
// Dane pokazowe są zmyślone — żadnych prawdziwych klientów.

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$dir = $argv[1] ?? '';
if ($dir === '') { fwrite(STDERR, "Użycie: php scripts/lokalnie.php <katalog> [--demo] [--webhook=URL]\n"); exit(1); }
$demo = in_array('--demo', $argv, true);
$webhook = '';
$timeout = null;
foreach ($argv as $arg) {
    if (str_starts_with($arg, '--webhook=')) $webhook = substr($arg, 10);
    if (str_starts_with($arg, '--timeout=')) $timeout = (int)substr($arg, 10);
}

require __DIR__ . '/../public/api/_lib/pomoc.php';
require __DIR__ . '/../public/api/_lib/logowanie.php';
require __DIR__ . '/../public/api/_lib/n8n.php';

const TOTP_DAWID = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const TOKEN_N8N = 'lokalny-token-n8n-0123456789abcdef';

if (!is_dir($dir) && !mkdir($dir, 0700, true)) { fwrite(STDERR, "Nie można utworzyć katalogu.\n"); exit(1); }
$dir = realpath($dir);
@unlink($dir . '/bok.sqlite');
// BOK_TEST_DSN (np. mysql:host=127.0.0.1;dbname=boktest;charset=utf8mb4) — ten sam
// zestaw na MySQL/MariaDB, czyli na silniku z Hostido. Tabele są czyszczone.
$dsn = getenv('BOK_TEST_DSN') ?: '';
$db = $dsn !== '' ? ['dsn' => $dsn, 'user' => getenv('BOK_TEST_DBUSER') ?: '', 'pass' => getenv('BOK_TEST_DBPASS') ?: '']
    : ['dsn' => 'sqlite:' . $dir . '/bok.sqlite'];
$config = [
    'db' => $db,
    'n8n_token_hash' => skrot(TOKEN_N8N),
    'n8n_webhook_url' => $webhook,
    'n8n_webhook_secret' => $webhook ? 'lokalny-sekret-webhooka' : '',
    'konta_nadawcze' => KONTA_NADAWCZE,
    'wymagaj_https' => false,
    'utworzono' => gmdate('c'),
];
if ($timeout) $config['n8n_timeout'] = $timeout;
file_put_contents($dir . '/.htaccess', "Require all denied\n");
zapiszKonfig($dir, $config);
$pdo = baza($config);
if ($dsn !== '') foreach (['uzytkownicy', 'rozmowy', 'wiadomosci', 'zdarzenia', 'zaufane_urzadzenia', 'proby_logowania', 'ustawienia'] as $t) $pdo->exec("DROP TABLE IF EXISTS $t");
utworzSchemat($pdo);
q('INSERT INTO uzytkownicy (login, nazwa, rola, haslo_hash, totp_sekret, totp_potwierdzony, aktywny, utworzono) VALUES (?, ?, ?, ?, ?, 1, 1, ?)',
    ['dawid', 'Dawid', 'admin', password_hash('lokalne-haslo-1', PASSWORD_DEFAULT), TOTP_DAWID, teraz()]);
q('INSERT INTO uzytkownicy (login, nazwa, rola, haslo_hash, totp_sekret, totp_potwierdzony, aktywny, utworzono) VALUES (?, ?, ?, ?, ?, 0, 1, ?)',
    ['bok', 'Obsługa klienta', 'bok', password_hash('lokalne-haslo-2', PASSWORD_DEFAULT), nowySekretTotp(), teraz()]);

if ($demo) {
    $godz = fn(float $h) => gmdate('c', (int)(time() - $h * 3600));
    $zam = fn(string $id, string $status, string $nr = '') => ['id' => $id, 'data' => gmdate('Y-m-d H:i:s', time() - 3 * 86400), 'status_zamowienia' => $status,
        'konto' => 'sklep_pokazowy', 'numer_przesylki' => $nr ?: null, 'przewoznik' => $nr ? 'InPost Paczkomat' : null,
        'link_sledzenia' => $nr ? 'https://inpost.pl/sledzenie-przesylek?number=' . $nr : null, 'status_przesylki' => $nr ? 'W drodze' : null,
        'faktura_numer' => null, 'liczba_paczek' => 1, 'oplacone' => true, 'pozycje' => ['10 × Karton na tort 26x26x25 cm', '1 × Taśma pakowa']];
    $wiadomosci = [
        ['sprawa_id' => 'allegro|thread|demo-1', 'msg_id' => 'demo-1a', 'kolejka' => 'wysylka', 'kanal' => 'allegro', 'konto' => 'allegro@twojafirma.pl',
            'kanal_odpowiedzi' => 'mail', 'do_kogo' => 'kupujacy-demo-1@example.com', 'klient' => 'allegro:kupujacy_demo_1', 'temat' => 'Pytanie o termin wysyłki',
            'tresc' => "Dzień dobry,\nkiedy wyślecie moje zamówienie? Potrzebuję kartonów na sobotę.\nPozdrawiam", 'otrzymano' => $godz(26),
            'sugestia_ai' => "Dzień dobry,\n\ndziękujemy za wiadomość. Zamówienie jest już spakowane i wyjdzie do Pana dzisiaj — numer przesyłki prześlemy w osobnej wiadomości.\n\nPozdrawiamy\nZespół Twojej Firmy",
            'instrukcja' => 'Sprawdź szkic AI. Możesz go poprawić, a następnie kliknąć Wyślij.', 'powody' => '—', 'order_id' => '90001', 'zamowienie' => $zam('90001', 'Do spakowania'),
            'ai_intencja' => 'status_wysylki', 'ai_pewnosc' => 0.86],
        ['sprawa_id' => 'allegro|thread|demo-2', 'msg_id' => 'demo-2a', 'kolejka' => 'zwroty', 'rodzaj' => 'reklamacja', 'kanal' => 'allegro', 'konto' => 'sklep@twojafirma.pl',
            'kanal_odpowiedzi' => 'panel', 'do_kogo' => 'https://allegro.pl/moje-allegro/sprzedaz/dyskusje/demo-2', 'link_panel' => 'https://allegro.pl/moje-allegro/sprzedaz/dyskusje/demo-2',
            'klient' => 'allegro:kupujacy_demo_2', 'temat' => 'Dyskusja: uszkodzone kartony', 'tresc' => 'Trzy kartony przyszły zgniecione, w załączniku zdjęcia. Proszę o wymianę.',
            'otrzymano' => $godz(5), 'sugestia_ai' => "Dzień dobry,\n\nbardzo przepraszamy za uszkodzenie. Wyślemy brakujące kartony ponownie — proszę o potwierdzenie adresu dostawy.\n\nPozdrawiamy\nZespół Twojej Firmy",
            'instrukcja' => 'Otwórz sprawę z linku, przeczytaj pełną historię, popraw szkic AI i odpowiedz w panelu. Potem zapisz odpowiedź tutaj.', 'powody' => 'reklamacja — decyzja człowieka; załączniki',
            'order_id' => '90002', 'zamowienie' => $zam('90002', 'Wysłane', 'DEMO000222'), 'ma_zalaczniki' => true, 'ai_intencja' => 'reklamacja', 'ai_pewnosc' => 0.71],
        ['sprawa_id' => 'kaufland|ticket|demo-3', 'msg_id' => 'demo-3a', 'kolejka' => 'sprawdzenie', 'kanal' => 'kaufland', 'konto' => 'amazon@twojafirma.pl',
            'kanal_odpowiedzi' => 'mail', 'do_kogo' => 'ticket-demo-3@example.com', 'klient' => 'kaufland:demo-3', 'temat' => 'Ticket-Ref: 21-DEMO3 Rechnung',
            'tresc' => 'Guten Tag, bitte senden Sie mir die Rechnung für meine Bestellung. Danke!', 'otrzymano' => $godz(2),
            'sugestia_ai' => "Guten Tag,\n\nvielen Dank für Ihre Nachricht. Die Rechnung senden wir Ihnen am nächsten Werktag.\n\nMit freundlichen Grüßen\nIhr Team",
            'instrukcja' => 'Sprawdź wiadomość, historię i dane zamówienia. Uzupełnij odpowiedź albo zamknij bez wysyłki.', 'powody' => 'faktura — brak numeru w SellAsist',
            'order_id' => '', 'ai_intencja' => 'faktura', 'ai_pewnosc' => 0.64],
        ['sprawa_id' => 'erli|rozmowa|demo-4', 'msg_id' => 'demo-4a', 'kolejka' => 'wysylka', 'kanal' => 'erli', 'konto' => 'biuro@twojafirma.pl',
            'kanal_odpowiedzi' => 'mail', 'do_kogo' => 'klient-demo-4@example.com', 'klient' => 'erli:demo-4', 'temat' => 'Faktura VAT',
            'tresc' => 'Czy mogę prosić o fakturę na firmę?', 'otrzymano' => $godz(50), 'sugestia_ai' => 'Dzień dobry, fakturę wysłaliśmy mailem.', 'instrukcja' => 'Sprawdź szkic AI.', 'powody' => '—'],
    ];
    foreach ($wiadomosci as $w) przyjmijWiadomosc($w);
    // Jedna rozmowa po naszej odpowiedzi (w trakcie) i jedna zamknięta.
    $r = jeden("SELECT id FROM rozmowy WHERE sprawa_id = 'erli|rozmowa|demo-4'");
    q('INSERT INTO wiadomosci (rozmowa_id, klucz, kierunek, zrodlo, temat, tresc, status, autor_id, utworzono) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$r['id'], 'demo-klucz-0000000004', 'out', 'panel', 'Re: Faktura VAT', "Dzień dobry,\n\nfakturę wyślemy dziś na adres z zamówienia.\n\nPozdrawiamy\nZespół Twojej Firmy", 'wyslane', 2, gmdate('Y-m-d H:i:s', time() - 40 * 3600)]);
    q("UPDATE rozmowy SET status = 'w_trakcie', ostatnia_od = 'my', ostatnia_wiadomosc = ? WHERE id = ?", [gmdate('Y-m-d H:i:s', time() - 40 * 3600), $r['id']]);
    przyjmijWiadomosc(['sprawa_id' => 'allegro|thread|demo-5', 'msg_id' => 'demo-5a', 'kolejka' => 'zamkniete', 'kanal' => 'allegro', 'konto' => 'sklep@twojafirma.pl',
        'kanal_odpowiedzi' => 'mail', 'do_kogo' => 'kupujacy-demo-5@example.com', 'klient' => 'allegro:kupujacy_demo_5', 'temat' => 'Dziękuję', 'tresc' => 'Wszystko doszło, dziękuję!', 'otrzymano' => $godz(70)]);
    ustaw('ostatni_ingest', gmdate('Y-m-d H:i:s', time() - 12 * 60));
}

echo "Gotowe: $dir\n";
echo "Konto admin: dawid / lokalne-haslo-1, klucz TOTP " . TOTP_DAWID . "\n";
echo "Konto bok:   bok / lokalne-haslo-2 (Authenticator do podłączenia)\n";
echo "Token n8n:   " . TOKEN_N8N . "\n";
echo "Serwer API:  BOK_PRIVATE_DIR=$dir php -S 127.0.0.1:8787 -t public\n";
