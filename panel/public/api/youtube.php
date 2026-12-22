<?php
declare(strict_types=1);

// DOS OS · YouTube — połączenie kanału przez OAuth Google i odczyt: kanał,
// filmy ze statystykami, wyniki po 7 i 28 dniach, komentarze.
//
// Włączany z index.php dla akcji „yt_*” (po znalezieniu katalogu danych).
// Klucz klienta Google i tokeny leżą WYŁĄCZNIE w ukrytym katalogu danych
// (<dane>/youtube/). Do przeglądarki trafia tylko stan połączenia i pobrane
// dane kanału — nigdy token ani sekret (INTEGRACJE.md, „Kontrakt techniczny”).
//
// Zakres tylko do odczytu. Odpowiadanie na komentarze i wysyłka filmów to
// osobne etapy z szerszymi uprawnieniami.

if (!isset($privateDir, $action, $method) || !is_string($privateDir)) { http_response_code(404); exit; }

// Adresy Google. Zdefiniowane warunkowo, żeby test lokalny mógł podstawić
// serwer udający Google (auto_prepend_file) — produkcja zawsze bierze te poniżej.
defined('YT_AUTH_URL') || define('YT_AUTH_URL', 'https://accounts.google.com/o/oauth2/v2/auth');
defined('YT_TOKEN_URL') || define('YT_TOKEN_URL', 'https://oauth2.googleapis.com/token');
defined('YT_REVOKE_URL') || define('YT_REVOKE_URL', 'https://oauth2.googleapis.com/revoke');
defined('YT_DATA_API') || define('YT_DATA_API', 'https://www.googleapis.com/youtube/v3/');
defined('YT_ANALYTICS_API') || define('YT_ANALYTICS_API', 'https://youtubeanalytics.googleapis.com/v2/reports');
// Arkusze Google (DS → Pliki, 9.11): to samo połączenie Google, dodatkowo odczyt i zapis arkuszy.
const YT_SCOPES = 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/spreadsheets';
const YT_SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
defined('YT_SHEETS_API') || define('YT_SHEETS_API', 'https://sheets.googleapis.com/v4/spreadsheets/');
const YT_ANALYTICS_SCOPE = 'https://www.googleapis.com/auth/yt-analytics.readonly';
// Po powrocie z Google panel otwiera tę stronę (trasa w App.tsx).
const YT_PAGE = '/youtube-kanal';

// Kanały faceless (19.11): drugi kanał na tym samym kluczu Google — osobne tokeny, dane i dziennik
// w podkatalogu, wspólny tylko klucz klienta (config.json) i jednorazowe „state” logowania.
const YT_CHANNELS = ['notjustus' => '/not-just-us'];
$ytBase = $privateDir . '/youtube';
$ytKanal = (string)($_GET['kanal'] ?? '');
if ($ytKanal !== '' && !isset(YT_CHANNELS[$ytKanal])) fail(400, 'Nieznany kanał.');
$ytDir = $ytKanal === '' ? $ytBase : $ytBase . '/kanaly/' . $ytKanal;
if (!is_dir($ytDir) && !mkdir($ytDir, 0700, true) && !is_dir($ytDir)) fail(503, 'Nie można przygotować katalogu YouTube.');

function ytRead(string $file): ?array {
    if (!is_file($file)) return null;
    $value = json_decode((string)file_get_contents($file), true);
    return is_array($value) ? $value : null;
}
function ytWrite(string $file, array $value): void {
    $dir = dirname($file);
    $temp = tempnam($dir, 'yt-');
    $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($temp === false || $json === false || file_put_contents($temp, $json, LOCK_EX) === false || !rename($temp, $file)) fail(503, 'Nie można zapisać danych YouTube.');
    @chmod($file, 0600);
}
function ytLog(string $dir, string $what, bool $ok, string $detail = ''): void {
    $log = ytRead($dir . '/log.json') ?? [];
    $log[] = ['at' => gmdate('c'), 'what' => $what, 'ok' => $ok, 'detail' => mb_substr($detail, 0, 300)];
    ytWrite($dir . '/log.json', array_slice($log, -50));
}
function ytSetError(string $dir, ?string $message): void {
    $meta = ytRead($dir . '/meta.json') ?? [];
    $meta['error'] = $message === null ? null : ['at' => gmdate('c'), 'message' => mb_substr($message, 0, 400)];
    ytWrite($dir . '/meta.json', $meta);
}
// Adres powrotu z Google. Musi być DOKŁADNIE taki sam jak wpisany w Google Cloud
// („Authorized redirect URIs”). Bez parametrów w adresie — stąd osobny plik.
function ytRedirectUri(): string {
    $host = preg_replace('/[^a-z0-9.\-:]/i', '', (string)($_SERVER['HTTP_HOST'] ?? ''));
    return 'https://' . $host . '/api/yt-callback.php';
}

