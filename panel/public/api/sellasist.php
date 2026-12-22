<?php
declare(strict_types=1);

// DOS OS · Sellasist — zamówienia do liczenia stanów magazynu (Firma → Remanenty „na żywo”).
//
// Zamówienia z Sellasist czyta przepływ n8n (n8n/firma-magazyn-sellasist.json) i przysyła je tutaj.
// Panel sam z Sellasist się nie łączy. Włączany z index.php dla akcji „sa_*”.
//
// Dwa rodzaje akcji:
// - dla n8n (bez sesji, nagłówek X-Panel-Token): sa_window — jaki zakres dat pobrać, sa_ingest — paczka zamówień;
// - dla panelu (po zalogowaniu): sa_status, sa_orders, sa_token (nowy klucz dla n8n), sa_hook (adres webhooka n8n),
//   sa_trigger („Odśwież teraz” — panel woła webhook n8n, a n8n odsyła zamówienia jak przy harmonogramie).
//
// Klucz dla n8n i adres webhooka leżą WYŁĄCZNIE w <dane>/sellasist/config.json. Zapisujemy z zamówienia tylko numer,
// datę, status, kanał, płatność i pozycje (SKU, nazwa, ilość). Bez danych klienta — adresu, e-maila, telefonu.

if (!isset($privateDir, $action, $method) || !is_string($privateDir)) { http_response_code(404); exit; }

const SA_EVERY = 15;          // n8n odpala się co 15 minut (cron */15 w przepływie) — panel liczy z tego licznik
const SA_RECENT_DAYS = 7;     // co przebieg n8n odświeża ostatnie 7 dni (zmiany statusów: opłacone, anulowane)
const SA_MAX_DAYS = 45;       // najdalej wstecz, gdy trzeba dociągnąć zamówienia od początku remanentu
const SA_MAX_ORDERS = 40000;
const SA_MAX_BODY = 16_000_000;

$saDir = $privateDir . '/sellasist';
if (!is_dir($saDir) && !mkdir($saDir, 0700, true) && !is_dir($saDir)) fail(503, 'Nie można przygotować katalogu Sellasist.');

