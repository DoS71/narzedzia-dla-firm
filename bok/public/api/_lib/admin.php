<?php
declare(strict_types=1);

// Ustawienia: konta osób, własne hasło, połączenie z n8n. Konta i n8n — tylko admin.

function uzytkownikDoListy(array $u): array {
    return publicznyUzytkownik($u) + [
        'aktywny' => (int)$u['aktywny'] === 1,
        'authenticator' => (int)$u['totp_potwierdzony'] === 1,
        'ostatnie_logowanie' => iso($u['ostatnie_logowanie']),
    ];
}
function listaUzytkownikow(): never {
    respond(['uzytkownicy' => array_map('uzytkownikDoListy', wszystkie('SELECT * FROM uzytkownicy ORDER BY rola, nazwa'))]);
}
function walidujHaslo(string $haslo): void {
    if (mb_strlen($haslo) < 8) fail(400, 'Hasło musi mieć co najmniej 8 znaków.');
}

function obsluzAdmin(string $action, string $method, array $user, array $config, string $dir): void {
    $uid = (int)$user['id'];
    if ($action === 'moje_haslo' && $method === 'POST') {
        $b = body();
        if (!password_verify((string)($b['stare'] ?? ''), (string)$user['haslo_hash'])) fail(400, 'Obecne hasło się nie zgadza.');
        walidujHaslo((string)($b['nowe'] ?? ''));
        q('UPDATE uzytkownicy SET haslo_hash = ? WHERE id = ?', [password_hash((string)$b['nowe'], PASSWORD_DEFAULT), $uid]);
        q('DELETE FROM zaufane_urzadzenia WHERE uzytkownik_id = ?', [$uid]);
        zdarzenie(null, $uid, 'konto', 'Zmiana własnego hasła.');
        respond(['ok' => true]);
    }
    if (!in_array($action, ['uzytkownicy', 'uzytkownik_zapisz', 'uzytkownik_reset_2fa', 'polaczenia', 'n8n_test', 'n8n_ustaw', 'n8n_nowy_token', 'import_testowy', 'import_usun', 'import_stan'], true)) return;
    wymagajAdmina();

    if ($action === 'uzytkownicy' && $method === 'GET') listaUzytkownikow();
    if ($action === 'import_stan' && $method === 'GET') respond(['rozmowy' => liczbaImportu()]);
    if ($action === 'polaczenia' && $method === 'GET') {
        respond([
            'n8n_webhook_url' => (string)($config['n8n_webhook_url'] ?? ''),
            'n8n_webhook_sekret' => !empty($config['n8n_webhook_secret']),
            'n8n_token' => !empty($config['n8n_token_hash']),
            'ostatni_ingest' => iso(ustawienie('ostatni_ingest')),
            'ostatni_test' => ustawienie('ostatni_test'),
            'adres_ingest' => adresPanelu() . '/api/?action=n8n_ingest',
            'konta_nadawcze' => kontaNadawcze($config),
            'baza' => sterownik(baza()),
        ]);
    }
    if ($method !== 'POST') fail(405, 'Niedozwolona metoda.');
    $b = body();

    if ($action === 'uzytkownik_zapisz') {
        $id = (int)($b['id'] ?? 0);
        $nazwa = tekst($b['nazwa'] ?? '', 120);
        $rola = in_array($b['rola'] ?? '', ['admin', 'bok'], true) ? (string)$b['rola'] : 'bok';
        $haslo = (string)($b['haslo'] ?? '');
        if ($nazwa === '') fail(400, 'Podaj imię.');
        if ($id) {
            $cel = jeden('SELECT * FROM uzytkownicy WHERE id = ?', [$id]);
            if (!$cel) fail(404, 'Nie ma takiego konta.');
            $aktywny = array_key_exists('aktywny', $b) ? (!empty($b['aktywny']) ? 1 : 0) : (int)$cel['aktywny'];
            if ($id === $uid && ($aktywny === 0 || $rola !== 'admin')) fail(400, 'Nie możesz odebrać sobie uprawnień ani wyłączyć własnego konta.');
            q('UPDATE uzytkownicy SET nazwa = ?, rola = ?, aktywny = ? WHERE id = ?', [$nazwa, $rola, $aktywny, $id]);
            $nowyLogin = strtolower(tekst($b['login'] ?? '', 64));
            if ($nowyLogin !== '' && $nowyLogin !== $cel['login']) {
                if (!preg_match('/^[a-z0-9._-]{3,64}$/', $nowyLogin)) fail(400, 'Login: 3–64 znaki, małe litery, cyfry, kropka, myślnik.');
                if (jeden('SELECT id FROM uzytkownicy WHERE login = ? AND id <> ?', [$nowyLogin, $id])) fail(400, 'Taki login już istnieje.');
                q('UPDATE uzytkownicy SET login = ? WHERE id = ?', [$nowyLogin, $id]);
            }
            if ($haslo !== '') {
                walidujHaslo($haslo);
                q('UPDATE uzytkownicy SET haslo_hash = ? WHERE id = ?', [password_hash($haslo, PASSWORD_DEFAULT), $id]);
            }
            if ($haslo !== '' || $aktywny === 0) q('DELETE FROM zaufane_urzadzenia WHERE uzytkownik_id = ?', [$id]);
            zdarzenie(null, $uid, 'konto', 'Zmiana konta: ' . $cel['login'] . ($haslo !== '' ? ' (nowe hasło)' : '') . '.');
        } else {
            $login = strtolower(tekst($b['login'] ?? '', 64));
            if (!preg_match('/^[a-z0-9._-]{3,64}$/', $login)) fail(400, 'Login: 3–64 znaki, małe litery, cyfry, kropka, myślnik.');
            if (jeden('SELECT id FROM uzytkownicy WHERE login = ?', [$login])) fail(400, 'Taki login już istnieje.');
            walidujHaslo($haslo);
            q('INSERT INTO uzytkownicy (login, nazwa, rola, haslo_hash, totp_sekret, totp_potwierdzony, aktywny, utworzono) VALUES (?, ?, ?, ?, ?, 0, 1, ?)',
                [$login, $nazwa, $rola, password_hash($haslo, PASSWORD_DEFAULT), nowySekretTotp(), teraz()]);
            zdarzenie(null, $uid, 'konto', 'Nowe konto: ' . $login . '.');
        }
        listaUzytkownikow();
    }
    if ($action === 'uzytkownik_reset_2fa') {
        $id = (int)($b['id'] ?? 0);
        $cel = jeden('SELECT * FROM uzytkownicy WHERE id = ?', [$id]);
        if (!$cel) fail(404, 'Nie ma takiego konta.');
        q('UPDATE uzytkownicy SET totp_sekret = ?, totp_potwierdzony = 0 WHERE id = ?', [nowySekretTotp(), $id]);
        q('DELETE FROM zaufane_urzadzenia WHERE uzytkownik_id = ?', [$id]);
        zdarzenie(null, $uid, 'konto', 'Reset aplikacji Authenticator: ' . $cel['login'] . '.');
        listaUzytkownikow();
    }
    if ($action === 'n8n_ustaw') {
        $url = tekst($b['webhook_url'] ?? '', 500);
        if ($url !== '' && !preg_match('#^https://[^\s/]+/#', $url)) fail(400, 'Adres webhooka musi zaczynać się od https://');
        $config['n8n_webhook_url'] = $url;
        $sekret = null;
        if (!empty($b['nowy_sekret']) || empty($config['n8n_webhook_secret'])) {
            $sekret = bin2hex(random_bytes(24));
            $config['n8n_webhook_secret'] = $sekret;
        }
        zapiszKonfig($dir, $config);
        zdarzenie(null, $uid, 'n8n', 'Zmiana adresu webhooka n8n' . ($sekret ? ' i nowy sekret.' : '.'));
        respond(['ok' => true, 'sekret' => $sekret]);
    }
    if ($action === 'n8n_nowy_token') {
        $token = bin2hex(random_bytes(24));
        $config['n8n_token_hash'] = skrot($token);
        zapiszKonfig($dir, $config);
        zdarzenie(null, $uid, 'n8n', 'Nowy token dla n8n — stary przestał działać.');
        respond(['ok' => true, 'token' => $token]);
    }
    // Import testowy: paczka wiadomości w tym samym formacie co od n8n (węzeł „Dane dla panelu"),
    // przygotowana z arkusza. Każda sprawa dostaje znacznik `import` — wysyłka dla niej jest zablokowana.
    if ($action === 'import_testowy') {
        $lista = is_array($b['wiadomosci'] ?? null) ? array_slice($b['wiadomosci'], 0, 100) : [];
        if (!$lista) fail(400, 'Pusta paczka.');
        $etykieta = 'import-' . gmdate('Y-m-d');
        $wyniki = ['nowe' => 0, 'dopisane' => 0, 'duplikaty' => 0];
        foreach ($lista as $item) {
            if (!is_array($item)) continue;
            $item['_import'] = $etykieta;
            $sprawa = tekst($item['sprawa_id'] ?? '', 500) ?: tekst($item['msg_id'] ?? '', 500);
            // Nie mieszamy importu z prawdziwą sprawą z n8n o tym samym identyfikatorze.
            $istniejaca = $sprawa !== '' ? jeden('SELECT meta FROM rozmowy WHERE sprawa_klucz = ?', [skrot($sprawa)]) : null;
            if ($istniejaca && empty((json_decode((string)$istniejaca['meta'], true) ?: [])['import'])) { $wyniki['duplikaty']++; continue; }
            $w = przyjmijWiadomosc($item);
            $wyniki[!empty($w['duplikat']) ? 'duplikaty' : (!empty($w['nowa']) ? 'nowe' : 'dopisane')]++;
        }
        respond(['ok' => true, 'wyniki' => $wyniki, 'rozmowy' => liczbaImportu()]);
    }
    if ($action === 'import_usun') {
        $ids = array_map(fn($r) => (int)$r['id'], wszystkie("SELECT id FROM rozmowy WHERE meta LIKE ?", ['%"import":"import-%']));
        foreach (array_chunk($ids, 200) as $czesc) {
            $in = implode(',', array_fill(0, count($czesc), '?'));
            q("DELETE FROM wiadomosci WHERE rozmowa_id IN ($in)", $czesc);
            q("DELETE FROM zdarzenia WHERE rozmowa_id IN ($in)", $czesc);
            q("DELETE FROM rozmowy WHERE id IN ($in)", $czesc);
        }
        zdarzenie(null, $uid, 'import', 'Usunięto import testowy: ' . count($ids) . ' rozmów.');
        respond(['ok' => true, 'usuniete' => count($ids)]);
    }
    if ($action === 'n8n_test') {
        $wynik = wywolajN8n($config, ['akcja' => 'test', 'operator' => $user['nazwa']], 20);
        $opis = $wynik['ok'] ? 'ok' : $wynik['blad'];
        ustaw('ostatni_test', json_encode(['czas' => iso(teraz()), 'ok' => $wynik['ok'], 'opis' => $opis], JSON_UNESCAPED_UNICODE));
        respond(['ok' => $wynik['ok'], 'opis' => $opis]);
    }
}

function liczbaImportu(): int {
    return (int)(jeden("SELECT COUNT(*) AS n FROM rozmowy WHERE meta LIKE ?", ['%"import":"import-%'])['n'] ?? 0);
}

function adresPanelu(): string {
    $host = preg_replace('/[^A-Za-z0-9.:-]/', '', (string)($_SERVER['HTTP_HOST'] ?? 'bok.twojadomena.pl'));
    return (bezpiecznePolaczenie() ? 'https://' : 'http://') . $host;
}
