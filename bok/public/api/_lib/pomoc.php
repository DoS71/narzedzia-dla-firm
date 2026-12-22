<?php
declare(strict_types=1);

// Wspólne drobiazgi: odpowiedzi JSON, czas, konfiguracja, baza.
// Kod musi działać na PHP 8.1 (Hostido) — bez typów DNF, klas readonly i `true` jako typu.

const STATUSY = ['do_odpisania', 'w_trakcie', 'zamknieta'];
const KOLEJKI = ['wysylka', 'sprawdzenie', 'zwroty', 'zamkniete'];
// Skrzynki, z których panel może wysyłać odpowiedzi. Wpisz swoje (albo ustaw je w Ustawieniach).
const KONTA_NADAWCZE = ['allegro@twojafirma.pl', 'amazon@twojafirma.pl', 'biuro@twojafirma.pl', 'sklep@twojafirma.pl'];

function fail(int $code, string $message, array $extra = []): never {
    http_response_code($code);
    echo json_encode(['error' => $message] + $extra, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function respond(array $payload): never {
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function body(): array {
    static $cache = null;
    if ($cache !== null) return $cache;
    $raw = file_get_contents('php://input', false, null, 0, 2_100_000);
    if ($raw === false || strlen($raw) > 2_000_000) fail(413, 'Dane są zbyt duże.');
    if ($raw === '') return $cache = [];
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) fail(400, 'Nieprawidłowe dane.');
    return $cache = $decoded;
}
function tekst(mixed $value, int $max = 20000): string {
    if (is_array($value) || is_object($value)) return '';
    $s = trim((string)$value);
    return mb_substr($s, 0, $max);
}
// Czas w bazie: UTC, „Y-m-d H:i:s". Na zewnątrz: ISO 8601 z „Z".
function teraz(): string { return gmdate('Y-m-d H:i:s'); }
function czasZ(mixed $value): string {
    $s = trim((string)$value);
    if ($s === '') return teraz();
    $t = strtotime($s);
    return $t === false ? teraz() : gmdate('Y-m-d H:i:s', $t);
}
function iso(?string $value): ?string {
    if ($value === null || $value === '') return null;
    return str_replace(' ', 'T', $value) . 'Z';
}
function skrot(string $s): string { return hash('sha256', $s); }
// Linki z treści maili (panel platformy, śledzenie paczki) trafiają do href w panelu.
// Tylko https:// — spreparowany mail nie podsunie „javascript:".
function bezpiecznyLink(string $s): string { return preg_match('#^https://[^\s<>"]+$#i', $s) ? $s : ''; }
function emailPoprawny(string $s): bool { return (bool)preg_match('/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/', $s); }

// ── katalog prywatny i konfiguracja ─────────────────────────────────────
// Izolacja PHP na Hostido nie pozwala otworzyć nic poza katalogiem strony
// (sprawdzone przy panel.twojadomena.pl). Dlatego dane leżą w ukrytym
// `.bok-private` WEWNĄTRZ strony, zablokowanym dwiema regułami Apache.
// Przyjmujemy go tylko wtedy, gdy ma własne „Require all denied".
function katalogPrywatny(): ?string {
    $env = getenv('BOK_PRIVATE_DIR');
    if ($env) {
        $resolved = realpath($env);
        return $resolved !== false && is_dir($resolved) ? $resolved : null;
    }
    $candidate = dirname(__DIR__, 2) . '/.bok-private';
    if (!is_dir($candidate) || is_link($candidate)) return null;
    $resolved = realpath($candidate);
    if ($resolved === false) return null;
    if (!str_contains((string)@file_get_contents($resolved . '/.htaccess'), 'Require all denied')) return null;
    return $resolved;
}
function sciezkaDomyslnegoKatalogu(): string { return dirname(__DIR__, 2) . '/.bok-private'; }
function wczytajKonfig(?string $dir): ?array {
    if (!$dir || !is_file($dir . '/config.php')) return null;
    $config = include $dir . '/config.php';
    return is_array($config) && isset($config['db']['dsn']) ? $config : null;
}
function zapiszKonfig(string $dir, array $config): void {
    $php = "<?php\n// Konfiguracja panelu BOK. Plik tworzy instalator; NIE trafia do repozytorium.\nreturn " . var_export($config, true) . ";\n";
    $temp = $dir . '/config.php.' . bin2hex(random_bytes(4));
    if (file_put_contents($temp, $php, LOCK_EX) === false) fail(503, 'Nie można zapisać konfiguracji.');
    @chmod($temp, 0600);
    if (!rename($temp, $dir . '/config.php')) { @unlink($temp); fail(503, 'Nie można zapisać konfiguracji.'); }
    if (function_exists('opcache_invalidate')) @opcache_invalidate($dir . '/config.php', true);
}
function kontaNadawcze(array $config): array {
    $lista = $config['konta_nadawcze'] ?? KONTA_NADAWCZE;
    return array_map(fn($k) => strtolower(trim((string)$k)), is_array($lista) ? $lista : KONTA_NADAWCZE);
}

// ── baza ────────────────────────────────────────────────────────────────
function polacz(array $db): PDO {
    $pdo = new PDO((string)$db['dsn'], (string)($db['user'] ?? ''), (string)($db['pass'] ?? ''), [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 10,
    ]);
    if (sterownik($pdo) === 'sqlite') {
        $pdo->exec('PRAGMA busy_timeout = 5000');
        $pdo->exec('PRAGMA journal_mode = WAL');
    } else {
        $pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
    }
    return $pdo;
}
function sterownik(PDO $pdo): string { return (string)$pdo->getAttribute(PDO::ATTR_DRIVER_NAME); }
function baza(?array $config = null): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    if (!$config) fail(503, 'Panel nie został jeszcze skonfigurowany.');
    try { $pdo = polacz($config['db']); }
    catch (Throwable $e) { error_log('[bok] baza: ' . $e->getMessage()); fail(503, 'Brak połączenia z bazą danych.'); }
    return $pdo;
}
function utworzSchemat(PDO $pdo): void {
    $plik = __DIR__ . '/schemat-' . (sterownik($pdo) === 'sqlite' ? 'sqlite' : 'mysql') . '.sql';
    $sql = preg_replace('/^\s*--.*$/m', '', (string)file_get_contents($plik));
    foreach (array_filter(array_map('trim', explode(';', (string)$sql))) as $stmt) $pdo->exec($stmt);
}
function q(string $sql, array $params = []): PDOStatement {
    $st = baza()->prepare($sql);
    $st->execute($params);
    return $st;
}
function jeden(string $sql, array $params = []): ?array {
    $row = q($sql, $params)->fetch();
    return $row === false ? null : $row;
}
function wszystkie(string $sql, array $params = []): array { return q($sql, $params)->fetchAll(); }
function ustawienie(string $klucz): ?string {
    $row = jeden('SELECT wartosc FROM ustawienia WHERE klucz = ?', [$klucz]);
    return $row ? (string)$row['wartosc'] : null;
}
function ustaw(string $klucz, string $wartosc): void {
    if (jeden('SELECT klucz FROM ustawienia WHERE klucz = ?', [$klucz])) q('UPDATE ustawienia SET wartosc = ? WHERE klucz = ?', [$wartosc, $klucz]);
    else q('INSERT INTO ustawienia (klucz, wartosc) VALUES (?, ?)', [$klucz, $wartosc]);
}
function zdarzenie(?int $rozmowaId, ?int $userId, string $typ, string $opis = ''): void {
    q('INSERT INTO zdarzenia (rozmowa_id, uzytkownik_id, typ, opis, utworzono) VALUES (?, ?, ?, ?, ?)',
        [$rozmowaId, $userId, $typ, mb_substr($opis, 0, 2000), teraz()]);
}