function saRead(string $file): ?array {
    if (!is_file($file)) return null;
    $value = json_decode((string)file_get_contents($file), true);
    return is_array($value) ? $value : null;
}
function saWrite(string $file, array $value): void {
    $temp = tempnam(dirname($file), 'sa-');
    $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($temp === false || $json === false || file_put_contents($temp, $json, LOCK_EX) === false || !rename($temp, $file)) fail(503, 'Nie można zapisać danych Sellasist.');
    @chmod($file, 0600);
}
function saLog(string $dir, string $what, bool $ok, string $detail = ''): void {
    $log = saRead($dir . '/log.json') ?? [];
    $log[] = ['at' => gmdate('c'), 'what' => $what, 'ok' => $ok, 'detail' => mb_substr($detail, 0, 300)];
    saWrite($dir . '/log.json', array_slice($log, -50));
}
function saMeta(string $dir, array $change): array {
    $meta = array_merge(saRead($dir . '/meta.json') ?? [], $change);
    saWrite($dir . '/meta.json', $meta);
    return $meta;
}
function saText(mixed $value, int $max = 120): string {
    return is_scalar($value) ? mb_substr(trim((string)$value), 0, $max) : '';
}
/** Data w formacie Sellasist: „RRRR-MM-DD GG:MM:SS” (czas polski, tak jak w zamówieniach). */
function saDate(mixed $value): ?string {
    $text = is_string($value) ? trim($value) : '';
    if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/', $text)) $text .= ':00';
    return preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $text) ? $text : null;
}
function saNow(string $shift = 'now'): string {
    return (new DateTimeImmutable($shift, new DateTimeZone('Europe/Warsaw')))->format('Y-m-d H:i:s');
}
/** Zamówienie bez danych klienta: tylko to, czego trzeba do stanów. */
function saCompact(array $order): ?array {
    $id = (int)($order['id'] ?? 0);
    if ($id <= 0) return null;
    $lines = [];
    foreach (is_array($order['carts'] ?? null) ? $order['carts'] : [] as $cart) {
        if (!is_array($cart)) continue;
        $quantity = (float)($cart['quantity'] ?? 0);
        $lines[] = array_filter([
            'sku' => saText($cart['symbol'] ?? ''), 'cat' => saText($cart['catalog_number'] ?? ''), 'ean' => saText($cart['ean'] ?? '', 20),
            'offer' => saText($cart['external_offer_id'] ?? '', 60), 'pid' => (int)($cart['product_id'] ?? 0), 'vid' => (int)($cart['variant_id'] ?? 0),
            'name' => saText($cart['name'] ?? '', 160),
        ], fn($value) => $value !== '' && $value !== 0) + ['qty' => floor($quantity) === $quantity ? (int)$quantity : $quantity];
    }
    $status = $order['status'] ?? null;
    return array_filter([
        'id' => $id, 'date' => saText($order['date'] ?? '', 19),
        'status' => (int)(is_array($status) ? ($status['id'] ?? 0) : $status), 'statusName' => is_array($status) ? saText($status['name'] ?? '', 80) : '',
        'source' => strtolower(saText($order['source'] ?? '', 30)), 'account' => saText($order['creator'] ?? '', 80),
        'payment' => is_array($order['payment'] ?? null) ? saText($order['payment']['status'] ?? '', 20) : '',
    ], fn($value) => $value !== '') + ['lines' => $lines];
}
/** Najwcześniejszy początek remanentu liczonego na żywo (zakładka Remanenty, klucz „firma:remanenty”). */
function saSince(string $privateDir): ?string {
    $list = json_decode((string)@file_get_contents($privateDir . '/data/' . hash('sha256', 'firma:remanenty') . '.json'), true);
    $since = null;
    foreach (is_array($list) ? $list : [] as $item) {
        $value = is_array($item) ? saDate($item['live']['since'] ?? null) : null;
        if ($value && ($since === null || $value < $since)) $since = $value;
    }
    return $since;
}
/** Zakres dat dla następnego przebiegu n8n. */
function saWindow(string $privateDir, ?array $coverage): array {
    $since = saSince($privateDir);
    $recent = saNow('-' . SA_RECENT_DAYS . ' days');
    $oldest = saNow('-' . SA_MAX_DAYS . ' days');
    $start = $since ?? $recent;
    // Panel nie ma jeszcze zamówień od początku remanentu → dociągamy od niego (najdalej 45 dni). Potem już tylko ostatni tydzień.
    $from = !$coverage || $coverage['from'] > $start ? max($start, $oldest) : max($start, $recent);
    return ['from' => $from, 'to' => saNow('+1 hour'), 'since' => $since, 'every' => SA_EVERY];
}
function saStatus(string $dir, string $privateDir): array {
    $config = saRead($dir . '/config.json') ?? [];
    $meta = saRead($dir . '/meta.json') ?? [];
    $store = saRead($dir . '/orders.json') ?? [];
    $hook = (string)($config['hook'] ?? '');
    return [
        'connected' => !empty($config['token']),
        'tokenCreated' => $config['token_created'] ?? null,
        'hookHost' => $hook !== '' ? (string)parse_url($hook, PHP_URL_HOST) : '',
        'every' => SA_EVERY,
        'lastIngest' => $meta['lastIngest'] ?? null,
        'triggeredAt' => $meta['triggeredAt'] ?? null,
        'syncedAt' => $store['syncedAt'] ?? null,
        'coverage' => $store['coverage'] ?? null,
        'since' => saSince($privateDir),
        'orders' => count($store['orders'] ?? []),
        'statuses' => $meta['statuses'] ?? [],
        'lastError' => $meta['error'] ?? null,
        'log' => array_reverse(array_slice(saRead($dir . '/log.json') ?? [], -10)),
    ];
}

