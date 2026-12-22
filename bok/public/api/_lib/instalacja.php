<?php
declare(strict_types=1);

// Jednorazowa instalacja przez przeglądarkę — Hostido nie zawsze daje SSH.
//
// Kto wejdzie na świeżo wgrany panel, widzi formularz. Żeby obcy nie
// zainstalował panelu za nas, instalator pokazuje kod i wymaga pliku
// `.bok-private/instalacja.txt` z tym kodem. Plik da się założyć tylko
// z dostępem do serwera (Menedżer plików w DirectAdmin albo FTP).
// Po instalacji plik jest usuwany, a instalator odmawia dalszej pracy,
// bo istnieje config.php.

function przygotujKatalog(): ?string {
    $dir = getenv('BOK_PRIVATE_DIR') ?: sciezkaDomyslnegoKatalogu();
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) return null;
    if (is_link($dir)) return null;
    $htaccess = $dir . '/.htaccess';
    if (!is_file($htaccess)) {
        @file_put_contents($htaccess, "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
    }
    if (!is_file($dir . '/probe.txt')) @file_put_contents($dir . '/probe.txt', "Jeśli widzisz ten tekst w przeglądarce, katalog NIE jest chroniony. Nie instaluj panelu.\n");
    return is_writable($dir) ? (realpath($dir) ?: $dir) : null;
}

function obsluzInstalacje(string $action, string $method): never {
    if ($action === 'status' && $method === 'GET') {
        respond(['configured' => false, 'stage' => 'install', 'csrf' => $_SESSION['csrf']]);
    }
    if ($action === 'instalacja_stan' && $method === 'GET') {
        $dir = przygotujKatalog();
        $_SESSION['kod_instalacji'] ??= 'BOK-' . strtoupper(bin2hex(random_bytes(6)));
        $plik = $dir ? trim((string)@file_get_contents($dir . '/instalacja.txt')) : '';
        respond([
            'katalog_ok' => (bool)$dir,
            'kod' => $_SESSION['kod_instalacji'],
            'plik_ok' => $plik !== '' && hash_equals($_SESSION['kod_instalacji'], $plik),
            'php' => PHP_VERSION,
            'php_ok' => version_compare(PHP_VERSION, '8.1.0', '>='),
            'pdo_mysql' => extension_loaded('pdo_mysql'),
            'curl' => function_exists('curl_init'),
            'mbstring' => function_exists('mb_substr'),
            'https' => bezpiecznePolaczenie(),
        ]);
    }
    if ($action === 'instaluj' && $method === 'POST') {
        sprawdzCsrf();
        $dir = przygotujKatalog();
        if (!$dir) fail(503, 'Nie można przygotować katalogu .bok-private.');
        if (is_file($dir . '/config.php')) fail(409, 'Panel jest już zainstalowany.');
        $kod = (string)($_SESSION['kod_instalacji'] ?? '');
        $plik = trim((string)@file_get_contents($dir . '/instalacja.txt'));
        if ($kod === '' || $plik === '' || !hash_equals($kod, $plik)) fail(403, 'Brak pliku .bok-private/instalacja.txt z kodem z ekranu.');
        $b = body();
        $host = tekst($b['db_host'] ?? 'localhost', 190) ?: 'localhost';
        $nazwaBazy = tekst($b['db_name'] ?? '', 190);
        $userBazy = tekst($b['db_user'] ?? '', 190);
        if ($nazwaBazy === '' || $userBazy === '') fail(400, 'Podaj nazwę bazy i użytkownika bazy.');
        $webhook = tekst($b['n8n_webhook_url'] ?? '', 500);
        if ($webhook !== '' && !preg_match('#^https://[^\s/]+/#', $webhook)) fail(400, 'Adres webhooka n8n musi zaczynać się od https://');
        $konta = [];
        foreach ([['admin', 'admin'], ['bok', 'bok']] as [$prefix, $rola]) {
            $login = strtolower(tekst($b[$prefix . '_login'] ?? '', 64));
            if ($login === '' && $prefix === 'bok') continue;
            if (!preg_match('/^[a-z0-9._-]{3,64}$/', $login)) fail(400, 'Login: 3–64 znaki, małe litery, cyfry, kropka, myślnik.');
            $haslo = (string)($b[$prefix . '_haslo'] ?? '');
            if (mb_strlen($haslo) < 8) fail(400, 'Hasło musi mieć co najmniej 8 znaków (' . $login . ').');
            $konta[] = ['login' => $login, 'nazwa' => tekst($b[$prefix . '_nazwa'] ?? '', 120) ?: $login, 'rola' => $rola, 'haslo' => $haslo];
        }
        if (count($konta) === 2 && $konta[0]['login'] === $konta[1]['login']) fail(400, 'Dwa konta nie mogą mieć tego samego loginu.');

        $db = ['dsn' => 'mysql:host=' . $host . ';dbname=' . $nazwaBazy . ';charset=utf8mb4', 'user' => $userBazy, 'pass' => (string)($b['db_pass'] ?? '')];
        try {
            $pdo = polacz($db);
            utworzSchemat($pdo);
        } catch (Throwable $e) {
            fail(400, 'Nie udało się połączyć z bazą albo założyć tabel: ' . mb_substr($e->getMessage(), 0, 300));
        }
        $tokenN8n = bin2hex(random_bytes(24));
        $sekretWebhooka = bin2hex(random_bytes(24));
        $config = [
            'db' => $db,
            'n8n_token_hash' => skrot($tokenN8n),
            'n8n_webhook_url' => $webhook,
            'n8n_webhook_secret' => $sekretWebhooka,
            'konta_nadawcze' => KONTA_NADAWCZE,
            'wymagaj_https' => true,
            'utworzono' => gmdate('c'),
        ];
        baza($config);
        foreach ($konta as $k) {
            if (jeden('SELECT id FROM uzytkownicy WHERE login = ?', [$k['login']])) continue;
            q('INSERT INTO uzytkownicy (login, nazwa, rola, haslo_hash, totp_sekret, totp_potwierdzony, aktywny, utworzono) VALUES (?, ?, ?, ?, ?, 0, 1, ?)',
                [$k['login'], $k['nazwa'], $k['rola'], password_hash($k['haslo'], PASSWORD_DEFAULT), nowySekretTotp(), teraz()]);
        }
        if (!jeden("SELECT id FROM uzytkownicy WHERE rola = 'admin' AND aktywny = 1")) fail(400, 'W bazie nie ma konta administratora.');
        zapiszKonfig($dir, $config);
        @unlink($dir . '/instalacja.txt');
        unset($_SESSION['kod_instalacji']);
        zdarzenie(null, null, 'instalacja', 'Panel zainstalowany.');
        respond([
            'ok' => true,
            'n8n_token' => $tokenN8n,
            'n8n_webhook_secret' => $sekretWebhooka,
            'adres_ingest' => adresPanelu() . '/api/?action=n8n_ingest',
        ]);
    }
    fail(503, 'Panel nie został jeszcze zainstalowany.');
}