/** Zapytanie HTTP do Google. Zwraca [status, zdekodowany JSON albo null, surowa odpowiedź]. */
function ytHttp(string $method, string $url, ?array $form = null, ?string $bearer = null): array {
    $headers = ['Accept: application/json'];
    if ($bearer !== null) $headers[] = 'Authorization: Bearer ' . $bearer;
    $body = $form !== null ? http_build_query($form) : null;
    if ($body !== null) $headers[] = 'Content-Type: application/x-www-form-urlencoded';
    if (function_exists('curl_init')) {
        $handle = curl_init($url);
        curl_setopt_array($handle, [
            CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers,
            CURLOPT_TIMEOUT => 25, CURLOPT_CONNECTTIMEOUT => 10,
        ]);
        if ($body !== null) curl_setopt($handle, CURLOPT_POSTFIELDS, $body);
        $raw = curl_exec($handle);
        $status = (int)curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        if ($raw === false) return [0, null, curl_error($handle)];
    } else {
        $context = stream_context_create(['http' => [
            'method' => $method, 'header' => implode("\r\n", $headers), 'content' => $body ?? '',
            'timeout' => 25, 'ignore_errors' => true,
        ]]);
        $raw = @file_get_contents($url, false, $context);
        // PHP 8.4+ ma funkcję; starsze wypełniają $http_response_header.
        $lines = function_exists('http_get_last_response_headers') ? (http_get_last_response_headers() ?? []) : ($http_response_header ?? []);
        $status = 0;
        foreach ($lines as $line) if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $match)) $status = (int)$match[1];
        if ($raw === false) return [0, null, 'Brak połączenia z Google.'];
    }
    $decoded = json_decode((string)$raw, true);
    return [$status, is_array($decoded) ? $decoded : null, (string)$raw];
}
/** Czytelny powód błędu z odpowiedzi Google (API danych albo OAuth). */
function ytGoogleError(int $status, ?array $json): string {
    if ($status === 0) return 'Brak połączenia z Google.';
    $message = $json['error']['message'] ?? $json['error_description'] ?? (is_string($json['error'] ?? null) ? $json['error'] : null);
    return trim(strip_tags((string)($message ?? 'Google zwrócił błąd ' . $status . '.')));
}

function ytConfig(string $dir): array {
    $config = ytRead($GLOBALS['ytBase'] . '/config.json');
    if (!$config || empty($config['client_id']) || empty($config['client_secret'])) fail(409, 'Najpierw wpisz Client ID i Client Secret z Google Cloud.');
    return $config;
}
/** Ważny token dostępu — w razie potrzeby odświeżony tokenem odświeżania. */
function ytAccessToken(string $dir, array $config): string {
    $tokens = ytRead($dir . '/tokens.json');
    if (!$tokens) fail(409, 'YouTube nie jest połączony.');
    if (!empty($tokens['access_token']) && (int)($tokens['expires_at'] ?? 0) > time() + 60) return (string)$tokens['access_token'];
    if (empty($tokens['refresh_token'])) fail(409, 'Połączenie z YouTube wygasło. Połącz ponownie.');
    [$status, $json] = ytHttp('POST', YT_TOKEN_URL, [
        'client_id' => $config['client_id'], 'client_secret' => $config['client_secret'],
        'refresh_token' => $tokens['refresh_token'], 'grant_type' => 'refresh_token',
    ]);
    if ($status !== 200 || empty($json['access_token'])) {
        // invalid_grant = Google cofnął dostęp (np. aplikacja w trybie testowym po 7 dniach).
        if (($json['error'] ?? '') === 'invalid_grant') { $tokens['needs_reconnect'] = true; ytWrite($dir . '/tokens.json', $tokens); }
        $reason = ytGoogleError($status, $json);
        ytSetError($dir, 'Odświeżenie dostępu: ' . $reason);
        ytLog($dir, 'odswiezenie', false, $reason);
        fail(409, 'Google nie odświeżył dostępu (' . $reason . '). Połącz ponownie.');
    }
    $tokens['access_token'] = (string)$json['access_token'];
    $tokens['expires_at'] = time() + (int)($json['expires_in'] ?? 3600);
    unset($tokens['needs_reconnect']);
    ytWrite($dir . '/tokens.json', $tokens);
    return $tokens['access_token'];
}