// ---- Akcje dla n8n: bez sesji, klucz w nagłówku X-Panel-Token ----
if (in_array($action, ['sa_window', 'sa_ingest'], true)) {
    $config = saRead($saDir . '/config.json') ?? [];
    $given = (string)($_SERVER['HTTP_X_PANEL_TOKEN'] ?? '');
    $ok = !empty($config['token']) && $given !== '' && hash_equals((string)$config['token'], $given);
    limit($saDir . '/token-limit.json', $ok ? false : true);
    if (!$ok) fail(401, 'Zły klucz panelu (X-Panel-Token).');
    $store = saRead($saDir . '/orders.json') ?? [];

    if ($action === 'sa_window' && $method === 'GET') respond(saWindow($privateDir, $store['coverage'] ?? null));

    if ($action === 'sa_ingest' && $method === 'POST') {
        $raw = file_get_contents('php://input', false, null, 0, SA_MAX_BODY + 1);
        if ($raw === false || strlen($raw) > SA_MAX_BODY) fail(413, 'Paczka zamówień jest za duża — zmniejsz okno dat.');
        $input = json_decode($raw, true);
        if (!is_array($input) || !is_array($input['orders'] ?? null)) fail(400, 'Brak listy zamówień.');
        $from = saDate($input['from'] ?? null);
        $to = saDate($input['to'] ?? null);
        if (!$from || !$to || $from >= $to) fail(400, 'Nieprawidłowy zakres dat.');
        if (strtotime($to) - strtotime($from) > (SA_MAX_DAYS + 2) * 86400) fail(400, 'Za długi zakres dat.');
        $trigger = in_array($input['trigger'] ?? '', ['harmonogram', 'panel', 'ręcznie'], true) ? $input['trigger'] : 'n8n';

        $lock = fopen($saDir . '/orders.lock', 'c');
        if (!$lock || !flock($lock, LOCK_EX)) fail(503, 'Nie można zablokować zapisu zamówień.');
        @chmod($saDir . '/orders.lock', 0600);
        $store = saRead($saDir . '/orders.json') ?? [];
        $orders = $store['orders'] ?? [];
        $seen = [];
        foreach ($input['orders'] as $row) {
            $order = is_array($row) ? saCompact($row) : null;
            if (!$order) continue;
            $orders[$order['id']] = $order;
            $seen[$order['id']] = true;
        }
        // n8n wysyła paczkę tylko wtedy, gdy doszły wszystkie strony z Sellasist, więc zamówienie z tego zakresu,
        // którego w niej nie ma, zniknęło z Sellasist (usunięte, scalone). Oznaczamy je zamiast kasować. Brzegi pomijamy.
        $gone = 0;
        foreach ($orders as $id => $order) {
            $date = (string)($order['date'] ?? '');
            if ($date > $from && $date < $to && !isset($seen[$id]) && empty($order['gone'])) { $orders[$id]['gone'] = true; $gone++; }
        }
        // Pokryty zakres: paczka styka się z poprzednią → łączymy; przerwa → liczymy od nowa.
        $coverage = $store['coverage'] ?? null;
        $coverage = is_array($coverage) && $to >= $coverage['from'] && $from <= $coverage['to']
            ? ['from' => min($from, $coverage['from']), 'to' => max($to, $coverage['to'])]
            : ['from' => $from, 'to' => $to];
        // Starsze niż najwcześniejszy remanent na żywo (minus dzień zapasu) nie są potrzebne. Po przycięciu
        // zakres pokryty też się skraca — inaczej n8n nie dociągnąłby ich dla wcześniejszego remanentu.
        $since = saSince($privateDir);
        $edge = $since ? date('Y-m-d H:i:s', strtotime($since) - 86400) : '';
        if (count($orders) > SA_MAX_ORDERS) {
            uasort($orders, fn($a, $b) => strcmp((string)($b['date'] ?? ''), (string)($a['date'] ?? '')));
            $orders = array_slice($orders, 0, SA_MAX_ORDERS, true);
            $edge = max($edge, (string)(end($orders)['date'] ?? ''));
        }
        if ($edge !== '') {
            $orders = array_filter($orders, fn($order) => (string)($order['date'] ?? '') >= $edge);
            $coverage['from'] = max($coverage['from'], $edge);
            if ($coverage['from'] >= $coverage['to']) $coverage = null;
        }
        $syncedAt = gmdate('c');
        saWrite($saDir . '/orders.json', ['orders' => $orders, 'coverage' => $coverage, 'syncedAt' => $syncedAt]);
        flock($lock, LOCK_UN);
        fclose($lock);

        $statuses = [];
        foreach (is_array($input['statuses'] ?? null) ? $input['statuses'] : [] as $row) {
            if (is_array($row) && (int)($row['id'] ?? 0) > 0) $statuses[] = ['id' => (int)$row['id'], 'name' => saText($row['name'] ?? '', 80)];
        }
        $meta = saRead($saDir . '/meta.json') ?? [];
        saMeta($saDir, ['lastIngest' => ['at' => $syncedAt, 'from' => $from, 'to' => $to, 'count' => count($seen), 'trigger' => $trigger], 'statuses' => $statuses ?: ($meta['statuses'] ?? []), 'error' => null]);
        saLog($saDir, 'n8n (' . $trigger . ')', true, substr($from, 0, 16) . ' – ' . substr($to, 0, 16) . ': ' . count($seen) . ' zamówień' . ($gone ? ', zniknęło ' . $gone : ''));
        respond(['ok' => true, 'received' => count($seen), 'gone' => $gone, 'coverage' => $coverage]);
    }
    fail(405, 'Nieprawidłowa metoda.');
}

