<?php
declare(strict_types=1);

// DOS OS: configuration and records live outside the active document root.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

function fail(int $code, string $message): never {
    http_response_code($code);
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}
function respond(array $payload): never {
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
if (!$https) fail(403, 'Wymagane bezpieczne połączenie HTTPS.');

ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_name('DOSOS');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
// Powrót z Google (yt-callback.php) przychodzi bez ciasteczek (SameSite=Strict). Nowa, pusta sesja
// nadpisałaby w przeglądarce zalogowaną — dlatego przy nim sesji nie zakładamy. Tak samo przy n8n (sa_window,
// sa_ingest): przychodzi z kluczem w nagłówku, nie z przeglądarki (sellasist.php).
if (!in_array($_GET['action'] ?? '', ['yt_callback', 'sa_window', 'sa_ingest'], true)) session_start();
if (isset($_SESSION['last_activity']) && time() - (int)$_SESSION['last_activity'] > 1800) {
    $_SESSION = [];
    session_regenerate_id(true);
}
$_SESSION['last_activity'] = time();
$_SESSION['csrf'] ??= bin2hex(random_bytes(24));

$candidates = array_filter([
    getenv('DOS_OS_PRIVATE_DIR') ?: null,
    // Hostido isolation confines PHP to the active document root. This hidden
    // directory is guarded both here and by Apache rules before it is accepted.
    dirname(__DIR__) . '/.dos-os-private',
    dirname(__DIR__, 4) . '/dos-os-private',
]);
$privateDir = null;
foreach ($candidates as $candidate) {
    $resolved = @realpath($candidate);
    $documentRoot = @realpath((string)($_SERVER['DOCUMENT_ROOT'] ?? ''));
    if ($resolved === false || $documentRoot === false) continue;
    $insideDocumentRoot = str_starts_with($resolved, $documentRoot . DIRECTORY_SEPARATOR);
    $allowedProtectedDirectory = $resolved === $documentRoot . DIRECTORY_SEPARATOR . '.dos-os-private' &&
        !is_link($candidate) &&
        str_contains((string)@file_get_contents($resolved . '/.htaccess'), 'Require all denied');
    if (($resolved === $documentRoot || $insideDocumentRoot) && !$allowedProtectedDirectory) continue;
    if (is_file($resolved . '/config.json')) { $privateDir = $resolved; break; }
}
$config = $privateDir ? json_decode((string)file_get_contents($privateDir . '/config.json'), true) : null;
$configured = is_array($config) && isset($config['password_hash'], $config['totp_secret']);
$action = (string)($_GET['action'] ?? 'status');
$method = (string)($_SERVER['REQUEST_METHOD'] ?? 'GET');

// Trusted device: after a login with "trust this device" the browser gets a random 30-day token in an
// HttpOnly cookie. Only its SHA-256 hash is stored here. The token stops working after 30 days, after
// logout on that device, or when the password or TOTP secret in config.json changes.
const TRUST_COOKIE = 'DOSOS_TRUST';
const TRUST_SECONDS = 30 * 86400;
function trustKey(array $config): string { return hash('sha256', $config['password_hash'] . '|' . $config['totp_secret']); }
function trustedDevices(string $dir): array {
    $list = json_decode((string)@file_get_contents($dir . '/trusted-devices.json'), true);
    return is_array($list) ? array_values(array_filter($list, fn($device) => is_array($device) && (int)($device['expires'] ?? 0) > time())) : [];
}
function saveTrustedDevices(string $dir, array $list): void {
    $temp = tempnam($dir, 'trust-');
    if ($temp === false || file_put_contents($temp, json_encode(array_values($list)), LOCK_EX) === false || !rename($temp, $dir . '/trusted-devices.json')) fail(503, 'Nie można zapisać zaufanego urządzenia.');
    @chmod($dir . '/trusted-devices.json', 0600);
}
function trustCookie(string $value, int $expires): void {
    setcookie(TRUST_COOKIE, $value, ['expires' => $expires, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
}
if ($configured && $privateDir && empty($_SESSION['authenticated']) && isset($_COOKIE[TRUST_COOKIE])) {
    $digest = hash('sha256', (string)$_COOKIE[TRUST_COOKIE]);
    $trusted = false;
    foreach (trustedDevices($privateDir) as $device) {
        if (hash_equals((string)$device['hash'], $digest) && hash_equals((string)$device['key'], trustKey($config))) $trusted = true;
    }
    if ($trusted) {
        session_regenerate_id(true);
        unset($_SESSION['pending_until']);
        $_SESSION['authenticated'] = true;
        $_SESSION['since'] = time();
        $_SESSION['via'] = 'urządzenie zaufane';
    } else {
        trustCookie('', time() - 3600);
    }
}

if ($action === 'status' && $method === 'GET') {
    respond(['configured' => $configured, 'authenticated' => !empty($_SESSION['authenticated']), 'pending' => !empty($_SESSION['pending_until']) && time() < (int)$_SESSION['pending_until'], 'csrf' => $_SESSION['csrf']]);
}
if (!$configured || !$privateDir) fail(503, 'Panel nie został jeszcze skonfigurowany.');
// YouTube (youtube.php) kończy żądanie sam — także powrót z Google, który przychodzi bez sesji.
if (str_starts_with($action, 'yt_')) require __DIR__ . '/youtube.php';
// Sellasist (sellasist.php) — zamówienia z n8n do stanów magazynu Firma; sam sprawdza logowanie albo klucz n8n.
if (str_starts_with($action, 'sa_')) require __DIR__ . '/sellasist.php';
if (!in_array($action, ['login', 'verify', 'logout', 'data', 'integrations', 'export', 'rss_refresh', 'link_preview', 'session', 'device_forget', 'mcp_status', 'mcp_enable', 'mcp_write', 'mcp_disable', 'sheet_csv', 'nju_media', 'nju_upload'], true)) fail(404, 'Nieznana operacja.');
if ($method !== 'GET') {
    if (!hash_equals((string)$_SESSION['csrf'], (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) fail(403, 'Nieprawidłowy token formularza.');
}

function body(): array {
    $raw = file_get_contents('php://input', false, null, 0, 1_100_000);
    if ($raw === false || strlen($raw) > 1_000_000) fail(413, 'Dane są zbyt duże.');
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) fail(400, 'Nieprawidłowe dane.');
    return $decoded;
}
function limit(string $file, ?bool $failed): void {
    $handle = fopen($file, 'c+');
    if (!$handle || !flock($handle, LOCK_EX)) fail(503, 'Nie można sprawdzić zabezpieczenia logowania.');
    $record = json_decode(stream_get_contents($handle) ?: '{}', true) ?: [];
    $now = time();
    if (($record['locked_until'] ?? 0) > $now) { flock($handle, LOCK_UN); fclose($handle); fail(429, 'Za dużo prób. Spróbuj ponownie później.'); }
    if ($failed) {
        $count = ($record['first_at'] ?? 0) + 900 > $now ? (int)($record['count'] ?? 0) + 1 : 1;
        $record = ['first_at' => $count === 1 ? $now : ($record['first_at'] ?? $now), 'count' => $count, 'locked_until' => $count >= 5 ? $now + 900 : 0];
    } elseif ($failed === false) $record = [];
    rewind($handle); ftruncate($handle, 0); fwrite($handle, json_encode($record)); fflush($handle); flock($handle, LOCK_UN); fclose($handle);
}
function base32decode(string $input): string {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; $bits = '';
    foreach (str_split(strtoupper($input)) as $char) {
        $value = strpos($alphabet, $char);
        if ($value === false) return '';
        $bits .= str_pad(decbin($value), 5, '0', STR_PAD_LEFT);
    }
    $result = '';
    foreach (str_split(substr($bits, 0, intdiv(strlen($bits), 8) * 8), 8) as $byte) $result .= chr(bindec($byte));
    return $result;
}
function validTotp(string $secret, string $submitted): bool {
    if (!preg_match('/^[0-9]{6}$/', $submitted)) return false;
    $key = base32decode($secret);
    if ($key === '') return false;
    $counter = intdiv(time(), 30);
    for ($offset = -1; $offset <= 1; $offset++) {
        $step = $counter + $offset;
        $binary = pack('N2', intdiv($step, 4294967296), $step % 4294967296);
        $hash = hash_hmac('sha1', $binary, $key, true);
        $position = ord($hash[19]) & 15;
        $code = ((ord($hash[$position]) & 127) << 24) | (ord($hash[$position + 1]) << 16) | (ord($hash[$position + 2]) << 8) | ord($hash[$position + 3]);
        if (hash_equals(str_pad((string)($code % 1_000_000), 6, '0', STR_PAD_LEFT), $submitted)) return true;
    }
    return false;
}

$ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
$limitFile = $privateDir . '/attempts-' . hash('sha256', $ip) . '.json';
if ($action === 'login' && $method === 'POST') {
    limit($limitFile, null);
    $password = (string)(body()['password'] ?? '');
    if (!password_verify($password, (string)$config['password_hash'])) { limit($limitFile, true); fail(401, 'Nieprawidłowe hasło.'); }
    session_regenerate_id(true);
    $_SESSION['authenticated'] = false;
    $_SESSION['pending_until'] = time() + 300;
    $_SESSION['csrf'] = bin2hex(random_bytes(24));
    respond(['pending' => true, 'csrf' => $_SESSION['csrf']]);
}
if ($action === 'verify' && $method === 'POST') {
    limit($limitFile, null);
    if (empty($_SESSION['pending_until']) || time() > (int)$_SESSION['pending_until']) fail(401, 'Zaloguj się hasłem ponownie.');
    $code = (string)(body()['code'] ?? '');
    if (!validTotp((string)$config['totp_secret'], $code)) { limit($limitFile, true); fail(401, 'Nieprawidłowy kod.'); }
    limit($limitFile, false);
    session_regenerate_id(true);
    unset($_SESSION['pending_until']);
    $_SESSION['authenticated'] = true;
    $_SESSION['since'] = time();
    $_SESSION['via'] = 'hasło i kod';
    $_SESSION['csrf'] = bin2hex(random_bytes(24));
    if (!empty(body()['remember'])) {
        $token = bin2hex(random_bytes(32));
        $expires = time() + TRUST_SECONDS;
        $devices = trustedDevices($privateDir);
        $devices[] = ['hash' => hash('sha256', $token), 'key' => trustKey($config), 'created' => time(), 'expires' => $expires, 'agent' => substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 160)];
        saveTrustedDevices($privateDir, array_slice($devices, -10));
        trustCookie($token, $expires);
    }
    respond(['authenticated' => true, 'csrf' => $_SESSION['csrf']]);
}
if ($action === 'logout' && $method === 'POST') {
    if (isset($_COOKIE[TRUST_COOKIE])) {
        $digest = hash('sha256', (string)$_COOKIE[TRUST_COOKIE]);
        saveTrustedDevices($privateDir, array_filter(trustedDevices($privateDir), fn($device) => !hash_equals((string)$device['hash'], $digest)));
        trustCookie('', time() - 3600);
    }
    $_SESSION = []; session_destroy(); respond(['ok' => true]);
}
if (empty($_SESSION['authenticated'])) fail(401, 'Wymagane logowanie.');
// Not Just Us (notjustus.php): filmy i materiały serialu z prywatnego folderu, tylko po zalogowaniu.
if ($action === 'nju_media' && ($method === 'GET' || $method === 'HEAD')) require __DIR__ . '/notjustus.php';
// Not Just Us (Dawid 23.11): Dawid sam dodaje odcinek — film i miniatura idą kawałkami (po kilka MB) do .dos-os-private/notjustus/wlasne/.
if ($action === 'nju_upload' && $method === 'POST') {
    session_write_close(); // wgrywanie trwa — nie blokuje reszty panelu (sesja PHP trzyma blokadę)
    $file = (string)($_GET['f'] ?? ''); $offset = (int)($_GET['offset'] ?? -1);
    if (!preg_match('~^wlasne/[A-Za-z0-9_-]{1,60}/[A-Za-z0-9_.-]{1,120}\.(mp4|mov|jpg|jpeg|png|webp)$~i', $file) || $offset < 0) fail(400, 'Nieprawidłowy plik.');
    $dir = $privateDir . '/notjustus/' . dirname($file);
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) fail(503, 'Nie można przygotować folderu.');
    $path = $dir . '/' . basename($file);
    $chunk = file_get_contents('php://input', false, null, 0, 8_500_000);
    if ($chunk === false || $chunk === '' || strlen($chunk) > 8_388_608) fail(413, 'Za duży kawałek pliku.');
    $have = is_file($path) ? filesize($path) : 0;
    if ($offset === 0) $have = 0; elseif ($offset !== $have) fail(409, 'Kawałki przyszły w złej kolejności — spróbuj jeszcze raz.');
    $handle = fopen($path, $offset === 0 ? 'wb' : 'ab'); if (!$handle) fail(503, 'Nie można zapisać pliku.');
    fwrite($handle, $chunk); fclose($handle);
    if (filesize($path) > 2_000_000_000) { @unlink($path); fail(413, 'Plik jest za duży.'); }
    respond(['ok' => true, 'size' => filesize($path)]);
}
// Ustawienia → Konto i urządzenia: kto jest zalogowany i które urządzenia są zapamiętane (bez tokenów — tylko skrót id).
if ($action === 'session' && $method === 'GET') {
    $current = isset($_COOKIE[TRUST_COOKIE]) ? hash('sha256', (string)$_COOKIE[TRUST_COOKIE]) : '';
    $devices = array_map(fn($device) => ['id' => substr((string)$device['hash'], 0, 12), 'created' => (int)($device['created'] ?? 0), 'expires' => (int)$device['expires'], 'agent' => (string)($device['agent'] ?? ''), 'current' => $current !== '' && hash_equals((string)$device['hash'], $current)], trustedDevices($privateDir));
    respond(['name' => (string)($config['owner_name'] ?? 'Dawid'), 'since' => (int)($_SESSION['since'] ?? 0), 'via' => (string)($_SESSION['via'] ?? ''), 'agent' => substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 160), 'devices' => array_reverse($devices)]);
}
if ($action === 'device_forget' && $method === 'POST') {
    $id = (string)(body()['id'] ?? '');
    if (strlen($id) !== 12) fail(400, 'Nieprawidłowe urządzenie.');
    $current = isset($_COOKIE[TRUST_COOKIE]) ? hash('sha256', (string)$_COOKIE[TRUST_COOKIE]) : '';
    if ($current !== '' && str_starts_with($current, $id)) trustCookie('', time() - 3600);
    saveTrustedDevices($privateDir, array_filter(trustedDevices($privateDir), fn($device) => substr((string)$device['hash'], 0, 12) !== $id));
    respond(['ok' => true]);
}
if ($action === 'integrations' && $method === 'GET') {
    $flag = fn(string $name): bool => !empty($config[$name]);
    // YouTube trzyma tokeny osobno (youtube.php) — połączony = jest token odświeżania.
    $youtubeTokens = json_decode((string)@file_get_contents($privateDir . '/youtube/tokens.json'), true);
    respond(['checkedAt' => date(DATE_ATOM), 'items' => [
        ['id' => 'hostido', 'name' => 'Hostido', 'ok' => is_writable($privateDir)],
        ['id' => 'n8n', 'name' => 'n8n', 'ok' => $flag('n8n_webhook_url')],
        ['id' => 'wordpress', 'name' => 'WordPress', 'ok' => $flag('wordpress_url') && $flag('wordpress_token')],
        ['id' => 'youtube', 'name' => 'YouTube', 'ok' => !empty($youtubeTokens['refresh_token'])],
        ['id' => 'sellasist', 'name' => 'Sellasist', 'ok' => !empty(json_decode((string)@file_get_contents($privateDir . '/sellasist/config.json'), true)['token'])],
        ['id' => 'calendar', 'name' => 'Kalendarz', 'ok' => true],
    ]]);
}
if ($action === 'export' && $method === 'GET') {
    $records = [];
    $dataDir = $privateDir . '/data';
    foreach (glob($dataDir . '/*.json') ?: [] as $file) {
        $name = basename($file, '.json');
        $records[$name] = json_decode((string)file_get_contents($file), true);
    }
    respond(['exportedAt' => date(DATE_ATOM), 'version' => 1, 'records' => $records]);
}
if ($action === 'rss_refresh' && $method === 'POST') {
    $submitted = body()['sources'] ?? [];
    if (!is_array($submitted) || count($submitted) > 20) fail(400, 'Nieprawidłowa lista źródeł.');
    $articles = [];
    foreach ($submitted as $source) {
        $url = filter_var((string)($source['url'] ?? ''), FILTER_VALIDATE_URL);
        $host = $url ? (string)parse_url($url, PHP_URL_HOST) : '';
        $scheme = $url ? (string)parse_url($url, PHP_URL_SCHEME) : '';
        if (!$url || !in_array($scheme, ['http', 'https'], true) || $host === 'localhost') continue;
        $addresses = @gethostbynamel($host) ?: [];
        $public = array_filter($addresses, fn($ip) => filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE));
        if (!$public) continue;
        $context = stream_context_create(['http' => ['timeout' => 6, 'user_agent' => 'DOS-OS-RSS/1.0', 'follow_location' => 0], 'ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]);
        $xmlText = @file_get_contents($url, false, $context, 0, 1_000_000);
        if ($xmlText === false) continue;
        libxml_use_internal_errors(true);
        $xml = simplexml_load_string($xmlText, 'SimpleXMLElement', LIBXML_NONET | LIBXML_NOCDATA);
        if ($xml === false) continue;
        $nodes = isset($xml->channel->item) ? $xml->channel->item : $xml->entry;
        foreach (array_slice(iterator_to_array($nodes), 0, 20) as $item) {
            $link = (string)($item->link['href'] ?? $item->link ?? '');
            $title = trim((string)($item->title ?? 'Bez tytułu'));
            $date = (string)($item->pubDate ?? $item->updated ?? $item->published ?? '');
            $id = hash('sha256', $link !== '' ? $link : $title . $date);
            $articles[] = ['id' => $id, 'sourceId' => (string)($source['id'] ?? ''), 'source' => (string)($source['name'] ?? $host), 'title' => $title, 'url' => $link, 'date' => $date !== '' ? date('Y-m-d', strtotime($date) ?: time()) : date('Y-m-d'), 'read' => false];
        }
    }
    respond(['articles' => $articles, 'checkedAt' => date(DATE_ATOM)]);
}
// Podgląd linku (np. artykułu): tytuł, opis i grafika Open Graph pobierane po stronie serwera,
// bo przeglądarka nie może odczytać cudzej strony. Te same zabezpieczenia co przy kanałach RSS:
// tylko http/https, adres musi wskazywać publiczne IP, przekierowania sprawdzamy po kolei (najwyżej trzy).
function previewAddressAllowed(string $url): bool {
    $host = (string)parse_url($url, PHP_URL_HOST);
    $scheme = strtolower((string)parse_url($url, PHP_URL_SCHEME));
    if ($host === '' || !in_array($scheme, ['http', 'https'], true) || strtolower($host) === 'localhost') return false;
    $addresses = @gethostbynamel($host) ?: [];
    $public = array_filter($addresses, fn($ip) => filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE));
    return (bool)$public;
}
// Adres względny (np. „/media/obrazek.jpg”) sprowadzony do pełnego, liczony od adresu strony.
function previewAbsoluteUrl(string $base, string $address): string {
    $address = trim($address);
    if ($address === '') return '';
    if (preg_match('#^https?://#i', $address)) return $address;
    $parts = parse_url($base);
    if (!isset($parts['scheme'], $parts['host'])) return '';
    $root = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
    if (str_starts_with($address, '//')) return $parts['scheme'] . ':' . $address;
    if (str_starts_with($address, '/')) return $root . $address;
    $path = (string)($parts['path'] ?? '/');
    return $root . substr($path, 0, (int)strrpos($path, '/') + 1) . $address;
}
// Zwraca [adres po przekierowaniach, kod HTML] albo null.
function previewFetch(string $url, int $hops = 3, string $accept = 'text/html,application/xhtml+xml'): ?array {
    for ($step = 0; $step <= $hops; $step++) {
        if (!previewAddressAllowed($url)) return null;
        $context = stream_context_create([
            'http' => ['timeout' => 8, 'follow_location' => 0, 'ignore_errors' => true, 'user_agent' => 'DOS-OS-LinkPreview/1.0',
                'header' => "Accept: {$accept}\r\nAccept-Language: pl,en;q=0.7\r\n"],
            'ssl' => ['verify_peer' => true, 'verify_peer_name' => true],
        ]);
        $html = @file_get_contents($url, false, $context, 0, 600_000);
        $headers = $http_response_header ?? [];
        $status = 0;
        foreach ($headers as $header) if (preg_match('#^HTTP/\S+\s+(\d{3})#', $header, $found)) $status = (int)$found[1];
        if (in_array($status, [301, 302, 303, 307, 308], true)) {
            $next = '';
            foreach ($headers as $header) if (stripos($header, 'location:') === 0) $next = previewAbsoluteUrl($url, trim(substr($header, 9)));
            if ($next === '' || $next === $url) return null;
            $url = $next;
            continue;
        }
        if ($status !== 200 || $html === false || $html === '') return null;
        return [$url, $html];
    }
    return null;
}
// Tytuł, opis i grafika ze znaczników Open Graph strony (z zapasem: twitter:*, <title>, rel="image_src").
function previewParse(string $html, string $finalUrl): array {
    $meta = [];
    preg_match_all('#<meta\b[^>]*>#i', $html, $tags);
    foreach ($tags[0] as $tag) {
        if (!preg_match('#\b(?:property|name)\s*=\s*("|\')(.*?)\1#is', $tag, $key)) continue;
        if (!preg_match('#\bcontent\s*=\s*("|\')(.*?)\1#is', $tag, $value)) continue;
        $meta[strtolower(trim($key[2]))] ??= html_entity_decode(trim($value[2]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }
    $pick = function (array $keys) use ($meta): string { foreach ($keys as $key) if (!empty($meta[$key])) return $meta[$key]; return ''; };
    $title = $pick(['og:title', 'twitter:title']);
    if ($title === '' && preg_match('#<title[^>]*>(.*?)</title>#is', $html, $found)) $title = html_entity_decode(trim(strip_tags($found[1])), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $image = $pick(['og:image:secure_url', 'og:image:url', 'og:image', 'twitter:image', 'twitter:image:src']);
    if ($image === '' && preg_match('#<link\b[^>]*rel\s*=\s*("|\')image_src\1[^>]*>#i', $html, $found) && preg_match('#\bhref\s*=\s*("|\')(.*?)\1#i', $found[0], $href)) $image = html_entity_decode(trim($href[2]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $image = $image === '' ? '' : previewAbsoluteUrl($finalUrl, $image);
    if ($image !== '' && !preg_match('#^https?://#i', $image)) $image = '';
    return [
        'url' => $finalUrl,
        'title' => mb_substr($title, 0, 300),
        'description' => mb_substr($pick(['og:description', 'twitter:description', 'description']), 0, 600),
        'site' => mb_substr($pick(['og:site_name', 'application-name']), 0, 120),
        'publication' => mb_substr($pick(['og:article:section', 'article:section']), 0, 160),
        'image' => $image,
    ];
}

/* ----- filmy z YouTube i Vimeo (zakładka Filmy do obejrzenia) -----
   oEmbed daje tytuł, twórcę i miniaturę bez klucza API. Czas trwania YouTube bierzemy ze strony filmu
   („lengthSeconds”), z ciasteczkiem zgody, żeby serwer w UE nie dostał strony z pytaniem o cookies. */
function youtubeId(string $url): string {
    if (preg_match('#(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:.*&)?v=|shorts/|live/|embed/|v/))([A-Za-z0-9_-]{11})#', $url, $found)) return $found[1];
    return '';
}
function videoDurationText(int $total): string {
    if ($total <= 0) return '';
    $hours = intdiv($total, 3600); $minutes = intdiv($total % 3600, 60); $rest = $total % 60;
    return $hours > 0 ? sprintf('%d:%02d:%02d', $hours, $minutes, $rest) : sprintf('%d:%02d', $minutes, $rest);
}
function videoLookup(string $url): ?array {
    $id = youtubeId($url);
    $isVimeo = (bool)preg_match('#^https?://(?:www\.|player\.)?vimeo\.com/#i', $url);
    if ($id === '' && !$isVimeo) return null;
    $endpoint = $id !== ''
        ? 'https://www.youtube.com/oembed?' . http_build_query(['format' => 'json', 'url' => "https://www.youtube.com/watch?v={$id}"])
        : 'https://vimeo.com/api/oembed.json?' . http_build_query(['url' => $url]);
    $page = previewFetch($endpoint, 2, 'application/json');
    $data = $page === null ? null : json_decode($page[1], true);
    if (!is_array($data) || trim((string)($data['title'] ?? '')) === '') {
        if ($id === '') return null;
        $data = [];
    }
    $seconds = (int)($data['duration'] ?? 0);
    if ($id !== '') {
        $context = stream_context_create([
            'http' => ['timeout' => 8, 'ignore_errors' => true, 'user_agent' => 'Mozilla/5.0 (compatible; DOS-OS-LinkPreview/1.0)',
                'header' => "Accept-Language: pl,en;q=0.7\r\nCookie: CONSENT=YES+1; SOCS=CAI\r\n"],
        ]);
        $html = @file_get_contents("https://www.youtube.com/watch?v={$id}", false, $context, 0, 2_000_000);
        if (is_string($html) && preg_match('#"lengthSeconds"\s*:\s*"(\d+)"#', $html, $found)) $seconds = (int)$found[1];
    }
    return [
        'url' => $id !== '' ? "https://www.youtube.com/watch?v={$id}" : $url,
        'title' => mb_substr(trim((string)($data['title'] ?? '')), 0, 300),
        'description' => '',
        'author' => mb_substr(trim((string)($data['author_name'] ?? '')), 0, 160),
        'authorUrl' => (string)($data['author_url'] ?? ''),
        'image' => $id !== '' ? "https://i.ytimg.com/vi/{$id}/hqdefault.jpg" : (string)($data['thumbnail_url'] ?? ''),
        'site' => $id !== '' ? 'YouTube' : 'Vimeo',
        'publication' => '',
        'seconds' => $seconds,
        'duration' => videoDurationText($seconds),
        'checkedAt' => date(DATE_ATOM),
    ];
}

if ($action === 'link_preview' && $method === 'POST') {
    $video = videoLookup((string)filter_var((string)(body()['url'] ?? ''), FILTER_VALIDATE_URL));
    if ($video !== null) respond($video);
    $url = filter_var((string)(body()['url'] ?? ''), FILTER_VALIDATE_URL);
    if (!$url) fail(400, 'Nieprawidłowy adres strony.');
    // Zwykła strona: tytuł, opis i grafika ze znaczników Open Graph.
    $page = previewFetch($url);
    if ($page === null) fail(502, 'Nie udało się pobrać tej strony. Sprawdź adres albo wklej grafikę ręcznie.');
    [$finalUrl, $html] = $page;
    respond(previewParse($html, $finalUrl) + ['duration' => '', 'checkedAt' => date(DATE_ATOM)]);
}
// DS → Pliki: arkusz Google jako CSV (udostępniony „każdy z linkiem” albo opublikowany w sieci). Pobiera serwer, nie przeglądarka (CORS).
// DS → Pliki: arkusz Google (udostępniony „każda osoba mająca link” albo opublikowany) pobrany jako CSV.
// curl jak w youtube.php (na Hostido działa pewnie), przekierowania ręcznie i tylko do domen Google; gdy eksport nie działa, drugi adres (gviz).
function sheetHttp(string $url): array {
    $agent = 'Mozilla/5.0 (compatible; DOS-OS-Sheets/1.1)';
    if (function_exists('curl_init')) {
        $handle = curl_init($url);
        curl_setopt_array($handle, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => 25, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_USERAGENT => $agent, CURLOPT_ENCODING => '']);
        $raw = curl_exec($handle);
        if ($raw === false) return [0, '', '', '', curl_error($handle)];
        $status = (int)curl_getinfo($handle, CURLINFO_RESPONSE_CODE); $headerSize = (int)curl_getinfo($handle, CURLINFO_HEADER_SIZE);
        $headers = explode("\n", substr($raw, 0, $headerSize)); $body = substr($raw, $headerSize);
    } else {
        $context = stream_context_create(['http' => ['timeout' => 25, 'follow_location' => 0, 'ignore_errors' => true, 'user_agent' => $agent], 'ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]);
        $body = @file_get_contents($url, false, $context, 0, 5_000_000);
        if ($body === false) return [0, '', '', '', 'brak połączenia'];
        $headers = $http_response_header ?? []; $status = 0;
        foreach ($headers as $header) if (preg_match('#^HTTP/\S+\s+(\d{3})#', $header, $found)) $status = (int)$found[1];
    }
    $type = ''; $next = '';
    foreach ($headers as $header) {
        if (stripos($header, 'content-type:') === 0) $type = strtolower(trim(substr($header, 13)));
        if (stripos($header, 'location:') === 0) $next = trim(substr($header, 9));
    }
    return [$status, $type, $next, (string)$body, ''];
}
if ($action === 'sheet_csv' && $method === 'POST') {
    $input = body(); $id = (string)($input['id'] ?? ''); $gid = (string)($input['gid'] ?? '0'); $published = !empty($input['pub']);
    if (!preg_match('/^[A-Za-z0-9_-]{20,160}$/', $id) || !preg_match('/^\d{1,12}$/', $gid)) fail(400, 'Nieprawidłowy link do arkusza.');
    $candidates = $published
        ? ["https://docs.google.com/spreadsheets/d/e/{$id}/pub?output=csv&gid={$gid}&single=true"]
        : ["https://docs.google.com/spreadsheets/d/{$id}/export?format=csv&gid={$gid}", "https://docs.google.com/spreadsheets/d/{$id}/gviz/tq?tqx=out:csv&gid={$gid}"];
    $problem = 'Nie udało się pobrać arkusza.'; $private = false;
    foreach ($candidates as $url) {
        for ($hop = 0; $hop < 5; $hop++) {
            [$status, $type, $next, $csv, $error] = sheetHttp($url);
            if ($status === 0) { $problem = 'Serwer panelu nie połączył się z Google (' . $error . ').'; break; }
            if ($status >= 300 && $status < 400 && $next !== '') {
                if (str_starts_with($next, '/')) $next = 'https://' . parse_url($url, PHP_URL_HOST) . $next;
                $host = (string)parse_url($next, PHP_URL_HOST);
                if (!preg_match('/(^|\.)(google\.com|googleusercontent\.com)$/', $host)) break;
                if (preg_match('/^accounts\.google\.com$/', $host)) { $private = true; break; }
                $url = $next; continue;
            }
            if ($status === 200 && !str_contains($type, 'text/html')) {
                if (str_starts_with($csv, "\xEF\xBB\xBF")) $csv = substr($csv, 3);
                if (function_exists('mb_check_encoding') && !mb_check_encoding($csv, 'UTF-8')) $csv = mb_convert_encoding($csv, 'UTF-8', 'Windows-1250');
                respond(['csv' => $csv, 'fetchedAt' => date(DATE_ATOM)]);
            }
            if ($status === 200 || $status === 401 || $status === 403) $private = true;
            else $problem = 'Google odpowiedział kodem ' . $status . ' — sprawdź link (czy to arkusz Google, a nie plik Excel na Dysku).';
            break;
        }
    }
    if ($private) fail(403, 'Arkusz nie jest udostępniony — w Google: Udostępnij → „Każda osoba mająca link” (przeglądający).');
    fail(502, $problem);
}
// Konektor MCP dla Claude (api/mcp.php, tylko zakładka Amazon): klucz w adresie — na serwerze tylko jego skrót.
// Nowy klucz unieważnia poprzedni; pełny adres pokazuje się tylko raz, zaraz po wygenerowaniu.
$mcpFile = $privateDir . '/mcp.json';
$mcpRead = function () use ($mcpFile): array { $value = json_decode((string)@file_get_contents($mcpFile), true); return is_array($value) ? $value : []; };
$mcpSave = function (array $value) use ($mcpFile): void { if (file_put_contents($mcpFile, json_encode($value, JSON_PRETTY_PRINT), LOCK_EX) === false) fail(503, 'Nie można zapisać ustawień konektora.'); @chmod($mcpFile, 0600); };
if ($action === 'mcp_status' && $method === 'GET') {
    $mcp = $mcpRead(); $log = json_decode((string)@file_get_contents($privateDir . '/mcp-log.json'), true) ?: [];
    respond(['enabled' => !empty($mcp['token_hash']) && empty($mcp['disabled']), 'write' => !empty($mcp['write']), 'created' => (string)($mcp['created'] ?? ''), 'log' => array_reverse(array_slice($log, -20))]);
}
if ($action === 'mcp_enable' && $method === 'POST') {
    $token = bin2hex(random_bytes(24));
    $mcpSave(['token_hash' => hash('sha256', $token), 'write' => !empty(body()['write']), 'created' => date(DATE_ATOM)]);
    $host = (string)($_SERVER['HTTP_HOST'] ?? 'panel.twojadomena.pl');
    respond(['url' => 'https://' . $host . '/api/mcp.php?k=' . $token]);
}
if ($action === 'mcp_write' && $method === 'POST') { $mcp = $mcpRead(); if (empty($mcp['token_hash'])) fail(400, 'Najpierw włącz konektor.'); $mcp['write'] = !empty(body()['write']); $mcpSave($mcp); respond(['ok' => true]); }
if ($action === 'mcp_disable' && $method === 'POST') { $mcp = $mcpRead(); $mcp['disabled'] = true; unset($mcp['token_hash']); $mcpSave($mcp); respond(['ok' => true]); }
if ($action === 'data') {
    $key = (string)($_GET['key'] ?? '');
    if (!preg_match('/^[a-z0-9:_-]{1,160}$/i', $key)) fail(400, 'Nieprawidłowa nazwa danych.');
    $dataDir = $privateDir . '/data';
    if (!is_dir($dataDir) && !mkdir($dataDir, 0700, true) && !is_dir($dataDir)) fail(503, 'Nie można zapisać danych.');
    $file = $dataDir . '/' . hash('sha256', $key) . '.json';
    if ($method === 'GET') {
        if (!is_file($file)) respond(['value' => null]);
        $value = json_decode((string)file_get_contents($file), true);
        respond(['value' => $value]);
    }
    if ($method === 'PUT') {
        $value = body()['value'] ?? null;
        $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false || strlen($json) > 1_000_000) fail(413, 'Dane są zbyt duże.');
        $temp = tempnam($dataDir, 'write-');
        if ($temp === false || file_put_contents($temp, $json, LOCK_EX) === false || !rename($temp, $file)) fail(503, 'Nie można zapisać danych.');
        @chmod($file, 0600);
        respond(['ok' => true]);
    }
}
fail(405, 'Nieprawidłowa metoda.');