// ===== POWRÓT Z GOOGLE =====
// Bez sesji: ciasteczko sesji ma SameSite=Strict, więc przeglądarka nie wyśle go
// przy przekierowaniu z accounts.google.com. Zabezpieczeniem jest jednorazowy,
// losowy „state” zapisany przy starcie autoryzacji (ważny 10 minut).
if ($action === 'yt_callback') {
    $page = YT_PAGE;
    $back = static function (string $result, string $reason = '') use (&$page): never {
        header('Content-Type: text/html; charset=utf-8');
        header('Location: ' . $page . '?youtube=' . $result . ($reason !== '' ? '&powod=' . rawurlencode(mb_substr($reason, 0, 200)) : ''), true, 302);
        exit;
    };
    $state = (string)($_GET['state'] ?? '');
    $states = array_values(array_filter(ytRead($ytBase . '/states.json') ?? [], fn($item) => is_array($item) && (int)($item['expires'] ?? 0) > time()));
    $digest = hash('sha256', $state);
    $match = $state !== '' ? array_values(array_filter($states, fn($item) => hash_equals((string)$item['hash'], $digest))) : [];
    $found = (bool)$match;
    if ($found && in_array($match[0]['back'] ?? '', ['/ds-pliki', '/klienci'], true)) $page = (string)$match[0]['back'];
    $kanal = $found ? (string)($match[0]['kanal'] ?? '') : '';
    if ($kanal !== '' && isset(YT_CHANNELS[$kanal])) {
        $page = YT_CHANNELS[$kanal];
        $ytDir = $ytBase . '/kanaly/' . $kanal;
        if (!is_dir($ytDir)) mkdir($ytDir, 0700, true);
    }
    ytWrite($ytBase . '/states.json', array_values(array_filter($states, fn($item) => !hash_equals((string)$item['hash'], $digest))));
    if (!$found) $back('blad', 'Link autoryzacji wygasł albo jest nieprawidłowy. Kliknij „Połącz z YouTube” jeszcze raz.');
    if (isset($_GET['error'])) {
        $reason = $_GET['error'] === 'access_denied' ? 'Odmówiono dostępu w oknie Google.' : 'Google zwrócił błąd: ' . mb_substr((string)$_GET['error'], 0, 80);
        ytLog($ytDir, 'polaczenie', false, $reason);
        $back('blad', $reason);
    }
    $code = (string)($_GET['code'] ?? '');
    $config = ytRead($ytBase . '/config.json');
    if ($code === '' || !$config) $back('blad', 'Brak kodu autoryzacji albo konfiguracji klienta.');
    [$status, $json] = ytHttp('POST', YT_TOKEN_URL, [
        'code' => $code, 'client_id' => $config['client_id'], 'client_secret' => $config['client_secret'],
        'redirect_uri' => $config['redirect_uri'], 'grant_type' => 'authorization_code',
    ]);
    if ($status !== 200 || empty($json['access_token'])) {
        $reason = ytGoogleError($status, $json);
        ytLog($ytDir, 'polaczenie', false, $reason);
        ytSetError($ytDir, 'Połączenie: ' . $reason);
        $back('blad', 'Wymiana kodu nie powiodła się: ' . $reason);
    }
    $previous = ytRead($ytDir . '/tokens.json') ?? [];
    ytWrite($ytDir . '/tokens.json', [
        'access_token' => (string)$json['access_token'],
        // Google oddaje refresh_token tylko przy pierwszej zgodzie — przy ponownej zostaje stary.
        'refresh_token' => (string)($json['refresh_token'] ?? ($previous['refresh_token'] ?? '')),
        'expires_at' => time() + (int)($json['expires_in'] ?? 3600),
        'scope' => (string)($json['scope'] ?? ''),
        'connected_at' => gmdate('c'),
    ]);
    ytSetError($ytDir, null);
    ytLog($ytDir, 'polaczenie', true);
    $back('polaczono');
}