// ---- Akcje dla panelu: po zalogowaniu ----
if (empty($_SESSION['authenticated'])) fail(401, 'Wymagane logowanie.');
if ($method !== 'GET' && !hash_equals((string)($_SESSION['csrf'] ?? ''), (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) fail(403, 'Nieprawidłowy token formularza.');

if ($action === 'sa_status' && $method === 'GET') respond(saStatus($saDir, $privateDir));

if ($action === 'sa_orders' && $method === 'GET') {
    $from = saDate($_GET['from'] ?? null) ?? '0000-00-00 00:00:00';
    $store = saRead($saDir . '/orders.json') ?? [];
    $orders = array_values(array_filter($store['orders'] ?? [], fn($order) => is_array($order) && (string)($order['date'] ?? '') >= $from));
    usort($orders, fn($a, $b) => strcmp((string)$b['date'], (string)$a['date']));
    respond(['orders' => $orders, 'coverage' => $store['coverage'] ?? null, 'syncedAt' => $store['syncedAt'] ?? null]);
}

// Nowy klucz dla n8n. Pokazujemy go tylko raz; poprzedni przestaje działać.
if ($action === 'sa_token' && $method === 'POST') {
    $token = bin2hex(random_bytes(24));
    $config = saRead($saDir . '/config.json') ?? [];
    unset($config['api_key'], $config['account'], $config['saved_at']); // klucz Sellasist z pierwszej wersji — już niepotrzebny
    saWrite($saDir . '/config.json', ['token' => $token, 'token_created' => gmdate('c')] + $config);
    saLog($saDir, 'klucz n8n', true, 'nowy klucz');
    respond(['token' => $token] + saStatus($saDir, $privateDir));
}

// Adres webhooka n8n („Production URL” z węzła „Odśwież z panelu”). Pusty = usuń.
if ($action === 'sa_hook' && $method === 'POST') {
    $url = trim((string)(body()['url'] ?? ''));
    $config = saRead($saDir . '/config.json') ?? [];
    if ($url === '') unset($config['hook']);
    else {
        if (!filter_var($url, FILTER_VALIDATE_URL) || strtolower((string)parse_url($url, PHP_URL_SCHEME)) !== 'https') fail(400, 'Wklej pełny adres https:// z węzła „Odśwież z panelu” (Production URL).');
        if (!previewAddressAllowed($url)) fail(400, 'Ten adres nie prowadzi do publicznego serwera n8n.');
        $config['hook'] = $url;
    }
    saWrite($saDir . '/config.json', $config);
    saLog($saDir, 'webhook n8n', true, $url === '' ? 'usunięty' : (string)parse_url($url, PHP_URL_HOST));
    respond(saStatus($saDir, $privateDir));
}

// „Odśwież teraz”: panel woła webhook n8n z tym samym kluczem; n8n odpowiada od razu, a zamówienia przysyła po chwili.
if ($action === 'sa_trigger' && $method === 'POST') {
    $config = saRead($saDir . '/config.json') ?? [];
    $hook = (string)($config['hook'] ?? '');
    if ($hook === '' || empty($config['token'])) fail(409, 'Najpierw połącz n8n: klucz i adres webhooka (na dole „Połączenie z n8n”).');
    $headers = ['Content-Type: application/json', 'X-Panel-Token: ' . $config['token']];
    $body = json_encode(['from' => 'panel', 'at' => gmdate('c')]);
    if (function_exists('curl_init')) {
        $handle = curl_init($hook);
        curl_setopt_array($handle, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_FOLLOWLOCATION => false]);
        $answer = curl_exec($handle);
        $status = $answer === false ? 0 : (int)curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
    } else {
        $answer = @file_get_contents($hook, false, stream_context_create(['http' => ['method' => 'POST', 'header' => implode("\r\n", $headers), 'content' => $body, 'timeout' => 15, 'ignore_errors' => true, 'follow_location' => 0]]));
        $lines = function_exists('http_get_last_response_headers') ? (http_get_last_response_headers() ?? []) : ($http_response_header ?? []);
        $status = 0;
        foreach ($lines as $line) if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $match)) $status = (int)$match[1];
    }
    if ($status < 200 || $status >= 300) {
        $message = match (true) {
            $status === 0 => 'Brak połączenia z n8n.',
            $status === 404 => 'n8n nie zna tego webhooka — czy przepływ jest włączony (Active) i adres to „Production URL”?',
            $status === 401 || $status === 403 => 'n8n odrzucił klucz — w węźle „Odśwież z panelu” wybierz poświadczenie z kluczem panelu.',
            default => 'n8n odpowiedział błędem ' . $status . '.',
        };
        saMeta($saDir, ['error' => ['at' => gmdate('c'), 'message' => $message]]);
        saLog($saDir, 'odśwież teraz', false, $message);
        fail(502, $message);
    }
    saMeta($saDir, ['triggeredAt' => gmdate('c'), 'error' => null]);
    saLog($saDir, 'odśwież teraz', true, 'n8n uruchomiony');
    respond(saStatus($saDir, $privateDir));
}

fail(404, 'Nieznana operacja Sellasist.');
