<?php
declare(strict_types=1);

// Logowanie: login + hasło, potem kod z aplikacji Authenticator (TOTP).
// Ten sam model co panel.twojadomena.pl, ale dla kilku osób: każdy ma własne
// hasło i własny klucz TOTP. Klucz zakłada się przy pierwszym logowaniu
// (kod QR na ekranie) — admin nie musi znać klucza osoby z BOK.

const ZAUFANE_COOKIE = 'BOK_TRUST';
const ZAUFANE_SEKUND = 30 * 86400;
const BEZCZYNNOSC_SEKUND = 4 * 3600;

function bezpiecznePolaczenie(): bool {
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') return true;
    return strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
}
function startSesji(bool $secure): void {
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('BOKSESS');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Strict']);
    session_start();
    if (isset($_SESSION['last_activity']) && time() - (int)$_SESSION['last_activity'] > BEZCZYNNOSC_SEKUND) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    $_SESSION['last_activity'] = time();
    $_SESSION['csrf'] ??= bin2hex(random_bytes(24));
}
function sprawdzCsrf(): void {
    if (!hash_equals((string)($_SESSION['csrf'] ?? ''), (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) fail(403, 'Nieprawidłowy token formularza. Odśwież stronę.');
}

// ── TOTP (RFC 6238, SHA-1, 6 cyfr, 30 s) ────────────────────────────────
function nowySekretTotp(): string {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $secret = '';
    for ($i = 0; $i < 32; $i++) $secret .= $alphabet[random_int(0, 31)];
    return $secret;
}
function base32decode(string $input): string {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $bits = '';
    foreach (str_split(strtoupper(rtrim($input, '='))) as $char) {
        $value = strpos($alphabet, $char);
        if ($value === false) return '';
        $bits .= str_pad(decbin($value), 5, '0', STR_PAD_LEFT);
    }
    $result = '';
    foreach (str_split(substr($bits, 0, intdiv(strlen($bits), 8) * 8), 8) as $byte) $result .= chr(bindec($byte));
    return $result;
}
function kodTotp(string $secret, int $step): string {
    $key = base32decode($secret);
    $binary = pack('N2', intdiv($step, 4294967296), $step % 4294967296);
    $hash = hash_hmac('sha1', $binary, $key, true);
    $position = ord($hash[19]) & 15;
    $code = ((ord($hash[$position]) & 127) << 24) | (ord($hash[$position + 1]) << 16) | (ord($hash[$position + 2]) << 8) | ord($hash[$position + 3]);
    return str_pad((string)($code % 1_000_000), 6, '0', STR_PAD_LEFT);
}
function poprawnyTotp(string $secret, string $submitted): bool {
    $submitted = preg_replace('/\s+/', '', $submitted) ?? '';
    if (!preg_match('/^[0-9]{6}$/', $submitted) || base32decode($secret) === '') return false;
    $counter = intdiv(time(), 30);
    for ($offset = -1; $offset <= 1; $offset++) {
        if (hash_equals(kodTotp($secret, $counter + $offset), $submitted)) return true;
    }
    return false;
}
function adresOtpauth(string $login, string $secret): string {
    return 'otpauth://totp/' . rawurlencode('BOK Twoja Firma:' . $login) . '?secret=' . $secret . '&issuer=' . rawurlencode('BOK Twoja Firma') . '&algorithm=SHA1&digits=6&period=30';
}

// ── ograniczenie prób ───────────────────────────────────────────────────
// 5 nieudanych prób w 15 minut z jednego adresu albo na jeden login = blokada 15 minut.
function sprawdzBlokade(array $klucze): void {
    foreach ($klucze as $k) {
        $row = jeden('SELECT blokada_do FROM proby_logowania WHERE klucz = ?', [skrot($k)]);
        if ($row && (int)$row['blokada_do'] > time()) fail(429, 'Za dużo prób. Spróbuj ponownie za kwadrans.');
    }
}
function zapiszProbe(array $klucze, bool $udana): void {
    $now = time();
    foreach ($klucze as $k) {
        $id = skrot($k);
        if ($udana) { q('DELETE FROM proby_logowania WHERE klucz = ?', [$id]); continue; }
        $row = jeden('SELECT licznik, pierwsza FROM proby_logowania WHERE klucz = ?', [$id]);
        if (!$row) { q('INSERT INTO proby_logowania (klucz, licznik, pierwsza, blokada_do) VALUES (?, 1, ?, 0)', [$id, $now]); continue; }
        $count = (int)$row['pierwsza'] + 900 > $now ? (int)$row['licznik'] + 1 : 1;
        $first = $count === 1 ? $now : (int)$row['pierwsza'];
        q('UPDATE proby_logowania SET licznik = ?, pierwsza = ?, blokada_do = ? WHERE klucz = ?', [$count, $first, $count >= 5 ? $now + 900 : 0, $id]);
    }
}

// ── zaufane urządzenie ─────────────────────────────────────────────────
// Po zaznaczeniu „zaufaj temu urządzeniu" przeglądarka dostaje losowy token
// na 30 dni. W bazie leży tylko jego skrót. Token przestaje działać po
// zmianie hasła albo klucza TOTP, po wylogowaniu i po wyłączeniu konta.
function kluczZaufania(array $user): string { return skrot($user['haslo_hash'] . '|' . $user['totp_sekret']); }
function ciasteczkoZaufania(string $value, int $expires, bool $secure): void {
    setcookie(ZAUFANE_COOKIE, $value, ['expires' => $expires, 'path' => '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Strict']);
}
function zalogujZaufanym(bool $secure): void {
    if (!empty($_SESSION['user_id']) || empty($_COOKIE[ZAUFANE_COOKIE])) return;
    $row = jeden('SELECT u.*, z.uzytkownik_id, z.klucz AS zaufanie_klucz, z.wygasa FROM zaufane_urzadzenia z JOIN uzytkownicy u ON u.id = z.uzytkownik_id WHERE z.skrot = ?', [skrot((string)$_COOKIE[ZAUFANE_COOKIE])]);
    if ($row && (int)$row['wygasa'] > time() && (int)$row['aktywny'] === 1 && (int)$row['totp_potwierdzony'] === 1 && hash_equals((string)$row['zaufanie_klucz'], kluczZaufania($row))) {
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$row['uzytkownik_id'];
        $_SESSION['csrf'] = bin2hex(random_bytes(24));
        return;
    }
    ciasteczkoZaufania('', time() - 3600, $secure);
}

function uzytkownik(): ?array {
    static $cache = false;
    if ($cache !== false) return $cache;
    $id = (int)($_SESSION['user_id'] ?? 0);
    $row = $id ? jeden('SELECT * FROM uzytkownicy WHERE id = ? AND aktywny = 1', [$id]) : null;
    if (!$row && $id) { unset($_SESSION['user_id']); }
    return $cache = $row;
}
function publicznyUzytkownik(array $u): array {
    return ['id' => (int)$u['id'], 'login' => $u['login'], 'nazwa' => $u['nazwa'], 'rola' => $u['rola']];
}
function wymagajUzytkownika(): array {
    $u = uzytkownik();
    if (!$u) fail(401, 'Wymagane logowanie.');
    return $u;
}
function wymagajAdmina(): array {
    $u = wymagajUzytkownika();
    if ($u['rola'] !== 'admin') fail(403, 'Tylko administrator.');
    return $u;
}

// Reset zapomnianego hasła plikiem `.bok-private/reset-hasla.txt` o treści
// „login hasło" (np. `admin admin`). Jak `instalacja.txt`: plik założy tylko
// ktoś z dostępem do serwera (FTP / Menedżer plików), a przeglądarka katalogu
// `.bok-private` nie widzi. Działa raz — przy logowaniu dokładnie tym loginem
// i hasłem z pliku: ustawia hasło, zdejmuje blokadę prób i kasuje plik.
// Plik starszy niż 24 h jest kasowany bez użycia, żeby nie leżał zapomniany.
// Gdy takiego loginu nie ma, dostaje go najstarsze konto admina (np. dawid → admin).
// Kod z Authenticatora — tylko gdy jest włączony (wymagajAuthenticatora).
// TYMCZASOWO WYŁĄCZONE (Dawid 30.11): logowanie samym loginem i hasłem, bez kodu
// z aplikacji Authenticator — do czasu ustawienia docelowych haseł na produkcji.
// Żeby włączyć z powrotem: zmień `false` na `true` (klucze TOTP kont zostają w bazie).
// Testy uruchamiają panel z BOK_AUTHENTICATOR=1, żeby sprawdzać pełną ścieżkę.
function wymagajAuthenticatora(): bool { return getenv('BOK_AUTHENTICATOR') !== false ? getenv('BOK_AUTHENTICATOR') === '1' : false; }

function resetZPliku(string $login, string $password): void {
    $dir = katalogPrywatny();
    $plik = $dir ? $dir . '/reset-hasla.txt' : '';
    if ($plik === '' || !is_file($plik)) return;
    if (time() - (int)@filemtime($plik) > 86400) { @unlink($plik); return; }
    $czesci = preg_split('/\s+/', trim((string)@file_get_contents($plik)), 2);
    if (count($czesci) !== 2) return;
    [$nowyLogin, $noweHaslo] = [strtolower($czesci[0]), $czesci[1]];
    if ($login === '' || !hash_equals($nowyLogin, $login) || !hash_equals($noweHaslo, $password)) return;
    $cel = jeden('SELECT id, login FROM uzytkownicy WHERE login = ?', [$nowyLogin])
        ?? jeden("SELECT id, login FROM uzytkownicy WHERE rola = 'admin' ORDER BY id ASC LIMIT 1");
    if (!$cel) return;
    q('UPDATE uzytkownicy SET login = ?, haslo_hash = ?, aktywny = 1 WHERE id = ?', [$nowyLogin, password_hash($noweHaslo, PASSWORD_DEFAULT), $cel['id']]);
    q('DELETE FROM zaufane_urzadzenia WHERE uzytkownik_id = ?', [$cel['id']]);
    q('DELETE FROM proby_logowania');
    @unlink($plik);
    zdarzenie(null, (int)$cel['id'], 'konto', 'Reset hasła plikiem reset-hasla.txt' . ($cel['login'] !== $nowyLogin ? ' (login ' . $cel['login'] . ' → ' . $nowyLogin . ')' : '') . '.');
}

function obsluzLogowanie(string $action, string $method, bool $secure): void {
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'nieznany');
    if ($action === 'login' && $method === 'POST') {
        $login = strtolower(tekst(body()['login'] ?? '', 64));
        $password = (string)(body()['password'] ?? '');
        resetZPliku($login, $password);
        $klucze = ['ip:' . $ip, 'login:' . $login];
        sprawdzBlokade($klucze);
        $user = $login !== '' ? jeden('SELECT * FROM uzytkownicy WHERE login = ? AND aktywny = 1', [$login]) : null;
        // password_verify na sztucznym skrócie, żeby czas odpowiedzi nie zdradzał, czy login istnieje.
        $ok = password_verify($password, $user ? (string)$user['haslo_hash'] : '$2y$10$bmz1VH3v8sK5KTPKu2Fqwu6TtXZg6XlltepOycPZkOYxX9Y2YGlc2');
        if (!$user || !$ok) { zapiszProbe($klucze, false); fail(401, 'Nieprawidłowy login albo hasło.'); }
        if (!wymagajAuthenticatora()) {
            zapiszProbe($klucze, true);
            q('UPDATE uzytkownicy SET ostatnie_logowanie = ? WHERE id = ?', [teraz(), $user['id']]);
            session_regenerate_id(true);
            unset($_SESSION['pending_user'], $_SESSION['pending_until']);
            $_SESSION['user_id'] = (int)$user['id'];
            $_SESSION['csrf'] = bin2hex(random_bytes(24));
            respond(['stage' => 'ok', 'user' => publicznyUzytkownik($user), 'csrf' => $_SESSION['csrf']]);
        }
        session_regenerate_id(true);
        unset($_SESSION['user_id']);
        $_SESSION['pending_user'] = (int)$user['id'];
        $_SESSION['pending_until'] = time() + 300;
        $_SESSION['csrf'] = bin2hex(random_bytes(24));
        if ((int)$user['totp_potwierdzony'] !== 1) {
            respond(['stage' => 'enroll', 'secret' => $user['totp_sekret'], 'uri' => adresOtpauth($user['login'], $user['totp_sekret']), 'csrf' => $_SESSION['csrf']]);
        }
        respond(['stage' => 'totp', 'csrf' => $_SESSION['csrf']]);
    }
    if ($action === 'verify' && $method === 'POST') {
        $pending = (int)($_SESSION['pending_user'] ?? 0);
        if (!$pending || time() > (int)($_SESSION['pending_until'] ?? 0)) fail(401, 'Zaloguj się hasłem ponownie.');
        $user = jeden('SELECT * FROM uzytkownicy WHERE id = ? AND aktywny = 1', [$pending]);
        if (!$user) fail(401, 'Zaloguj się hasłem ponownie.');
        $klucze = ['ip:' . $ip, 'login:' . $user['login']];
        sprawdzBlokade($klucze);
        if (!poprawnyTotp((string)$user['totp_sekret'], (string)(body()['code'] ?? ''))) { zapiszProbe($klucze, false); fail(401, 'Nieprawidłowy kod z aplikacji.'); }
        zapiszProbe($klucze, true);
        if ((int)$user['totp_potwierdzony'] !== 1) {
            q('UPDATE uzytkownicy SET totp_potwierdzony = 1 WHERE id = ?', [$user['id']]);
            zdarzenie(null, (int)$user['id'], 'konto', 'Podłączono aplikację Authenticator.');
        }
        q('UPDATE uzytkownicy SET ostatnie_logowanie = ? WHERE id = ?', [teraz(), $user['id']]);
        session_regenerate_id(true);
        unset($_SESSION['pending_user'], $_SESSION['pending_until']);
        $_SESSION['user_id'] = (int)$user['id'];
        $_SESSION['csrf'] = bin2hex(random_bytes(24));
        if (!empty(body()['remember'])) {
            $token = bin2hex(random_bytes(32));
            q('DELETE FROM zaufane_urzadzenia WHERE wygasa < ?', [time()]);
            q('INSERT INTO zaufane_urzadzenia (uzytkownik_id, skrot, klucz, wygasa, utworzono, przegladarka) VALUES (?, ?, ?, ?, ?, ?)',
                [$user['id'], skrot($token), kluczZaufania($user), time() + ZAUFANE_SEKUND, teraz(), mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 160)]);
            ciasteczkoZaufania($token, time() + ZAUFANE_SEKUND, $secure);
        }
        respond(['stage' => 'ok', 'user' => publicznyUzytkownik($user), 'csrf' => $_SESSION['csrf']]);
    }
    if ($action === 'logout' && $method === 'POST') {
        if (!empty($_COOKIE[ZAUFANE_COOKIE])) {
            q('DELETE FROM zaufane_urzadzenia WHERE skrot = ?', [skrot((string)$_COOKIE[ZAUFANE_COOKIE])]);
            ciasteczkoZaufania('', time() - 3600, $secure);
        }
        $_SESSION = [];
        session_destroy();
        respond(['ok' => true]);
    }
}