// ===== POZOSTAŁE AKCJE: tylko po zalogowaniu =====
if (empty($_SESSION['authenticated'])) fail(401, 'Wymagane logowanie.');
if ($method !== 'GET' && !hash_equals((string)($_SESSION['csrf'] ?? ''), (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) fail(403, 'Nieprawidłowy token formularza.');

function ytStatus(string $dir): array {
    $config = ytRead($GLOBALS['ytBase'] . '/config.json');
    $tokens = ytRead($dir . '/tokens.json');
    $data = ytRead($dir . '/data.json');
    $meta = ytRead($dir . '/meta.json') ?? [];
    $clientId = (string)($config['client_id'] ?? '');
    return [
        'configured' => $config !== null && $clientId !== '',
        'connected' => $tokens !== null && (!empty($tokens['refresh_token']) || (int)($tokens['expires_at'] ?? 0) > time()),
        'needsReconnect' => !empty($tokens['needs_reconnect']),
        'analyticsGranted' => $tokens !== null && str_contains((string)($tokens['scope'] ?? ''), YT_ANALYTICS_SCOPE),
        'sheetsGranted' => $tokens !== null && str_contains((string)($tokens['scope'] ?? ''), YT_SHEETS_SCOPE),
        // Tylko końcówka identyfikatora — pełnego nie ma po co pokazywać.
        'clientId' => $clientId === '' ? null : '…' . substr(explode('.', $clientId)[0], -8) . '.apps.googleusercontent.com',
        'redirectUri' => (string)($config['redirect_uri'] ?? ytRedirectUri()),
        'connectedAt' => $tokens['connected_at'] ?? null,
        'lastSync' => $data['syncedAt'] ?? null,
        'lastError' => $meta['error'] ?? null,
        'channel' => $data['channel'] ?? null,
    ];
}

if ($action === 'yt_status' && $method === 'GET') respond(ytStatus($ytDir));

if ($action === 'yt_config' && $method === 'POST') {
    $input = body();
    $clientId = trim((string)($input['clientId'] ?? ''));
    $clientSecret = trim((string)($input['clientSecret'] ?? ''));
    if (!preg_match('/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/', $clientId)) fail(400, 'Client ID ma zły format — powinien kończyć się na .apps.googleusercontent.com.');
    if (!preg_match('/^[A-Za-z0-9_\-]{10,120}$/', $clientSecret)) fail(400, 'Client Secret ma zły format.');
    $previous = ytRead($ytBase . '/config.json');
    ytWrite($ytBase . '/config.json', ['client_id' => $clientId, 'client_secret' => $clientSecret, 'redirect_uri' => ytRedirectUri(), 'saved_at' => gmdate('c')]);
    // Nowy klient Google = stare tokeny nie pasują.
    if ($previous && ($previous['client_id'] ?? '') !== $clientId) @unlink($ytDir . '/tokens.json');
    ytLog($ytDir, 'konfiguracja', true);
    respond(ytStatus($ytDir));
}

if ($action === 'yt_connect' && $method === 'POST') {
    $config = ytConfig($ytDir);
    $state = bin2hex(random_bytes(24));
    $states = array_values(array_filter(ytRead($ytBase . '/states.json') ?? [], fn($item) => is_array($item) && (int)($item['expires'] ?? 0) > time()));
    $returnTo = (string)($_SERVER['CONTENT_LENGTH'] ?? '') !== '' ? (string)(body()['back'] ?? '') : '';
    $states[] = ['hash' => hash('sha256', $state), 'expires' => time() + 600, 'back' => in_array($returnTo, ['/ds-pliki', '/klienci'], true) ? $returnTo : YT_PAGE, 'kanal' => $ytKanal];
    ytWrite($ytBase . '/states.json', array_slice($states, -5));
    respond(['url' => YT_AUTH_URL . '?' . http_build_query([
        'client_id' => $config['client_id'], 'redirect_uri' => $config['redirect_uri'], 'response_type' => 'code',
        'scope' => YT_SCOPES, 'access_type' => 'offline', 'prompt' => 'consent', 'include_granted_scopes' => 'true', 'state' => $state,
    ], '', '&', PHP_QUERY_RFC3986)]);
}

if ($action === 'yt_disconnect' && $method === 'POST') {
    $tokens = ytRead($ytDir . '/tokens.json');
    $token = (string)($tokens['refresh_token'] ?? $tokens['access_token'] ?? '');
    if ($token !== '') ytHttp('POST', YT_REVOKE_URL, ['token' => $token]); // najlepiej jak się da; plik i tak znika
    @unlink($ytDir . '/tokens.json');
    ytSetError($ytDir, null);
    ytLog($ytDir, 'rozlaczenie', true);
    respond(ytStatus($ytDir));
}

if ($action === 'yt_data' && $method === 'GET') {
    respond(ytRead($ytDir . '/data.json') ?? ['syncedAt' => null, 'channel' => null, 'videos' => [], 'comments' => []]);
}

if ($action === 'yt_log' && $method === 'GET') respond(['log' => array_reverse(ytRead($ytDir . '/log.json') ?? [])]);

// ===== ARKUSZE GOOGLE (DS → Pliki) =====
// Odczyt karty i zapis pojedynczych komórek przez Google Sheets API, tokenem tego samego połączenia Google.
function ytSheets(string $method, string $url, string $token, ?array $payload = null): array {
    if (!function_exists('curl_init')) fail(503, 'Serwer panelu nie ma curl.');
    $handle = curl_init($url);
    $headers = ['Accept: application/json', 'Authorization: Bearer ' . $token];
    if ($payload !== null) $headers[] = 'Content-Type: application/json';
    curl_setopt_array($handle, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 25, CURLOPT_CONNECTTIMEOUT => 10]);
    if ($payload !== null) curl_setopt($handle, CURLOPT_POSTFIELDS, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $raw = curl_exec($handle);
    $status = (int)curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
    if ($raw === false) fail(502, 'Brak połączenia z Google.');
    $json = json_decode((string)$raw, true);
    if ($status >= 200 && $status < 300) return is_array($json) ? $json : [];
    $reason = ytGoogleError($status, is_array($json) ? $json : null);
    if (stripos($reason, 'has not been used') !== false || stripos($reason, 'is disabled') !== false) fail(409, 'W Google Cloud (ten sam projekt co YouTube) włącz „Google Sheets API” i spróbuj za minutę.');
    if ($status === 403 && stripos($reason, 'insufficient') !== false) fail(409, 'Panel nie ma jeszcze zgody na arkusze — kliknij „Połącz z Google”.');
    if ($status === 403) fail(403, 'Twoje konto Google nie ma dostępu do tego arkusza.');
    if ($status === 404) fail(404, 'Nie znaleziono arkusza — sprawdź link.');
    fail(502, 'Google: ' . $reason);
}
function ytSheetInput(array $input): array {
    $id = (string)($input['id'] ?? ''); $gid = (string)($input['gid'] ?? '0');
    if (!preg_match('/^[A-Za-z0-9_-]{20,160}$/', $id) || !preg_match('/^\d{1,12}$/', $gid)) fail(400, 'Nieprawidłowy link do arkusza.');
    return [$id, $gid];
}
/** Nazwa pliku, wybrana karta (po gid; brak = pierwsza) i lista kart. */
function ytSheetTab(string $token, string $id, string $gid): array {
    $meta = ytSheets('GET', YT_SHEETS_API . rawurlencode($id) . '?fields=' . rawurlencode('properties.title,sheets.properties(sheetId,title)'), $token);
    $tabs = array_map(fn($sheet) => ['gid' => (string)($sheet['properties']['sheetId'] ?? ''), 'title' => (string)($sheet['properties']['title'] ?? '')], $meta['sheets'] ?? []);
    $tab = null;
    foreach ($tabs as $item) if ($item['gid'] === $gid) $tab = $item;
    $tab ??= $tabs[0] ?? null;
    if ($tab === null) fail(404, 'Arkusz nie ma żadnej karty.');
    return [(string)($meta['properties']['title'] ?? ''), $tab, $tabs];
}
function ytSheetRange(string $title, string $cell = ''): string { return "'" . str_replace("'", "''", $title) . "'" . ($cell !== '' ? '!' . $cell : ''); }
function ytSheetColumn(int $index): string { $name = ''; for ($n = $index + 1; $n > 0; $n = intdiv($n - 1, 26)) $name = chr(65 + ($n - 1) % 26) . $name; return $name; }
function ytSheetCells(array $row): array { return array_map(fn($cell) => mb_substr((string)$cell, 0, 50000), array_slice(array_values($row), 0, 200)); }

if ($action === 'yt_sheet_get' && $method === 'GET') {
    [$id, $gid] = ytSheetInput($_GET);
    $token = ytAccessToken($ytDir, ytConfig($ytDir));
    [$title, $tab, $tabs] = ytSheetTab($token, $id, $gid);
    $values = ytSheets('GET', YT_SHEETS_API . rawurlencode($id) . '/values/' . rawurlencode(ytSheetRange($tab['title'])) . '?valueRenderOption=FORMATTED_VALUE', $token);
    respond(['title' => $title, 'tab' => $tab, 'tabs' => $tabs, 'values' => $values['values'] ?? [], 'fetchedAt' => date(DATE_ATOM)]);
}
if ($action === 'yt_sheet_set' && $method === 'POST') {
    $input = body(); [$id, $gid] = ytSheetInput($input);
    $row = (int)($input['row'] ?? -1); $col = (int)($input['col'] ?? -1);
    if ($row < 0 || $row > 100000 || $col < 0 || $col > 500) fail(400, 'Nieprawidłowa komórka.');
    $token = ytAccessToken($ytDir, ytConfig($ytDir));
    [, $tab] = ytSheetTab($token, $id, $gid);
    $range = ytSheetRange($tab['title'], ytSheetColumn($col) . ($row + 1));
    // „bool” = pole wyboru: zapis jako prawdziwa wartość tak/nie (RAW), bo w polskim arkuszu tekst „TRUE” nie jest polem wyboru.
    $bool = array_key_exists('bool', $input) ? (bool)$input['bool'] : null;
    ytSheets('PUT', YT_SHEETS_API . rawurlencode($id) . '/values/' . rawurlencode($range) . '?valueInputOption=' . ($bool === null ? 'USER_ENTERED' : 'RAW'), $token, ['range' => $range, 'majorDimension' => 'ROWS', 'values' => [$bool === null ? ytSheetCells([$input['value'] ?? '']) : [$bool]]]);
    respond(['ok' => true]);
}
if ($action === 'yt_sheet_append' && $method === 'POST') {
    $input = body(); [$id, $gid] = ytSheetInput($input);
    $cells = ytSheetCells(is_array($input['values'] ?? null) ? $input['values'] : []);
    if (!array_filter($cells, fn($cell) => trim($cell) !== '')) fail(400, 'Pusty wiersz.');
    $token = ytAccessToken($ytDir, ytConfig($ytDir));
    [, $tab] = ytSheetTab($token, $id, $gid);
    ytSheets('POST', YT_SHEETS_API . rawurlencode($id) . '/values/' . rawurlencode(ytSheetRange($tab['title'])) . ':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS', $token, ['values' => [$cells]]);
    respond(['ok' => true]);
}

// ===== SYNCHRONIZACJA =====
function ytGet(string $token, string $path, array $query): array {
    [$status, $json] = ytHttp('GET', YT_DATA_API . $path . '?' . http_build_query($query), null, $token);
    if ($status !== 200 || $json === null) throw new RuntimeException(ytGoogleError($status, $json));
    return $json;
}
function ytDuration(string $iso): int {
    if (!preg_match('/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/', $iso, $m)) return 0;
    return ((int)($m[1] ?? 0)) * 86400 + ((int)($m[2] ?? 0)) * 3600 + ((int)($m[3] ?? 0)) * 60 + (int)($m[4] ?? 0);
}
/** Wyniki filmu z YouTube Analytics za pierwsze $days dni od publikacji. */
function ytWindow(string $token, string $videoId, string $publishedAt, int $days): ?array {
    $start = substr($publishedAt, 0, 10);
    $startTs = strtotime($start . ' 00:00:00 UTC');
    // Analytics ma kilkudniowe opóźnienie — liczymy tylko do przedwczoraj.
    $latestTs = strtotime(gmdate('Y-m-d') . ' 00:00:00 UTC') - 2 * 86400;
    if ($startTs === false || $latestTs < $startTs) return null;
    $wantedEndTs = $startTs + ($days - 1) * 86400;
    $end = gmdate('Y-m-d', min($wantedEndTs, $latestTs));
    [$status, $json] = ytHttp('GET', YT_ANALYTICS_API . '?' . http_build_query([
        'ids' => 'channel==MINE', 'startDate' => $start, 'endDate' => $end,
        'metrics' => 'views,estimatedMinutesWatched,averageViewDuration,likes,comments,subscribersGained',
        'filters' => 'video==' . $videoId,
    ]), null, $token);
    if ($status !== 200 || $json === null) throw new RuntimeException(ytGoogleError($status, $json));
    $names = array_map(fn($header) => (string)($header['name'] ?? ''), $json['columnHeaders'] ?? []);
    $row = $json['rows'][0] ?? [];
    $value = static function (string $name) use ($names, $row): float {
        $index = array_search($name, $names, true);
        return $index === false ? 0.0 : (float)($row[$index] ?? 0);
    };
    return [
        'until' => $end, 'complete' => $wantedEndTs <= $latestTs,
        'views' => (int)$value('views'), 'minutesWatched' => (int)$value('estimatedMinutesWatched'),
        'averageViewDuration' => (int)$value('averageViewDuration'), 'likes' => (int)$value('likes'),
        'comments' => (int)$value('comments'), 'subscribersGained' => (int)$value('subscribersGained'),
    ];
}

if ($action === 'yt_sync' && $method === 'POST') {
    @set_time_limit(90);
    $config = ytConfig($ytDir);
    $token = ytAccessToken($ytDir, $config);
    $previous = ytRead($ytDir . '/data.json') ?? [];
    $oldVideos = [];
    foreach ($previous['videos'] ?? [] as $video) if (is_array($video) && isset($video['id'])) $oldVideos[(string)$video['id']] = $video;
    try {
        $channels = ytGet($token, 'channels', ['part' => 'snippet,statistics,contentDetails', 'mine' => 'true']);
        $item = $channels['items'][0] ?? null;
        if (!$item) throw new RuntimeException('Na tym koncie Google nie ma kanału YouTube. Połącz konto, na którym jest kanał.');
        $channelId = (string)$item['id'];
        $statistics = $item['statistics'] ?? [];
        $channel = [
            'id' => $channelId, 'title' => (string)($item['snippet']['title'] ?? ''),
            'thumbnail' => (string)($item['snippet']['thumbnails']['default']['url'] ?? ''),
            'subscribers' => !empty($statistics['hiddenSubscriberCount']) ? null : (int)($statistics['subscriberCount'] ?? 0),
            'views' => (int)($statistics['viewCount'] ?? 0), 'videos' => (int)($statistics['videoCount'] ?? 0),
            'url' => 'https://www.youtube.com/channel/' . $channelId,
        ];

        // Filmy z listy „przesłane” (do 200 najnowszych).
        $ids = [];
        $uploads = (string)($item['contentDetails']['relatedPlaylists']['uploads'] ?? '');
        $pageToken = '';
        for ($page = 0; $uploads !== '' && $page < 4; $page++) {
            $list = ytGet($token, 'playlistItems', array_filter(['part' => 'contentDetails', 'playlistId' => $uploads, 'maxResults' => '50', 'pageToken' => $pageToken]));
            foreach ($list['items'] ?? [] as $entry) if (!empty($entry['contentDetails']['videoId'])) $ids[] = (string)$entry['contentDetails']['videoId'];
            $pageToken = (string)($list['nextPageToken'] ?? '');
            if ($pageToken === '') break;
        }
        $videos = [];
        foreach (array_chunk($ids, 50) as $chunk) {
            $details = ytGet($token, 'videos', ['part' => 'snippet,statistics,contentDetails,status', 'id' => implode(',', $chunk), 'maxResults' => '50']);
            foreach ($details['items'] ?? [] as $video) {
                $id = (string)$video['id'];
                $videos[] = [
                    'id' => $id, 'title' => (string)($video['snippet']['title'] ?? ''),
                    'publishedAt' => (string)($video['snippet']['publishedAt'] ?? ''),
                    'thumbnail' => (string)($video['snippet']['thumbnails']['medium']['url'] ?? $video['snippet']['thumbnails']['default']['url'] ?? ''),
                    'duration' => ytDuration((string)($video['contentDetails']['duration'] ?? '')),
                    'privacy' => (string)($video['status']['privacyStatus'] ?? ''),
                    'publishAt' => $video['status']['publishAt'] ?? null,
                    'views' => (int)($video['statistics']['viewCount'] ?? 0), 'likes' => (int)($video['statistics']['likeCount'] ?? 0),
                    'comments' => (int)($video['statistics']['commentCount'] ?? 0),
                    'url' => 'https://www.youtube.com/watch?v=' . $id,
                    'w7' => $oldVideos[$id]['w7'] ?? null, 'w28' => $oldVideos[$id]['w28'] ?? null,
                ];
            }
        }
        usort($videos, fn($a, $b) => strcmp($b['publishedAt'], $a['publishedAt']));
    } catch (RuntimeException $error) {
        ytSetError($ytDir, 'Synchronizacja: ' . $error->getMessage());
        ytLog($ytDir, 'synchronizacja', false, $error->getMessage());
        fail(502, 'YouTube: ' . $error->getMessage());
    }

    // Wyniki po 7 i 28 dniach (YouTube Analytics). Błąd tutaj nie przekreśla reszty —
    // np. gdy Analytics API nie jest włączone w Google Cloud.
    $analyticsError = null;
    $windowCount = 0;
    foreach ($videos as &$video) {
        if ($analyticsError !== null || $windowCount >= 60 || $video['publishedAt'] === '' || $video['privacy'] === 'private') continue;
        if (strtotime($video['publishedAt']) < time() - 120 * 86400) continue;
        try {
            foreach (['w7' => 7, 'w28' => 28] as $field => $days) {
                if (!empty($video[$field]['complete'])) continue;
                $video[$field] = ytWindow($token, $video['id'], $video['publishedAt'], $days);
                $windowCount++;
            }
        } catch (RuntimeException $error) {
            $analyticsError = $error->getMessage();
        }
    }
    unset($video);

    // Najnowsze komentarze pod filmami kanału.
    $comments = [];
    $commentsError = null;
    try {
        $threads = ytGet($token, 'commentThreads', ['part' => 'snippet', 'allThreadsRelatedToChannelId' => $channelId, 'maxResults' => '50', 'order' => 'time', 'textFormat' => 'plainText']);
        $titles = array_column($videos, 'title', 'id');
        foreach ($threads['items'] ?? [] as $thread) {
            $top = $thread['snippet']['topLevelComment']['snippet'] ?? [];
            $videoId = (string)($thread['snippet']['videoId'] ?? $top['videoId'] ?? '');
            $comments[] = [
                'id' => (string)($thread['id'] ?? ''), 'videoId' => $videoId, 'videoTitle' => (string)($titles[$videoId] ?? ''),
                'author' => (string)($top['authorDisplayName'] ?? ''), 'text' => mb_substr((string)($top['textDisplay'] ?? ''), 0, 1000),
                'publishedAt' => (string)($top['publishedAt'] ?? ''), 'likes' => (int)($top['likeCount'] ?? 0),
                'replies' => (int)($thread['snippet']['totalReplyCount'] ?? 0),
                'url' => 'https://www.youtube.com/watch?v=' . $videoId . '&lc=' . rawurlencode((string)($thread['id'] ?? '')),
            ];
        }
    } catch (RuntimeException $error) {
        $commentsError = $error->getMessage();
    }

    $data = [
        'syncedAt' => gmdate('c'), 'channel' => $channel, 'videos' => $videos, 'comments' => $comments,
        'analyticsError' => $analyticsError, 'commentsError' => $commentsError,
    ];
    ytWrite($ytDir . '/data.json', $data);
    ytSetError($ytDir, null);
    ytLog($ytDir, 'synchronizacja', true, count($videos) . ' filmów, ' . count($comments) . ' komentarzy' . ($analyticsError ? '; Analytics: ' . $analyticsError : ''));
    respond(['ok' => true, 'syncedAt' => $data['syncedAt'], 'videos' => count($videos), 'comments' => count($comments), 'analyticsError' => $analyticsError, 'commentsError' => $commentsError]);
}

fail(404, 'Nieznana operacja YouTube.');
