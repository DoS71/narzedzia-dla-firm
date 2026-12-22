<?php
declare(strict_types=1);

// Remanent — jeden dziennik ruchów magazynu, a panele (osoba od zakupów, Hala 1, Admin) to tylko widoki.
//
// Stan produktu = suma jego ruchów od daty startu (remanent początkowy). Ruchy:
// sprzedaż i zwroty (przysyła n8n), dostawa (przyjęcie na Hali 1), strata, korekta po remanencie.
// Dane leżą w ukrytym katalogu .remament-private (z internetu zablokowany przez .htaccess).

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
date_default_timezone_set('Europe/Warsaw');

const COOKIE = 'REMANENT_SESJA';
const SESJA_DNI = 30;
const ROLE = ['admin' => 'Admin', 'zakupy' => 'Zakupy', 'hala1' => 'Hala 1', 'produkcja' => 'Produkcja', 'hala2' => 'Hala 2', 'pracownik' => 'Inna osoba'];
// Funkcje panelu, które admin rozdaje w zakładce „Dostępy”. Nowa funkcja = nowy wpis tu i w src/api.ts (FUNKCJE).
const FUNKCJE = ['zamow', 'droga', 'przyjete', 'stany', 'strata', 'przyjecie', 'remanent', 'dziennik',
    'produkcja-plan', 'produkcja-zrobione', 'produkcja-tektura', 'hala2-przyjecie', 'hala2-palety', 'hala2-stany', 'produkty', 'powiazania'];
// Startowy zestaw dostępów dla nowego konta danej roli (potem admin zmienia go dowolnie).
const PRESETY = ['zakupy' => ['zamow', 'droga', 'przyjete', 'stany'], 'hala1' => ['przyjecie'],
    'produkcja' => ['produkcja-plan', 'produkcja-zrobione', 'produkcja-tektura'], 'hala2' => ['hala2-przyjecie', 'hala2-palety', 'hala2-stany'], 'pracownik' => []];
const MAX_BODY = 12_000_000;

function fail(int $code, string $message): never {
    http_response_code($code);
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}
function ok(array $payload = []): never {
    echo json_encode($payload + ['ok' => true], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

$lokalnie = PHP_SAPI === 'cli-server';
$https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
if (!$https && !$lokalnie) fail(403, 'Wymagane bezpieczne połączenie HTTPS.');

// ---------- Katalog danych ----------
$DIR = getenv('REMANENT_DATA_DIR') ?: dirname(__DIR__) . '/.remament-private';
if (!is_dir($DIR) && !@mkdir($DIR, 0700, true) && !is_dir($DIR)) fail(503, 'Nie można przygotować katalogu danych.');
if (!is_file($DIR . '/.htaccess')) @file_put_contents($DIR . '/.htaccess', "Require all denied\n");
if (!is_file($DIR . '/index.html')) @file_put_contents($DIR . '/index.html', '');

// Jedna blokada na całe żądanie: zapisy idą po kolei, odczyty widzą spójne dane.
$method = (string)($_SERVER['REQUEST_METHOD'] ?? 'GET');
$blokada = fopen($DIR . '/.lock', 'c');
if (!$blokada || !flock($blokada, $method === 'GET' ? LOCK_SH : LOCK_EX)) fail(503, 'Serwer zajęty, spróbuj za chwilę.');

function plik(string $nazwa): string { global $DIR; return $DIR . '/' . $nazwa . '.json'; }
function czytaj(string $nazwa, array $domyslnie = []): array {
    $f = plik($nazwa);
    if (!is_file($f)) return $domyslnie;
    $v = json_decode((string)file_get_contents($f), true);
    return is_array($v) ? $v : $domyslnie;
}
function zapisz(string $nazwa, array $wartosc): void {
    global $DIR;
    $tmp = tempnam($DIR, 'zap-');
    $json = json_encode($wartosc, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($tmp === false || $json === false || file_put_contents($tmp, $json) === false || !rename($tmp, plik($nazwa))) fail(503, 'Nie można zapisać danych.');
    @chmod(plik($nazwa), 0600);
}
function body(): array {
    $raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
    if ($raw === false || strlen($raw) > MAX_BODY) fail(413, 'Dane są zbyt duże.');
    $v = json_decode($raw, true);
    if (!is_array($v)) fail(400, 'Nieprawidłowe dane.');
    return $v;
}
function teraz(): string { return date('Y-m-d H:i:s'); }
function tekst(mixed $v, int $max = 200): string { return is_scalar($v) ? mb_substr(trim((string)$v), 0, $max) : ''; }
function liczba(mixed $v): float {
    if (is_int($v) || is_float($v)) return (float)$v;
    $t = str_replace([' ', "\u{00A0}", ','], ['', '', '.'], tekst($v, 40));
    return is_numeric($t) ? (float)$t : 0.0;
}
function calk(mixed $v): int { return (int)round(liczba($v)); }
/** Data z arkusza / n8n → „RRRR-MM-DD GG:MM:SS”. */
function data(mixed $v): ?string {
    $t = tekst($v, 30);
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $t)) return $t . ' 00:00:00';
    if (preg_match('/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}$/', $t)) return str_replace('T', ' ', $t) . ':00';
    if (preg_match('/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/', $t)) return str_replace('T', ' ', substr($t, 0, 19));
    if (preg_match('/^(\d{2})\.(\d{2})\.(\d{4})(?: (\d{2}):(\d{2}))?/', $t, $m)) return "$m[3]-$m[2]-$m[1] " . ($m[4] ?? '00') . ':' . ($m[5] ?? '00') . ':00';
    return null;
}
function klucz(string $sku): string { return mb_strtolower(trim($sku)); }

// ---------- Ustawienia ----------
function ustawienia(): array {
    $u = czytaj('ustawienia');
    // Stara lista pomijanych miała „zwrot” — teraz zwroty mają własną listę (towar wraca na stan).
    if (($u['statusyPomijane'] ?? '') === 'anul, nieopł, zwrot, usuni, odrzuc, duplikat, scalon') $u['statusyPomijane'] = 'anul, nieopł, usuni, odrzuc, duplikat, scalon';
    return $u + [
        'progCzerwony' => 0.2, 'progPomaranczowy' => 0.45, 'progNiebieski' => 0.7,
        'tygodnie' => 5, 'dniDostawy' => 4, 'dataStartu' => '', 'tokenHash' => '', 'ostatniSync' => '', 'syncOpis' => '',
        // Dostawcy, u których zamawiamy: mail do zamówień i czas dostawy (dni) — liczy się do 100%.
        'dostawcy' => array_map(fn($n) => ['nazwa' => $n, 'email' => 'zakupy@twojafirma.pl', 'dni' => 4], ['Dostawca A', 'Dostawca B', 'Dostawca C']),
        'statusyPomijane' => 'anul, nieopł, usuni, odrzuc, duplikat, scalon',
        // Zwroty, przy których towar wraca do nas → oddajemy na stan. Zwrot Amazon bez odesłania kartonów NIE wpisujemy tu.
        'statusyZwrot' => 'zwrot z naszej przyczyny, zwrot z przyczyny kupującego, zwrot z przyczyny przewoźnika',
        // Stan zmniejsza się dopiero, gdy zamówienie dostanie jeden z tych statusów (fragmenty nazw).
        'statusyWyslane' => 'wysłan, wyslan, zrealizowan, dostarczon, odebran, zakończon, zakonczon',
        'saStatusy' => [],
        'saPobranoDo' => '', 'saSync' => '', 'saOpis' => '',
    ];
}
/** Dostawca po nazwie (bez wielkości liter) → [nazwa, email, dni]. */
function dostawcyMapa(array $u): array {
    $m = [];
    foreach ($u['dostawcy'] as $d) $m[mb_strtolower($d['nazwa'])] = $d;
    return $m;
}
function ustawieniaJawne(array $u): array {
    return ['progCzerwony' => $u['progCzerwony'], 'progPomaranczowy' => $u['progPomaranczowy'], 'progNiebieski' => $u['progNiebieski'],
        'tygodnie' => $u['tygodnie'], 'dniDostawy' => $u['dniDostawy'], 'dataStartu' => $u['dataStartu'],
        'ostatniSync' => $u['ostatniSync'], 'syncOpis' => $u['syncOpis'], 'tokenUstawiony' => $u['tokenHash'] !== '',
        'dostawcy' => $u['dostawcy'], 'statusyPomijane' => $u['statusyPomijane'], 'statusyWyslane' => $u['statusyWyslane'], 'statusyZwrot' => $u['statusyZwrot'], 'saStatusy' => $u['saStatusy'],
        'saPobranoDo' => $u['saPobranoDo'], 'saSync' => $u['saSync'], 'saOpis' => $u['saOpis']];
}

// ---------- Konta i sesje ----------
function uzytkownicy(): array { return czytaj('uzytkownicy'); }
function dostepy(array $u): array {
    if ($u['rola'] === 'admin') return FUNKCJE;
    $lista = is_array($u['dostepy'] ?? null) ? $u['dostepy'] : (PRESETY[$u['rola']] ?? []);
    return array_values(array_intersect(FUNKCJE, $lista));
}
function jawny(array $u): array { return ['id' => $u['id'], 'login' => $u['login'], 'imie' => $u['imie'], 'rola' => $u['rola'], 'dostepy' => dostepy($u)]; }
function ciasteczko(string $wartosc, int $wygasa): void {
    global $lokalnie;
    setcookie(COOKIE, $wartosc, ['expires' => $wygasa, 'path' => '/', 'secure' => !$lokalnie, 'httponly' => true, 'samesite' => 'Strict']);
}
function zaloguj(array $u): void {
    $token = bin2hex(random_bytes(32));
    $sesje = array_values(array_filter(czytaj('sesje'), fn($s) => (int)$s['wygasa'] > time()));
    $sesje[] = ['hash' => hash('sha256', $token), 'user' => $u['id'], 'wygasa' => time() + SESJA_DNI * 86400];
    zapisz('sesje', $sesje);
    ciasteczko($token, time() + SESJA_DNI * 86400);
}
function biezacy(): ?array {
    $token = (string)($_COOKIE[COOKIE] ?? '');
    if ($token === '') return null;
    $h = hash('sha256', $token);
    foreach (czytaj('sesje') as $s) {
        if (hash_equals((string)$s['hash'], $h) && (int)$s['wygasa'] > time()) {
            foreach (uzytkownicy() as $u) if ($u['id'] === $s['user']) return $u;
        }
    }
    return null;
}
function proby(?bool $nieudana): void {
    $ip = hash('sha256', (string)($_SERVER['REMOTE_ADDR'] ?? '?'));
    $all = czytaj('proby');
    $r = $all[$ip] ?? [];
    $now = time();
    if (($r['blokada'] ?? 0) > $now) fail(429, 'Za dużo prób. Spróbuj ponownie za 15 minut.');
    if ($nieudana === true) {
        $n = (($r['od'] ?? 0) + 900 > $now) ? (int)($r['n'] ?? 0) + 1 : 1;
        $r = ['od' => $n === 1 ? $now : $r['od'], 'n' => $n, 'blokada' => $n >= 6 ? $now + 900 : 0];
    } elseif ($nieudana === false) $r = [];
    else return;
    $all[$ip] = $r;
    zapisz('proby', array_filter($all, fn($x) => $x !== []));
}
function haslo(string $h): string {
    if (mb_strlen($h) < 8) fail(400, 'Hasło musi mieć co najmniej 8 znaków.');
    return password_hash($h, PASSWORD_DEFAULT);
}
function login(string $l): string {
    $l = mb_strtolower(tekst($l, 40));
    if (!preg_match('/^[a-z0-9._-]{3,40}$/', $l)) fail(400, 'Login: 3–40 znaków, małe litery, cyfry, kropka, myślnik.');
    return $l;
}

// ---------- Ruchy, produkty, zamówienia ----------
// ruchy: mapa klucz → {t: data, typ, sku, il, op, kto}
// typ: sprzedaz, zwrot, dostawa, strata, korekta, start
function dopiszRuch(array &$ruchy, string $k, string $typ, string $sku, float $il, string $op, string $kto, ?string $t = null): void {
    $ruchy[$k] = ['t' => $t ?? teraz(), 'typ' => $typ, 'sku' => $sku, 'il' => $il, 'op' => mb_substr($op, 0, 200), 'kto' => $kto];
}
function produkty(): array { return czytaj('produkty'); } // mapa klucz(sku) → produkt
function zamowienia(): array { return czytaj('zamowienia'); } // lista

/** Ile jest w drodze: zamówione, a jeszcze nieprzyjęte (zamówienia w drodze i częściowo przyjęte). */
function wDrodze(array $zamowienia): array {
    $m = [];
    foreach ($zamowienia as $z) {
        // „W trakcie zamówienia” (mail jeszcze nie wysłany) też już liczymy jako w drodze — produkt znika z „Zamówić już”.
        if (!in_array($z['status'], ['w_trakcie', 'w_drodze', 'czesciowo'], true)) continue;
        foreach ($z['pozycje'] as $p) $m[klucz($p['sku'])] = ($m[klucz($p['sku'])] ?? 0) + max(0, $p['zamowiono'] - $p['przyjeto']);
    }
    return $m;
}

/** Stany: stan, w drodze, sprzedaż na tydzień, 100%, procent i status każdego produktu. */
function stany(): array {
    $u = ustawienia();
    $prod = produkty();
    $ruchy = czytaj('ruchy');
    $droga = wDrodze(zamowienia());
    $start = $u['dataStartu'] ?: '0000-00-00 00:00:00';
    // Sprzedaż z 8 pełnych tygodni (pon.–niedz.) przed bieżącym; średnia bez najlepszego tygodnia (odporna na jednorazowy „bum”).
    $poniedzialek = new DateTimeImmutable('monday this week 00:00');
    $od = $poniedzialek->modify('-8 weeks')->format('Y-m-d H:i:s');
    $doT = $poniedzialek->format('Y-m-d H:i:s');
    $dost = dostawcyMapa($u);
    $stan = []; $tyg = []; $policzone = [];
    foreach ($ruchy as $r) {
        $k = klucz($r['sku']);
        if ($r['t'] >= $start) $stan[$k] = ($stan[$k] ?? 0) + $r['il'];
        if ($r['typ'] === 'korekta' || $r['typ'] === 'start') $policzone[$k] = true; // produkt ma już remanent
        if ($r['typ'] === 'sprzedaz' && $r['t'] >= $od && $r['t'] < $doT) {
            $w = (int)floor(((new DateTimeImmutable($r['t']))->getTimestamp() - (new DateTimeImmutable($od))->getTimestamp()) / 604800);
            $tyg[$k][$w] = ($tyg[$k][$w] ?? 0) - $r['il'];
        }
    }
    $wynik = [];
    foreach ($prod as $k => $p) {
        $tygodnie = $tyg[$k] ?? [];
        $suma = array_sum($tygodnie);
        $naTydz = $suma > 0 ? max(0, ($suma - max($tygodnie)) / 7) : 0;
        $dni = $dost[mb_strtolower($p['dostawca'])]['dni'] ?? $u['dniDostawy'];
        $sto = $p['stoReczne'] > 0 ? $p['stoReczne'] : (int)round($naTydz * ($u['tygodnie'] + $dni / 7));
        $s = round($stan[$k] ?? 0, 2);
        $d = $droga[$k] ?? 0;
        $proc = $sto > 0 ? ($s + $d) / $sto : null;
        // Zanim produkt zostanie policzony na remanencie, nie wiemy, ile go jest — nie pokazujemy go jako brak do zamówienia.
        $status = !$p['liczyc'] ? 'nie' : (empty($policzone[$k]) ? 'niepoliczone' : ($sto <= 0 ? 'brak' : ($proc <= $u['progCzerwony'] ? 'zamowic' : ($proc <= $u['progPomaranczowy'] ? 'pomyslec' : ($proc <= $u['progNiebieski'] ? 'dobrac' : 'dobrze')))));
        $brak = max(0, $sto - $s - $d);
        $paczka = max(1, (int)$p['paczka']);
        $wynik[] = $p + ['stan' => $s, 'wDrodze' => $d, 'tydz' => round($naTydz, 1), 'sto' => $sto,
            'procent' => $proc === null ? null : round($proc, 4), 'status' => $status, 'doStu' => (int)(ceil($brak / $paczka) * $paczka)];
    }
    usort($wynik, fn($a, $b) => [$a['dostawca'], $a['sku']] <=> [$b['dostawca'], $b['sku']]);
    return $wynik;
}
function nowyProdukt(array $x): array {
    return ['sku' => tekst($x['sku'] ?? '', 60), 'dostawca' => tekst($x['dostawca'] ?? '', 40), 'opis' => tekst($x['opis'] ?? '', 200),
        'kategoria' => tekst($x['kategoria'] ?? '', 120), 'grupa' => tekst($x['grupa'] ?? '', 60), 'paczka' => max(1, calk($x['paczka'] ?? 1)), 'stoReczne' => max(0, calk($x['stoReczne'] ?? 0)),
        'liczyc' => ($x['liczyc'] ?? true) !== false, 'hala' => 'hala1'];
}
function pozycje(mixed $lista, array $prod, bool $zero = false): array {
    $wynik = [];
    foreach (is_array($lista) ? $lista : [] as $p) {
        $k = klucz(tekst($p['sku'] ?? '', 60));
        $il = calk($p['ilosc'] ?? 0);
        if (!isset($prod[$k])) fail(400, 'Nieznany produkt: ' . tekst($p['sku'] ?? '', 60));
        if ($il < 0 || ($il === 0 && !$zero)) continue;
        $wynik[] = ['sku' => $prod[$k]['sku'], 'ilosc' => $il];
    }
    return $wynik;
}
/** Status otwartego zamówienia z pozycji: nic nie przyszło → w drodze, część → częściowo, wszystko → przyjęte. */
function stanZamowienia(array $z): string {
    $braki = array_filter($z['pozycje'], fn($p) => $p['przyjeto'] < $p['zamowiono']);
    if (!$braki) return 'przyjete';
    return $z['przyjecia'] === [] ? 'w_drodze' : 'czesciowo';
}
function noweId(array $zam): string {
    $prefix = 'Z' . date('ymd') . '-';
    $n = 1;
    foreach ($zam as $z) if (str_starts_with($z['id'], $prefix)) $n = max($n, (int)substr($z['id'], strlen($prefix)) + 1);
    return $prefix . $n;
}
function zamowienieIndeks(array $zam, string $id): int {
    foreach ($zam as $i => $z) if ($z['id'] === $id) return $i;
    fail(404, 'Nie ma takiego zamówienia.');
}

// ---------- Sellasist: zamówienia → sprzedaż ----------
// n8n co 15 min pyta o okno dat (sa_okno), pobiera zamówienia z Sellasist i odsyła je (sa_zamowienia).
// Panel trzyma zamówienia z ostatnich ~80 dni (bez danych klienta) i z nich liczy ruchy sprzedaży:
// kod pozycji → produkt (SKU) albo wariant z cennika (np. paczka 10 szt.) albo ręczne przypisanie (zakładka Produkty).
// Klucz ruchu „a:s:<zamówienie>:<SKU>” — ten sam co w starym przepływie z arkusza, więc nic się nie dubluje.
const SA_DNI_HISTORII = 63;   // przy pierwszym uruchomieniu dociągamy 9 tygodni (do średniej sprzedaży)
const SA_PORCJA_DNI = 5;      // nadrabianie po 5 dni na przebieg (~10 stron; 14 dni = 29 stron zapchało pamięć n8n)
const SA_ZAKLADKA_DNI = 7;    // co przebieg odświeżamy ostatni tydzień (opłacone później, anulowane)
const SA_TRZYMAJ_DNI = 80;

function saData(mixed $v): ?string {
    $t = tekst($v, 30);
    if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/', $t)) $t .= ':00';
    return preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $t) ? $t : null;
}
function saOkno(array $u): array {
    $teraz = new DateTimeImmutable('now');
    $koniec = $teraz->modify('+1 hour');
    $pobrano = $u['saPobranoDo'] ? new DateTimeImmutable($u['saPobranoDo']) : null;
    $nadrabianie = !$pobrano || $pobrano < $teraz->modify('-' . SA_ZAKLADKA_DNI . ' days');
    $od = !$pobrano ? $teraz->modify('-' . SA_DNI_HISTORII . ' days')->setTime(0, 0) : ($nadrabianie ? $pobrano : $teraz->modify('-' . SA_ZAKLADKA_DNI . ' days'));
    $do = $nadrabianie ? min($od->modify('+' . SA_PORCJA_DNI . ' days'), $koniec) : $koniec;
    return ['from' => $od->format('Y-m-d H:i:s'), 'to' => $do->format('Y-m-d H:i:s'), 'nadrabianie' => $nadrabianie];
}
/** Zamówienie bez danych klienta: numer, data, status i pozycje (kod, nazwa, ilość). */
function saKompakt(array $o): ?array {
    $id = (int)($o['id'] ?? 0);
    $data = saData($o['date'] ?? '');
    if ($id <= 0 || !$data) return null;
    $st = $o['status'] ?? '';
    $linie = [];
    foreach (is_array($o['carts'] ?? null) ? $o['carts'] : [] as $c) {
        if (!is_array($c)) continue;
        $linie[] = ['kod' => tekst($c['symbol'] ?? '', 80), 'kat' => tekst($c['catalog_number'] ?? '', 80), 'ean' => tekst($c['ean'] ?? '', 20),
            'nazwa' => tekst($c['name'] ?? '', 200), 'il' => liczba($c['quantity'] ?? 0),
            // oferta z marketplace (niezależna od powiązań w Sellasist) — do kontroli i przypisań per oferta
            'oferta' => tekst($c['external_offer_id'] ?? '', 80), 'pid' => (int)($c['product_id'] ?? 0), 'vid' => (int)($c['variant_id'] ?? 0),
            'cena' => liczba($c['price'] ?? 0)]; // cena z marketplace za 1 szt. pozycji — do kontroli paczek
    }
    return ['id' => $id, 'data' => $data, 'status' => tekst(is_array($st) ? ($st['name'] ?? '') : $st, 80),
        'zrodlo' => mb_strtolower(tekst($o['source'] ?? '', 30)), 'konto' => tekst($o['creator'] ?? '', 80), 'waluta' => tekst($o['currency'] ?? '', 5), 'linie' => $linie];
}
/** Klucz oferty z marketplace: kanał + id oferty (gdy brak id — kanał + tytuł). Pod nim zapisujemy przypisanie „ta oferta = SKU × szt.”. */
function kluczOferty(array $o, array $l): string {
    if (($l['oferta'] ?? '') !== '') return 'oferta:' . mb_strtolower($l['oferta']);
    $kanal = ($o['zrodlo'] ?? '') !== '' ? $o['zrodlo'] : 'brak';
    return 'oferta:' . $kanal . ':t:' . mb_strtolower($l['nazwa']);
}
/** Kanał z konta Sellasist: „Konto amazon 09-05-2025 09:45:42” (typ marketplaces) → „amazon”. */
function kanalKonta(?array $konto, string $integracja): string {
    $typ = mb_strtolower($konto['typ'] ?? '');
    $login = mb_strtolower($konto['login'] ?? '');
    foreach (['amazon', 'kaufland', 'allegro', 'ebay', 'emag', 'empik', 'erli', 'otto', 'cdiscount', 'manomano', 'temu', 'etsy', 'olx', 'bol'] as $n)
        if (preg_match('/\b' . $n . '\b/u', $login . ' ' . $typ)) return $n;
    $czysty = trim(preg_replace(['/\bkonto\b/u', '/\d{1,4}[-.\/]\d{1,2}[-.\/]\d{1,4}/', '/\d{1,2}:\d{2}(:\d{2})?/'], '', $login));
    if ($czysty !== '' && in_array($typ, ['marketplaces', 'externalshop', 'externalshops', ''], true)) return mb_substr($czysty, 0, 30);
    return $typ !== '' ? $typ : ($integracja !== '' ? $integracja : 'inne');
}
/** Liczby ilości z tytułu oferty w różnych językach: „10 szt.”, „10 Stück”, „lot de 10”, „pack of 10”, „10er”, „10 pcs”… (wymiary pomijamy). */
function ilosciZTytulu(string $t): array {
    $t = mb_strtolower($t);
    $w = [];
    if (preg_match_all('/(\d{1,5})\s*(?:szt\.?|sztuk[ia]?|stück|stueck|stk\.?|pcs\.?|pc\b|pieces|pièces|pezzi|piezas|unidades|uds\.?|ks\b|db\b|kpl\b|er\b|-pack|er-pack|x\s*karton)/u', $t, $m)) $w = array_merge($w, $m[1]);
    if (preg_match_all('/(?:lot|pack|set|packung|zestaw|paczka|opakowanie|confezione|pacco|kit|satz|vpe|lote)\s*(?:de|of|von|mit|da|po|x)?\s*(\d{1,5})/u', $t, $m)) $w = array_merge($w, $m[1]);
    return array_values(array_unique(array_map('intval', array_filter($w, fn($x) => (int)$x > 0))));
}
/** Indeks kodów: SKU produktu, SKU wariantu (paczki) i ręczne przypisania → [SKU produktu, sztuk w pozycji]. */
function saIndeks(array $prod): array {
    $m = [];
    foreach ($prod as $k => $p) {
        $m[$k] = [$p['sku'], 1];
        if (($p['ean'] ?? '') !== '') $m['ean:' . $p['ean']] ??= [$p['sku'], 1];
        foreach ((array)($p['warianty'] ?? []) as $w) {
            if (($w[0] ?? '') === '' || ($w[1] ?? 0) <= 0) continue;
            $m[klucz((string)$w[0])] ??= [$p['sku'], (float)$w[1]];
            if (($w[2] ?? '') !== '') $m['ean:' . $w[2]] ??= [$p['sku'], (float)$w[1]]; // np. Amazon przysyła sam EAN
        }
    }
    foreach (czytaj('mapowania') as $kod => $x) if (isset($prod[klucz($x['sku'])])) $m[$kod] = [$prod[klucz($x['sku'])]['sku'], (float)$x['il'], 'map'];
    return $m;
}
/** Przelicza ruchy sprzedaży ze wszystkich trzymanych zamówień (po zmianie przypisań działa też wstecz). */
function slowa(string $lista): array { return array_values(array_filter(array_map(fn($x) => mb_strtolower(trim($x)), explode(',', $lista)))); }
function pasujeStatus(string $status, array $slowa): bool {
    $s = mb_strtolower($status);
    foreach ($slowa as $w) if (str_contains($s, $w)) return true;
    return false;
}
/** Przelicza ruchy sprzedaży. Stan zmniejsza zamówienie dopiero wysłane — ruch ma datę wysyłki (pierwszy raz widziany status „wysłane”). */
function saPrzelicz(): string {
    $u = ustawienia();
    $wyslaneSlowa = slowa($u['statusyWyslane']);
    $zwrotSlowa = slowa($u['statusyZwrot']);
    $prod = produkty();
    $idx = saIndeks($prod);
    $zam = czytaj('sa_zamowienia');
    $pomijane = array_filter(array_map(fn($x) => mb_strtolower(trim($x)), explode(',', $u['statusyPomijane'])));
    $wzor = '/podk[łl]ad|tortenplatte|tortenunterlage|cake ?(board|drum)|styrodur|karton|pudełk|pizza|box|torebk|tub[ay]|papier|stretch|folia/iu';
    $ruchy = czytaj('ruchy');
    foreach (array_keys($ruchy) as $k) {
        if ((str_starts_with((string)$k, 'a:s:') || str_starts_with((string)$k, 'a:sz:')) && isset($zam[(int)explode(':', (string)$k)[2]])) unset($ruchy[$k]);
    }
    $niep = []; $sprzedaz = 0; $pominiete = 0; $czeka = 0; $zwroty = 0; $statusy = []; $zmienioneZam = false;
    foreach ($zam as $id => $o) {
        $pomin = !empty($o['zniklo']) || pasujeStatus($o['status'], $pomijane);
        // Status dopisany do listy „wysłane” już po pobraniu zamówienia → za datę wysyłki bierzemy datę zamówienia.
        $zwrot = !$pomin && pasujeStatus($o['status'], $zwrotSlowa);
        if (($o['wyslane'] ?? '') === '' && !$pomin && ($zwrot || pasujeStatus($o['status'], $wyslaneSlowa))) { $o['wyslane'] = $o['data']; $zam[$id] = $o; $zmienioneZam = true; }
        if ($zwrot && ($o['zwrocone'] ?? '') === '') { $o['zwrocone'] = $o['wyslane']; $zam[$id] = $o; $zmienioneZam = true; }
        $typ = $pomin ? 'pomijane' : (($o['wyslane'] ?? '') !== '' ? 'wyslane' : 'czeka');
        $st = $o['status'] !== '' ? $o['status'] : '(bez statusu)';
        // Opis statusu w Ustawieniach — wg list słów (nie wg pojedynczego zamówienia).
        $statusy[$st] ??= ['nazwa' => $st, 'ile' => 0, 'typ' => pasujeStatus($st, $pomijane) ? 'pomijane' : (pasujeStatus($st, $zwrotSlowa) ? 'zwrot' : (pasujeStatus($st, $wyslaneSlowa) ? 'wyslane' : 'czeka'))];
        $statusy[$st]['ile']++;
        if ($pomin) { $pominiete++; continue; }
        if ($typ === 'czeka') { $czeka++; continue; } // jeszcze nie wysłane — towar fizycznie na hali
        $sumy = [];
        foreach ($o['linie'] as $nr => $l) {
            $kody = array_filter([klucz($l['kod']), klucz($l['kat']), $l['ean'] !== '' ? 'ean:' . $l['ean'] : '', 'nazwa:' . mb_strtolower($l['nazwa'])]);
            $kluczOferty = kluczOferty($o, $l);
            if (isset($idx[$kluczOferty])) { $traf = $idx[$kluczOferty]; $sumy[$traf[0]] = ($sumy[$traf[0]] ?? 0) + $l['il'] * $traf[1]; continue; }
            $traf = null;
            // Paczka bez wariantu w Inpucie: kod zamówienia = SKU bazy + cyfry (np. T8050), a EAN/nazwa wskazuje bazę (T80 × 1).
            // Wtedy nie liczymy 1 sztuki — pozycja idzie do Nieprzypisanych („Przypisz” T8050 → T80 × 50).
            $kodK = $l['kod'] !== '' ? klucz($l['kod']) : '';
            $paczkaBezWariantu = fn($t) => $kodK !== '' && !isset($idx[$kodK]) && ($l['kat'] === '' || !isset($idx[klucz($l['kat'])]))
                && ($t[2] ?? '') !== 'map' && (float)$t[1] === 1.0 && preg_match('/^\d+$/', substr($kodK, strlen(klucz((string)$t[0])))) === 1
                && str_starts_with($kodK, klucz((string)$t[0]));
            if (isset($l['m']) && $paczkaBezWariantu($l['m'])) { unset($zam[$id]['linie'][$nr]['m'], $l['m']); $zmienioneZam = true; }
            // Zamrożone przeliczenie (SKU + sztuk w paczce) z chwili pierwszego policzenia zamówienia — późniejsza zmiana ilości
            // w paczce (nowy Input) działa tylko na nowe zamówienia. Ręczne przypisania nie są zamrażane (można je cofnąć).
            if (isset($l['m']) && isset($prod[klucz((string)$l['m'][0])])) $traf = $l['m'];
            else {
                foreach ($kody as $kod) if (isset($idx[$kod])) { $traf = $idx[$kod]; break; }
                if ($traf && $paczkaBezWariantu($traf)) $traf = false;
                if ($traf && ($traf[2] ?? '') !== 'map' && $traf[1] > 0) {
                    $zam[$id]['linie'][$nr]['m'] = [$traf[0], $traf[1]];
                    $zmienioneZam = true;
                }
            }
            if ($traf && $traf[1] > 0) { $sumy[$traf[0]] = ($sumy[$traf[0]] ?? 0) + $l['il'] * $traf[1]; continue; }
            if ($traf) continue; // przypisane jako „nie liczę” (0 szt.)
            if ($traf === false || preg_match($wzor, $l['nazwa']) || ($l['kod'] !== '' && isset($idx[klucz(preg_replace('/\d*$/', '', $l['kod']))]))) {
                $klucz = $l['kod'] !== '' ? klucz($l['kod']) : 'nazwa:' . mb_strtolower($l['nazwa']);
                $n = $niep[$klucz] ?? ['klucz' => $klucz, 'kod' => $l['kod'], 'nazwa' => $l['nazwa'], 'ilosc' => 0, 'zamowien' => 0, 'ostatnie' => ''];
                $n['ilosc'] += $l['il']; $n['zamowien']++; $n['ostatnie'] = max($n['ostatnie'], $o['data']);
                $niep[$klucz] = $n;
            }
        }
        foreach ($sumy as $sku => $il) {
            dopiszRuch($ruchy, "a:s:{$o['id']}:$sku", 'sprzedaz', $sku, -$il, "zam. {$o['id']} (wysłane)", 'Sellasist', $o['wyslane']);
            $sprzedaz++;
            // Zwrot (towar wrócił) — osobny ruch: sprzedaż zostaje w tempie, stan wraca.
            if ($zwrot) {
                dopiszRuch($ruchy, "a:sz:{$o['id']}:$sku", 'zwrot', $sku, $il, "zwrot zam. {$o['id']} ({$o['status']})", 'Sellasist', max($o['zwrocone'], $o['wyslane']));
                $zwroty++;
            }
        }
    }
    usort($niep, fn($a, $b) => $b['ilosc'] <=> $a['ilosc']);
    zapisz('ruchy', $ruchy);
    zapisz('nieprzypisane', array_values($niep));
    if ($zmienioneZam) zapisz('sa_zamowienia', $zam);
    usort($statusy, fn($a, $b) => $b['ile'] <=> $a['ile']);
    $u = ustawienia();
    $u['saStatusy'] = array_values($statusy);
    zapisz('ustawienia', $u);
    return count($zam) . " zamówień w pamięci, wysłane pozycje $sprzedaz, zwroty $zwroty, czekają na wysyłkę $czeka, pominięte (anulowane itp.) $pominiete, nieprzypisane kody " . count($niep);
}
function tokenN8n(array $u): void {
    $token = (string)($_SERVER['HTTP_X_PANEL_TOKEN'] ?? '');
    if ($u['tokenHash'] === '' || $token === '' || !hash_equals($u['tokenHash'], hash('sha256', $token))) fail(401, 'Zły klucz n8n.');
}

// ---------- Akcje ----------
$action = (string)($_GET['action'] ?? 'status');

// n8n: synchronizacja z arkusza (produkty, ruchy sprzedaży i zwrotów, nieprzypisane kody). Bez sesji — klucz w nagłówku.
if ($action === 'sa_okno') {
    $u = ustawienia();
    tokenN8n($u);
    if ((int)($u['saFormat'] ?? 0) < 2) { $u['saFormat'] = 2; $u['saPobranoDo'] = ''; zapisz('ustawienia', $u); } // raz: pobierz historię jeszcze raz z kanałem, kontem i walutą
    ok(saOkno($u));
}
if ($action === 'sa_zamowienia') {
    if ($method !== 'POST') fail(405, 'Tylko POST.');
    $u = ustawienia();
    tokenN8n($u);
    $b = body();
    $od = saData($b['from'] ?? '');
    $do = saData($b['to'] ?? '');
    if (!$od || !$do || $od >= $do) fail(400, 'Zły zakres dat.');
    $zam = czytaj('sa_zamowienia');
    $widziane = [];
    foreach (is_array($b['zamowienia'] ?? null) ? $b['zamowienia'] : [] as $o) {
        $k = is_array($o) ? saKompakt($o) : null;
        if (!$k) continue;
        // Moment wysyłki: pierwszy przebieg, w którym zamówienie ma status „wysłane”. Zamówienie widziane od razu jako wysłane
        // (np. historia przy pierwszym pobraniu) dostaje datę zamówienia.
        $stare = $zam[$k['id']] ?? null;
        // Zamrożone przeliczenia pozycji (SKU × sztuk w paczce) przechodzą do nowej wersji zamówienia.
        foreach ($k['linie'] as $nr => $l) {
            foreach ((array)($stare['linie'] ?? []) as $sl) {
                if (isset($sl['m']) && $sl['kod'] === $l['kod'] && $sl['ean'] === $l['ean'] && $sl['nazwa'] === $l['nazwa']) { $k['linie'][$nr]['m'] = $sl['m']; break; }
            }
        }
        $k['wyslane'] = $stare['wyslane'] ?? '';
        if ($k['wyslane'] === '' && pasujeStatus($k['status'], slowa($u['statusyWyslane'])) && !pasujeStatus($k['status'], slowa($u['statusyPomijane']))) {
            $k['wyslane'] = $stare ? teraz() : $k['data'];
        }
        // Moment zwrotu: pierwszy przebieg ze statusem zwrotu (historia → data zamówienia).
        $k['zwrocone'] = $stare['zwrocone'] ?? '';
        if ($k['zwrocone'] === '' && pasujeStatus($k['status'], slowa($u['statusyZwrot'])) && !pasujeStatus($k['status'], slowa($u['statusyPomijane']))) {
            $k['zwrocone'] = $stare ? teraz() : $k['data'];
            if ($k['wyslane'] === '') $k['wyslane'] = $k['data'];
        }
        $zam[$k['id']] = $k;
        $widziane[$k['id']] = true;
    }
    // n8n wysyła paczkę dopiero, gdy doszły wszystkie strony — zamówienie z tego zakresu, którego nie ma, zniknęło z Sellasist.
    foreach ($zam as $id => $o) if ($o['data'] > $od && $o['data'] < $do && !isset($widziane[$id])) $zam[$id]['zniklo'] = true;
    $granica = date('Y-m-d H:i:s', strtotime('-' . SA_TRZYMAJ_DNI . ' days'));
    $zam = array_filter($zam, fn($o) => $o['data'] >= $granica);
    zapisz('sa_zamowienia', $zam);
    $opis = saPrzelicz();
    $u = ustawienia();
    $u['saPobranoDo'] = min($do, teraz());
    $u['saSync'] = teraz();
    $u['saOpis'] = count($widziane) . " zamówień z okna " . substr($od, 0, 16) . " – " . substr($do, 0, 16) . "; $opis";
    if (!$u['dataStartu']) $u['dataStartu'] = date('Y-m-d 00:00:00');
    zapisz('ustawienia', $u);
    ok(['opis' => $u['saOpis'], 'pobranoDo' => $u['saPobranoDo']]);
}
if ($action === 'sa_powiazania') {
    if ($method !== 'POST') fail(405, 'Tylko POST.');
    tokenN8n(ustawienia());
    $b = body();
    $konta = []; $produkty = []; $warianty = []; $oferty = [];
    foreach ((array)($b['konta'] ?? []) as $k) if (is_array($k) && (int)($k['id'] ?? 0) > 0) $konta[(int)$k['id']] = ['typ' => tekst($k['type'] ?? '', 40), 'login' => tekst($k['login'] ?? '', 80)];
    foreach ((array)($b['produkty'] ?? []) as $x) if (is_array($x) && (int)($x['id'] ?? 0) > 0) $produkty[(int)$x['id']] = ['symbol' => tekst($x['symbol'] ?? '', 80),
        'ean' => tekst($x['ean'] ?? '', 20), 'eany' => array_slice(array_map(fn($e) => tekst($e, 20), (array)($x['eany'] ?? [])), 0, 10), 'nazwa' => tekst($x['name'] ?? '', 160), 'zestaw' => (int)($x['as_set'] ?? 0)];
    foreach ((array)($b['warianty'] ?? []) as $x) if (is_array($x) && (int)($x['id'] ?? 0) > 0) $warianty[(int)$x['id']] = ['symbol' => tekst($x['symbol'] ?? '', 80),
        'ean' => tekst($x['ean'] ?? '', 20), 'kat' => tekst($x['catalog_number'] ?? '', 80), 'produkt' => (int)($x['product_id'] ?? 0)];
    foreach ((array)($b['oferty'] ?? []) as $x) if (is_array($x) && tekst($x['external_offer_id'] ?? '', 80) !== '') $oferty[] = ['id' => (int)($x['id'] ?? 0),
        'produkt' => (int)($x['product_id'] ?? 0), 'wariant' => (int)($x['variant_id'] ?? 0), 'konto' => (int)($x['external_account_id'] ?? ($x['account_id'] ?? 0)),
        'oferta' => tekst($x['external_offer_id'], 80), 'integracja' => tekst($x['integration'] ?? '', 30)];
    // Zestawy: paczka (produkt główny) = produkt bazowy × ilość.
    $zestawy = [];
    foreach ((array)($b['zestawy'] ?? []) as $x) if (is_array($x) && (int)($x['main'] ?? 0) > 0) $zestawy[(int)$x['main']][] = ['produkt' => (int)($x['product_id'] ?? 0),
        'symbol' => tekst($x['symbol'] ?? '', 80), 'wariant' => (int)($x['variant_id'] ?? 0), 'il' => liczba($x['quantity'] ?? 0)];
    zapisz('sa_powiazania', ['kiedy' => teraz(), 'konta' => $konta, 'produkty' => $produkty, 'warianty' => $warianty, 'oferty' => $oferty, 'zestawy' => $zestawy]);
    ok(['opis' => count($oferty) . ' powiązań, ' . count($produkty) . ' produktów, ' . count($warianty) . ' wariantów, ' . count($zestawy) . ' zestawów, ' . count($konta) . ' kont']);
}
if ($action === 'n8n_sync') {
    if ($method !== 'POST') fail(405, 'Tylko POST.');
    $u = ustawienia();
    $token = (string)($_SERVER['HTTP_X_PANEL_TOKEN'] ?? '');
    if ($u['tokenHash'] === '' || $token === '' || !hash_equals($u['tokenHash'], hash('sha256', $token))) fail(401, 'Zły klucz n8n.');
    $b = body();
    if (!$u['dataStartu'] && ($d = data($b['dataRemanentu'] ?? ''))) $u['dataStartu'] = $d;
    $prod = produkty();
    $ruchy = czytaj('ruchy');
    $noweProd = 0; $noweRuchy = 0; $zmienione = 0;
    foreach (is_array($b['produkty'] ?? null) ? $b['produkty'] : [] as $x) {
        $p = nowyProdukt($x);
        $k = klucz($p['sku']);
        if ($p['sku'] === '' || isset($prod[$k])) continue; // produkt już jest — panel jest ważniejszy niż arkusz
        $prod[$k] = $p;
        $noweProd++;
        $rem = calk($x['remanent'] ?? 0);
        if ($rem !== 0 && !isset($ruchy['start:' . $k])) dopiszRuch($ruchy, 'start:' . $k, 'start', $p['sku'], $rem, 'Remanent początkowy (z arkusza)', 'n8n', $u['dataStartu'] ?: teraz());
    }
    $typy = ['sprzedaż' => 'sprzedaz', 'sprzedaz' => 'sprzedaz', 'zwrot' => 'zwrot', 'dostawa' => 'dostawa'];
    foreach (is_array($b['ruchy'] ?? null) ? $b['ruchy'] : [] as $r) {
        $k = 'a:' . tekst($r['klucz'] ?? '', 120);
        $typ = $typy[mb_strtolower(tekst($r['typ'] ?? '', 20))] ?? null;
        $t = data($r['data'] ?? '');
        $sku = tekst($r['sku'] ?? '', 60);
        if ($k === 'a:' || !$typ || !$t || !isset($prod[klucz($sku)])) continue;
        if ($typ === 'sprzedaz' && $u['saPobranoDo'] !== '') continue; // sprzedaż liczy już panel prosto z Sellasist
        $il = liczba($r['ilosc'] ?? 0);
        $op = tekst($r['opis'] ?? '', 200);
        if (!isset($ruchy[$k])) { dopiszRuch($ruchy, $k, $typ, $prod[klucz($sku)]['sku'], $il, $op, 'n8n', $t); $noweRuchy++; }
        elseif ($ruchy[$k]['il'] != $il || $ruchy[$k]['op'] !== $op) { $ruchy[$k]['il'] = $il; $ruchy[$k]['op'] = $op; $zmienione++; }
    }
    $niep = [];
    foreach (array_slice(is_array($b['nieprzypisane'] ?? null) ? $b['nieprzypisane'] : [], 0, 300) as $n) {
        $niep[] = ['kod' => tekst($n['kod'] ?? '', 80), 'nazwa' => tekst($n['nazwa'] ?? '', 200), 'ilosc' => liczba($n['ilosc'] ?? 0),
            'zamowien' => calk($n['zamowien'] ?? 0), 'ostatnie' => tekst($n['ostatnie'] ?? '', 30)];
    }
    zapisz('produkty', $prod);
    zapisz('ruchy', $ruchy);
    if ($u['saPobranoDo'] === '') zapisz('nieprzypisane', $niep);
    $u['ostatniSync'] = teraz();
    $u['syncOpis'] = "nowe produkty $noweProd, nowe ruchy $noweRuchy, poprawione $zmienione";
    zapisz('ustawienia', $u);
    ok(['opis' => $u['syncOpis']]);
}

// Żądania z przeglądarki zmieniające dane muszą mieć nagłówek X-Remanent (inna strona nie może go dodać — ochrona CSRF).
if ($method !== 'GET' && ($_SERVER['HTTP_X_REMANENT'] ?? '') !== '1') fail(403, 'Nieprawidłowe żądanie.');

if ($action === 'status') {
    $ja = biezacy();
    ok(['setup' => uzytkownicy() === [], 'user' => $ja ? jawny($ja) : null]);
}
if ($action === 'setup' && $method === 'POST') {
    if (uzytkownicy() !== []) fail(409, 'Konto administratora już istnieje.');
    $b = body();
    $nowy = ['id' => bin2hex(random_bytes(6)), 'login' => login((string)($b['login'] ?? '')), 'imie' => tekst($b['imie'] ?? '', 60) ?: 'Admin',
        'rola' => 'admin', 'hash' => haslo((string)($b['haslo'] ?? '')), 'utworzono' => teraz()];
    zapisz('uzytkownicy', [$nowy]);
    zaloguj($nowy);
    ok(['user' => jawny($nowy)]);
}
// Awaryjny reset hasła (gdy nikt nie pamięta hasła admina): w menedżerze plików Hostido w katalogu .remament-private
// tworzysz plik reset-hasla.txt z jedną linią „login hasło”. Przy najbliższej próbie logowania panel ustawia to hasło
// (konta o takim loginie nie ma → zakłada nowe konto admina) i kasuje plik. Hasła nie ma w repo ani w czacie.
if ($action === 'login' && $method === 'POST' && is_file($DIR . '/reset-hasla.txt')) {
    $linia = trim((string)file_get_contents($DIR . '/reset-hasla.txt'));
    if (!@unlink($DIR . '/reset-hasla.txt')) @rename($DIR . '/reset-hasla.txt', $DIR . '/reset-hasla-uzyty-' . time() . '.txt');
    $czesci = preg_split('/\s+/', $linia, 2);
    if (count($czesci) === 2 && $czesci[1] !== '') {
        $l = login($czesci[0]);
        $lista = uzytkownicy();
        $jest = false;
        foreach ($lista as &$u) {
            if ($u['login'] !== $l) continue;
            $u['hash'] = password_hash($czesci[1], PASSWORD_DEFAULT);
            $jest = true;
        }
        unset($u);
        if (!$jest) $lista[] = ['id' => bin2hex(random_bytes(6)), 'login' => $l, 'imie' => ucfirst($l), 'rola' => 'admin',
            'hash' => password_hash($czesci[1], PASSWORD_DEFAULT), 'utworzono' => teraz()];
        zapisz('uzytkownicy', $lista);
        zapisz('proby', []);
    }
}
if ($action === 'login' && $method === 'POST') {
    proby(null);
    $b = body();
    $l = mb_strtolower(tekst($b['login'] ?? '', 40));
    foreach (uzytkownicy() as $u) {
        if ($u['login'] === $l && password_verify((string)($b['haslo'] ?? ''), $u['hash'])) {
            proby(false);
            zaloguj($u);
            ok(['user' => jawny($u)]);
        }
    }
    proby(true);
    fail(401, 'Zły login lub hasło.');
}
if ($action === 'logout' && $method === 'POST') {
    $h = hash('sha256', (string)($_COOKIE[COOKIE] ?? ''));
    zapisz('sesje', array_values(array_filter(czytaj('sesje'), fn($s) => !hash_equals((string)$s['hash'], $h) && (int)$s['wygasa'] > time())));
    ciasteczko('', time() - 3600);
    ok();
}

$ja = biezacy();
if (!$ja) fail(401, 'Zaloguj się.');
$rola = $ja['rola'];
/** Bez argumentów: tylko admin. Z argumentami: wystarczy jedna z tych funkcji w dostępach osoby. */
function wymagaj(string ...$funkcje): void {
    global $ja;
    if ($ja['rola'] === 'admin') return;
    if (!$funkcje || !array_intersect($funkcje, dostepy($ja))) fail(403, 'Brak dostępu do tej części panelu.');
}

if ($action === 'dane' && $method === 'GET') {
    $wynik = ['user' => jawny($ja), 'produkty' => array_map(fn($x) => array_diff_key($x, ['warianty' => 1]), stany()), 'zamowienia' => array_values(array_filter(zamowienia(),
        fn($z) => in_array($z['status'], ['w_trakcie', 'w_drodze', 'czesciowo', 'braki'], true) || $z['zmieniono'] >= date('Y-m-d', strtotime('-45 days')))),
        'ustawienia' => ustawieniaJawne(ustawienia())];
    if ($rola === 'admin') $wynik['uzytkownicy'] = array_map('jawny', uzytkownicy());
    if ($rola === 'admin' || in_array('produkty', dostepy($ja), true)) $wynik['nieprzypisane'] = czytaj('nieprzypisane');
    ok($wynik);
}
if ($action === 'ruchy' && $method === 'GET') {
    wymagaj('dziennik');
    $lista = [];
    foreach (czytaj('ruchy') as $k => $r) $lista[] = $r + ['k' => $k];
    usort($lista, fn($a, $b) => strcmp($b['t'], $a['t']));
    $sku = klucz((string)($_GET['sku'] ?? ''));
    $typ = (string)($_GET['typ'] ?? '');
    if ($sku !== '') $lista = array_filter($lista, fn($r) => klucz($r['sku']) === $sku);
    if ($typ !== '') $lista = array_filter($lista, fn($r) => $r['typ'] === $typ);
    ok(['ruchy' => array_slice(array_values($lista), 0, 1000)]);
}
// Kontrola powiązań: każda oferta z zamówień (kanał + id oferty) → co podpiął Sellasist i co liczy panel, z flagami błędów.
if ($action === 'powiazania' && $method === 'GET') {
    wymagaj('powiazania', 'produkty');
    $prod = produkty();
    $idx = saIndeks($prod);
    $spr = czytaj('sprawdzone');
    $of = [];
    $sp = czytaj('sa_powiazania');
    $konta = $sp['konta'] ?? [];
    foreach (czytaj('sa_zamowienia') as $o) {
        $kanalZam = kanalKonta($konta[(int)($o['konto'] ?? 0)] ?? ['typ' => $o['zrodlo'] ?? '', 'login' => ''], $o['zrodlo'] ?? '');
        if (!empty($o['zniklo'])) continue;
        foreach ($o['linie'] as $l) {
            $k = kluczOferty($o, $l);
            $traf = null; $jak = '';
            if (isset($idx[$k])) { $traf = $idx[$k]; $jak = 'przypisanie panelu'; }
            else foreach (['kod' => klucz($l['kod']), 'kod katalogowy' => klucz($l['kat']), 'EAN' => $l['ean'] !== '' ? 'ean:' . $l['ean'] : '', 'nazwa' => 'nazwa:' . mb_strtolower($l['nazwa'])] as $co => $kod) {
                if ($kod !== '' && isset($idx[$kod])) { $traf = $idx[$kod]; $jak = ($traf[2] ?? '') === 'map' ? 'przypisanie panelu' : $co; break; }
            }
            $e = $of[$k] ?? ['id' => $k, 'klucz' => $k, 'kanal' => $kanalZam, 'konto' => $o['konto'] ?? '', 'oferta' => $l['oferta'] ?? '', 'tytul' => $l['nazwa'],
                'symbol' => $l['kod'], 'ean' => $l['ean'], 'sku' => $traf[0] ?? '', 'il' => $traf[1] ?? 0, 'jak' => $jak, 'zamowien' => 0, 'sztuk' => 0,
                'ceny' => [], 'waluta' => $o['waluta'] ?? '', 'ostatnie' => '', 'przyklad' => $o['id']];
            $e['zamowien']++;
            $e['sztuk'] += $l['il'];
            if (($l['cena'] ?? 0) > 0 && $e['il'] > 0) $e['ceny'][] = $l['cena'] / $e['il'];
            if ($o['data'] > $e['ostatnie']) { $e['ostatnie'] = $o['data']; $e['przyklad'] = $o['id']; }
            $of[$k] = $e;
        }
    }
    // Wszystkie powiązania z Sellasist (przepływ „Remanent — powiązania”): dołączamy do ofert z zamówień albo dodajemy niesprzedane.
    $prodS = $sp['produkty'] ?? []; $warS = $sp['warianty'] ?? [];
    foreach ($sp['oferty'] ?? [] as $po) {
        $w = $po['wariant'] ? ($warS[$po['wariant']] ?? null) : null;
        $ps = $prodS[$po['produkt']] ?? null;
        $sym = $w['symbol'] ?? ($ps['symbol'] ?? '');
        $ean = $w['ean'] ?? ($ps['ean'] ?? '');
        $traf = $sym !== '' && isset($idx[klucz($sym)]) ? $idx[klucz($sym)] : ($ean !== '' && isset($idx['ean:' . $ean]) ? $idx['ean:' . $ean] : null);
        $konto = $konta[$po['konto']] ?? null;
        $opisS = ['symbol' => $sym, 'ean' => $ean, 'poziom' => $w ? 'wariant' : ($ps ? 'produkt' : 'nieznany'), 'nazwa' => $ps['nazwa'] ?? '',
            'konto' => $konto ? trim($konto['typ'] . ' · ' . $konto['login'], ' ·') : '', 'integracja' => $po['integracja']];
        $k = 'oferta:' . mb_strtolower($po['oferta']);
        if (isset($of[$k]) && !isset($of[$k]['sellasist'])) {
            $of[$k]['sellasist'] = $opisS;
            // zamówienia z Amazona przychodzą jako „marketplace” — kanał bierzemy z konta powiązania
            if (in_array($of[$k]['kanal'], ['', 'marketplace', 'marketplaces', 'externalshop', 'externalshops'], true)) $of[$k]['kanal'] = kanalKonta($konto, $po['integracja']);
            continue;
        }
        // ta sama oferta powiązana drugi raz (inne konto / kraj) → osobny wiersz, żeby nic nie zginęło
        $id = $k;
        if (isset($of[$id])) $id = $k . '@' . $po['konto'];
        if (isset($of[$id])) $id = $k . '@' . $po['konto'] . '#' . $po['id'];
        $of[$id] = ['id' => $id, 'klucz' => $k, 'kanal' => kanalKonta($konto, $po['integracja']), 'konto' => $konto['login'] ?? '', 'oferta' => $po['oferta'], 'tytul' => $ps['nazwa'] ?? '',
            'symbol' => $sym, 'ean' => $ean, 'sku' => isset($idx[$k]) ? $idx[$k][0] : ($traf[0] ?? ''), 'il' => isset($idx[$k]) ? $idx[$k][1] : ($traf[1] ?? 0),
            'jak' => isset($idx[$k]) ? 'przypisanie panelu' : 'powiązanie Sellasist', 'zamowien' => 0, 'sztuk' => 0, 'ceny' => [], 'waluta' => '', 'ostatnie' => '',
            'przyklad' => 0, 'sellasist' => $opisS, 'bezTytulu' => true];
    }
    // typowa cena za 1 szt. produktu w danej walucie (mediana ze wszystkich ofert)
    $mediana = function (array $x): float { sort($x); $n = count($x); return $n ? ($n % 2 ? $x[intdiv($n, 2)] : ($x[$n / 2 - 1] + $x[$n / 2]) / 2) : 0.0; };
    $grupy = [];
    foreach ($of as $e) if ($e['sku'] !== '') foreach ($e['ceny'] as $c) $grupy[$e['sku'] . '|' . $e['waluta']][] = $c;
    $wynik = [];
    foreach ($of as $e) {
        $flagi = [];
        if ($e['sku'] === '') $flagi[] = $e['symbol'] === '' && ($e['sellasist']['poziom'] ?? '') !== 'nieznany' ? 'brak' : 'nieznany';
        $cena = $mediana($e['ceny']);
        $typowa = $e['sku'] !== '' ? $mediana($grupy[$e['sku'] . '|' . $e['waluta']] ?? []) : 0;
        $iloraz = $cena > 0 && $typowa > 0 && count($grupy[$e['sku'] . '|' . $e['waluta']] ?? []) > count($e['ceny']) ? $cena / $typowa : null;
        if ($iloraz !== null && ($iloraz > 1.6 || $iloraz < 0.6)) $flagi[] = 'cena';
        // Id oferty = SKU z Inputu (np. Amazon: SKU sprzedawcy „26L10”), a powiązanie wskazuje co innego → propozycja poprawki.
        // Amazon w Sellasist często ma jako id oferty sam EAN paczki — wtedy EAN mówi, która to paczka.
        $wgId = null; $skad = '';
        if ($e['oferta'] !== '') foreach (['SKU w id oferty' => klucz($e['oferta']), 'EAN w id oferty' => preg_match('/^\d{8,14}$/', $e['oferta']) ? 'ean:' . $e['oferta'] : ''] as $co => $kk)
            if ($kk !== '' && isset($idx[$kk]) && ($idx[$kk][2] ?? '') !== 'map') { $wgId = $idx[$kk]; $skad = $co; break; }
        $propozycja = null;
        if ($wgId && ($wgId[0] !== $e['sku'] || (float)$wgId[1] != (float)$e['il'])) {
            // Id oferty = EAN produktu podpiętego w Sellasist, a Input daje ten EAN innemu SKU → to nie złe powiązanie, tylko konflikt EAN (Sellasist vs Input).
            $konflikt = $skad === 'EAN w id oferty' && $e['ean'] === $e['oferta'];
            $flagi[] = $konflikt ? 'ean' : 'idoferty';
            $propozycja = ['sku' => $wgId[0], 'il' => $wgId[1], 'skad' => $konflikt ? 'ten EAN w Inpucie' : $skad];
        }
        $zTytulu = empty($e['bezTytulu']) ? ilosciZTytulu($e['tytul']) : []; // dla niesprzedanych tytuł to nazwa produktu z Sellasist, nie oferty
        if ($e['sku'] !== '' && $zTytulu && !in_array((int)round($e['il']), $zTytulu, true)) $flagi[] = 'tytul';
        unset($e['ceny']);
        $wynik[] = $e + ['cena' => round($cena, 2), 'typowa' => round($typowa, 2), 'iloraz' => $iloraz === null ? null : round($iloraz, 2),
            'zTytulu' => $zTytulu, 'flagi' => $flagi, 'propozycja' => $propozycja, 'sprawdzone' => $spr[$e['id']] ?? null];
    }
    usort($wynik, fn($a, $b) => [count($b['flagi']) > 0 && !$b['sprawdzone'], $b['zamowien']] <=> [count($a['flagi']) > 0 && !$a['sprawdzone'], $a['zamowien']]);
    ok(['oferty' => $wynik, 'powiazaniaKiedy' => $sp['kiedy'] ?? '', 'powiazan' => count($sp['oferty'] ?? [])]);
}
// Pełna lista produktów i wariantów z Sellasist (z przepływu „Remanent — powiązania”) — do eksportu CSV.
if ($action === 'sa_produkty' && $method === 'GET') {
    wymagaj('powiazania', 'produkty');
    $sp = czytaj('sa_powiazania');
    $prodS = $sp['produkty'] ?? [];
    $w = [];
    $zest = $sp['zestawy'] ?? [];
    $sklad = fn($id) => implode(' + ', array_map(fn($z) => ($z['symbol'] !== '' ? $z['symbol'] : '#' . $z['produkt']) . ' × ' . (float)$z['il'], $zest[$id] ?? []));
    foreach ($prodS as $id => $p) $w[] = ['id' => (int)$id, 'poziom' => 'produkt', 'symbol' => $p['symbol'], 'ean' => $p['ean'], 'eany' => implode(' ', $p['eany'] ?? []), 'nazwa' => $p['nazwa'], 'produkt' => (int)$id,
        'zestaw' => !empty($p['zestaw']) || isset($zest[$id]) ? 'tak' : '', 'sklad' => $sklad($id)];
    foreach ($sp['warianty'] ?? [] as $id => $x) $w[] = ['id' => (int)$id, 'poziom' => 'wariant', 'symbol' => $x['symbol'], 'ean' => $x['ean'], 'eany' => '',
        'nazwa' => $prodS[$x['produkt']]['nazwa'] ?? '', 'produkt' => (int)$x['produkt'], 'zestaw' => '', 'sklad' => ''];
    ok(['produkty' => $w, 'kiedy' => $sp['kiedy'] ?? '']);
}
if ($action === 'haslo' && $method === 'POST') {
    $b = body();
    if (!password_verify((string)($b['stare'] ?? ''), $ja['hash'])) fail(400, 'Obecne hasło się nie zgadza.');
    $lista = uzytkownicy();
    foreach ($lista as &$u) if ($u['id'] === $ja['id']) $u['hash'] = haslo((string)($b['nowe'] ?? ''));
    unset($u);
    zapisz('uzytkownicy', $lista);
    ok();
}
if ($method !== 'POST') fail(404, 'Nieznana akcja.');
$b = body();
$kto = $ja['imie'];

// osoba od zakupów: nowe zamówienie u dostawcy.
if ($action === 'zamow') {
    wymagaj('zamow');
    $prod = produkty();
    $poz = pozycje($b['pozycje'] ?? [], $prod);
    if (!$poz) fail(400, 'Zaznacz co najmniej jeden produkt z ilością.');
    $zam = zamowienia();
    $z = ['id' => noweId($zam), 'dostawca' => tekst($b['dostawca'] ?? '', 40), 'utworzono' => teraz(), 'zmieniono' => teraz(), 'kto' => $kto,
        'status' => 'w_trakcie', 'termin' => '', 'wyslano' => '', 'uwagi' => tekst($b['uwagi'] ?? '', 300), 'alert' => false,
        'pozycje' => array_map(fn($p) => ['sku' => $p['sku'], 'zamowiono' => $p['ilosc'], 'przyjeto' => 0], $poz), 'przyjecia' => []];
    $zam[] = $z;
    zapisz('zamowienia', $zam);
    ok(['zamowienie' => $z]);
}
// Hala 1: przyjęcie dostawy do zamówienia (całe albo częściowe).
if ($action === 'przyjmij') {
    wymagaj('przyjecie');
    $zam = zamowienia();
    $i = zamowienieIndeks($zam, tekst($b['id'] ?? '', 30));
    $z = $zam[$i];
    if (!in_array($z['status'], ['w_drodze', 'czesciowo', 'braki'], true)) fail(409, 'To zamówienie jest już zamknięte.');
    $prod = produkty();
    $poz = pozycje($b['pozycje'] ?? [], $prod, true);
    $ruchy = czytaj('ruchy');
    $nr = count($z['przyjecia']) + 1;
    $wpis = [];
    foreach ($poz as $p) {
        if ($p['ilosc'] <= 0) continue;
        $znaleziono = false;
        foreach ($z['pozycje'] as &$zp) if (klucz($zp['sku']) === klucz($p['sku'])) { $zp['przyjeto'] += $p['ilosc']; $znaleziono = true; }
        unset($zp);
        if (!$znaleziono) $z['pozycje'][] = ['sku' => $p['sku'], 'zamowiono' => 0, 'przyjeto' => $p['ilosc']];
        dopiszRuch($ruchy, "p:{$z['id']}:$nr:" . klucz($p['sku']), 'dostawa', $p['sku'], $p['ilosc'], "Dostawa {$z['dostawca']}, zamówienie {$z['id']}", $kto);
        $wpis[] = $p;
    }
    if (!$wpis && empty($b['koniec'])) fail(400, 'Wpisz, ile przyszło.');
    $z['przyjecia'][] = ['kiedy' => teraz(), 'kto' => $kto, 'pozycje' => $wpis];
    $braki = array_filter($z['pozycje'], fn($zp) => $zp['przyjeto'] < $zp['zamowiono']);
    // Przyszło mniej → alert w zakupach. To ona decyduje: „reszta dojedzie” (czeka dalej) albo „reszty nie będzie” (zamyka).
    if (!$braki) { $z['status'] = 'przyjete'; $z['alert'] = false; }
    else { $z['status'] = 'braki'; $z['alert'] = true; }
    $z['zmieniono'] = teraz();
    $zam[$i] = $z;
    zapisz('ruchy', $ruchy);
    zapisz('zamowienia', $zam);
    ok(['zamowienie' => $z]);
}
// osoba od zakupów: decyzja przy brakach / zamknięcie zamówienia.
if ($action === 'zamowienie') {
    wymagaj('droga', 'zamow');
    $zam = zamowienia();
    $i = zamowienieIndeks($zam, tekst($b['id'] ?? '', 30));
    $akcja = (string)($b['akcja'] ?? '');
    $z = $zam[$i];
    if ($akcja === 'wyslane') { // mail do dostawcy wysłany → zamówione (widać na Hali 1 i w „W drodze”)
        if ($z['status'] !== 'w_trakcie') fail(409, 'To zamówienie jest już wysłane.');
        $zam[$i]['status'] = 'w_drodze'; $zam[$i]['wyslano'] = teraz();
    }
    elseif ($akcja === 'cofnij') { // z „W trakcie” z powrotem do „Zamówić już” — zamówienie znika
        if ($z['status'] !== 'w_trakcie') fail(409, 'Cofnąć można tylko zamówienie w trakcie (jeszcze niewysłane).');
        array_splice($zam, $i, 1); zapisz('zamowienia', $zam); ok();
    }
    elseif ($akcja === 'termin') {
        $t = tekst($b['termin'] ?? '', 10);
        if ($t !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $t)) fail(400, 'Podaj datę dostawy.');
        $zam[$i]['termin'] = $t;
    }
    elseif ($akcja === 'cofnij_wyslane') { // „Zamówione” z powrotem do „W trakcie” (np. mail jednak nie poszedł)
        if ($z['status'] !== 'w_drodze' || $z['przyjecia'] !== []) fail(409, 'Cofnąć można tylko zamówione, do którego nic jeszcze nie przyszło.');
        $zam[$i]['status'] = 'w_trakcie'; $zam[$i]['wyslano'] = '';
    }
    elseif ($akcja === 'otworz') { // zamknięte („reszty nie będzie”) → znowu czekamy na resztę
        if ($z['status'] !== 'zamkniete') fail(409, 'Otworzyć ponownie można tylko zamknięte zamówienie.');
        $zam[$i]['status'] = stanZamowienia($z);
    }
    elseif ($akcja === 'braki') { // „reszta dojedzie” cofnięte → znowu alert „przyszło mniej”
        if ($z['status'] !== 'czesciowo' || $z['przyjecia'] === []) fail(409, 'Tego nie da się cofnąć.');
        $zam[$i]['status'] = 'braki'; $zam[$i]['alert'] = true;
    }
    elseif ($akcja === 'zamknij') { $zam[$i]['status'] = 'zamkniete'; $zam[$i]['alert'] = false; }
    elseif ($akcja === 'czekaj') { $zam[$i]['status'] = 'czesciowo'; $zam[$i]['alert'] = false; }
    elseif ($akcja === 'usun' && $zam[$i]['przyjecia'] === []) { array_splice($zam, $i, 1); zapisz('zamowienia', $zam); ok(); }
    else fail(400, 'Nieznana akcja.');
    $zam[$i]['zmieniono'] = teraz();
    zapisz('zamowienia', $zam);
    ok(['zamowienie' => $zam[$i]]);
}
// Hala 1: dostawa bez zamówienia w systemie.
if ($action === 'dostawa') {
    wymagaj('przyjecie');
    $prod = produkty();
    $poz = pozycje($b['pozycje'] ?? [], $prod);
    if (!$poz) fail(400, 'Dodaj co najmniej jeden produkt z ilością.');
    $ruchy = czytaj('ruchy');
    $id = 'd' . date('ymdHis') . bin2hex(random_bytes(2));
    $uwagi = tekst($b['uwagi'] ?? '', 150);
    foreach ($poz as $p) dopiszRuch($ruchy, "$id:" . klucz($p['sku']), 'dostawa', $p['sku'], $p['ilosc'], 'Dostawa bez zamówienia' . ($uwagi ? ": $uwagi" : ''), $kto);
    zapisz('ruchy', $ruchy);
    ok();
}
// Hala 1: strata (zniszczone, uszkodzone, zaginione).
if ($action === 'strata') {
    wymagaj('strata');
    $prod = produkty();
    $k = klucz(tekst($b['sku'] ?? '', 60));
    $il = calk($b['ilosc'] ?? 0);
    if (!isset($prod[$k]) || $il <= 0) fail(400, 'Podaj produkt i ilość.');
    $ruchy = czytaj('ruchy');
    $kRuchu = 's' . date('ymdHis') . bin2hex(random_bytes(2));
    dopiszRuch($ruchy, $kRuchu, 'strata', $prod[$k]['sku'], -$il, 'Strata: ' . (tekst($b['powod'] ?? '', 150) ?: 'bez powodu'), $kto);
    zapisz('ruchy', $ruchy);
    ok(['klucz' => $kRuchu]);
}
// Hala 1: remanent — naliczona ilość; różnica do stanu w systemie idzie jako korekta.
if ($action === 'remanent') {
    wymagaj('remanent');
    $prod = produkty();
    $stan = [];
    foreach (stany() as $s) $stan[klucz($s['sku'])] = $s['stan'];
    $ruchy = czytaj('ruchy');
    $id = 'r' . date('ymdHis');
    $zmiany = 0;
    foreach (pozycje($b['pozycje'] ?? [], $prod, true) as $p) {
        $k = klucz($p['sku']);
        $roznica = $p['ilosc'] - ($stan[$k] ?? 0);
        // Zapisujemy też zgodność (różnica 0) — to znak, że produkt jest policzony; od tej chwili sprzedaż odejmuje z naliczonej ilości.
        dopiszRuch($ruchy, "$id:$k", 'korekta', $p['sku'], $roznica, "Remanent: naliczono {$p['ilosc']}, w systemie było " . ($stan[$k] ?? 0) . (abs($roznica) < 0.001 ? ' — zgadza się' : '') . (($u = tekst($b['uwagi'] ?? '', 120)) ? " ($u)" : ''), $kto);
        if (abs($roznica) >= 0.001) $zmiany++;
    }
    zapisz('ruchy', $ruchy);
    ok(['zmiany' => $zmiany, 'id' => $id]);
}

// Cofnięcie ostatniego przyjęcia dostawy (pomyłka w ilości) — ruchy tego przyjęcia znikają, zamówienie wraca do „w dostawie”.
if ($action === 'przyjecie_cofnij') {
    wymagaj('przyjecie');
    $zam = zamowienia();
    $i = zamowienieIndeks($zam, tekst($b['id'] ?? '', 30));
    $z = $zam[$i];
    if ($z['przyjecia'] === []) fail(409, 'To zamówienie nie ma przyjęć.');
    if ($z['status'] === 'zamkniete') fail(409, 'Zamówienie jest zamknięte — najpierw otwórz je ponownie.');
    $nr = count($z['przyjecia']);
    $ostatnie = array_pop($z['przyjecia']);
    foreach ($ostatnie['pozycje'] as $p) {
        foreach ($z['pozycje'] as $j => $zp) if (klucz($zp['sku']) === klucz($p['sku'])) $z['pozycje'][$j]['przyjeto'] = max(0, $zp['przyjeto'] - $p['ilosc']);
    }
    $z['pozycje'] = array_values(array_filter($z['pozycje'], fn($zp) => $zp['zamowiono'] > 0 || $zp['przyjeto'] > 0));
    $ruchy = czytaj('ruchy');
    $prefiks = "p:{$z['id']}:$nr:";
    foreach (array_keys($ruchy) as $k) if (str_starts_with((string)$k, $prefiks)) unset($ruchy[$k]);
    $z['status'] = stanZamowienia($z) === 'przyjete' ? 'przyjete' : ($z['przyjecia'] === [] ? 'w_drodze' : 'czesciowo');
    $z['alert'] = false;
    $z['zmieniono'] = teraz();
    $zam[$i] = $z;
    zapisz('ruchy', $ruchy);
    zapisz('zamowienia', $zam);
    ok(['zamowienie' => $z]);
}
// Cofnięcie ruchu z panelu: strata, korekta z remanentu, dostawa bez zamówienia. Sprzedaży/zwrotów z n8n i przyjęć do zamówień nie cofamy tu.
if ($action === 'ruch_cofnij') {
    $ruchy = czytaj('ruchy');
    $k = tekst($b['klucz'] ?? '', 160);
    if (!isset($ruchy[$k])) fail(404, 'Nie ma takiego ruchu (może już cofnięty).');
    $r = $ruchy[$k];
    $wolno = in_array($r['typ'], ['strata', 'korekta'], true) || ($r['typ'] === 'dostawa' && str_starts_with($k, 'd'));
    if (!$wolno) fail(409, 'Tego ruchu nie cofa się w dzienniku (sprzedaż i zwroty idą z Sellasist, przyjęcia — w zamówieniu).');
    $swiezaStrata = $r['typ'] === 'strata' && $r['kto'] === $kto && strtotime($r['t']) > time() - 3600;
    if (!$swiezaStrata) wymagaj('dziennik');
    unset($ruchy[$k]);
    zapisz('ruchy', $ruchy);
    ok();
}
// Cofnięcie całego remanentu (wszystkie korekty z jednego zapisu).
if ($action === 'remanent_cofnij') {
    wymagaj('remanent');
    $id = tekst($b['id'] ?? '', 30);
    if (!preg_match('/^r\d{12}$/', $id)) fail(400, 'Zły remanent.');
    $ruchy = czytaj('ruchy');
    $ile = 0;
    foreach (array_keys($ruchy) as $k) if (str_starts_with((string)$k, "$id:")) { unset($ruchy[$k]); $ile++; }
    zapisz('ruchy', $ruchy);
    ok(['cofniete' => $ile]);
}
// Admin: produkty i warianty z Inputu (public/api/seed/produkty.json, generowany z Input.xlsx: zest_produktow, zest_wariantow, Zakupy).
// Dopisuje brakujące; istniejącym ustawia grupę, kategorię, EAN i warianty (paczki). Dostawcę z Inputu wpisuje tam, gdzie panel go nie zna.
// Nowych dostawców z Inputu dopisuje do Ustawień → Dostawcy (mail testowy, 4 dni).
if ($action === 'import_cennik' || $action === 'import_produktow') {
    wymagaj();
    $seed = json_decode((string)@file_get_contents(__DIR__ . '/seed/produkty.json'), true);
    if (!is_array($seed)) fail(503, 'Brak pliku z produktami (Input).');
    $prod = produkty();
    $nowe = 0; $uzupelnione = 0; $dostawcyInput = [];
    foreach ($seed as $x) {
        $k = klucz((string)($x['sku'] ?? ''));
        if ($k === '') continue;
        $warianty = [];
        foreach ((array)($x['warianty'] ?? []) as $w) {
            $vs = tekst($w[0] ?? '', 60); $il = (float)($w[1] ?? 0);
            if ($vs !== '' && $il > 0) $warianty[] = [$vs, $il, tekst($w[2] ?? '', 20)];
        }
        $dost = tekst($x['dostawca'] ?? '', 40);
        if ($dost !== '' && $dost !== 'Firma') $dostawcyInput[$dost] = true;
        if (isset($prod[$k])) {
            $prod[$k]['grupa'] = tekst($x['grupa'] ?? '', 60);
            $prod[$k]['kategoria'] = tekst($x['kategoria'] ?? '', 120);
            $prod[$k]['warianty'] = $warianty;
            $prod[$k]['ean'] = tekst($x['ean'] ?? '', 20);
            if ($dost !== '' && in_array($prod[$k]['dostawca'] ?? '', ['', 'Firma', 'Do ustalenia'], true)) $prod[$k]['dostawca'] = $dost;
            if (($prod[$k]['opis'] ?? '') === '') $prod[$k]['opis'] = tekst($x['opis'] ?? '', 200);
            $uzupelnione++;
            continue;
        }
        $prod[$k] = nowyProdukt(['sku' => $x['sku'], 'dostawca' => $dost ?: 'Firma', 'opis' => $x['opis'] ?? '', 'kategoria' => $x['kategoria'] ?? '', 'grupa' => $x['grupa'] ?? ''])
            + ['warianty' => $warianty, 'ean' => tekst($x['ean'] ?? '', 20)];
        $nowe++;
    }
    zapisz('produkty', $prod);
    $u = ustawienia();
    $znani = array_map(fn($d) => mb_strtolower($d['nazwa']), $u['dostawcy']);
    $dopisani = [];
    foreach (array_keys($dostawcyInput) as $d) if (!in_array(mb_strtolower($d), $znani, true)) { $u['dostawcy'][] = ['nazwa' => $d, 'email' => 'zakupy@twojafirma.pl', 'dni' => 4]; $dopisani[] = $d; }
    zapisz('ustawienia', $u);
    $opis = saPrzelicz();
    ok(['nowe' => $nowe, 'uzupelnione' => $uzupelnione, 'dostawcy' => $dopisani, 'opis' => $opis]);
}
// Przypisanie kodu/nazwy z Sellasist do produktu (np. niemiecka nazwa z Amazona → AB28, paczka 10 szt. → 10).
if ($action === 'oferta_sprawdzona') {
    wymagaj('powiazania', 'produkty');
    $spr = czytaj('sprawdzone');
    $k = mb_strtolower(tekst($b['klucz'] ?? '', 300));
    if ($k === '') fail(400, 'Brak oferty.');
    if (!empty($b['cofnij'])) unset($spr[$k]); else $spr[$k] = ['kto' => $kto, 'kiedy' => teraz()];
    zapisz('sprawdzone', $spr);
    ok();
}
if ($action === 'mapowanie') {
    wymagaj('produkty', 'powiazania');
    $kod = mb_strtolower(tekst($b['klucz'] ?? '', 300));
    if ($kod === '') fail(400, 'Brak kodu.');
    $map = czytaj('mapowania');
    if (!empty($b['usun'])) unset($map[$kod]);
    else {
        $prod = produkty();
        $sku = klucz(tekst($b['sku'] ?? '', 60));
        if (!isset($prod[$sku])) fail(400, 'Nie ma takiego SKU w produktach.');
        $map[$kod] = ['sku' => $prod[$sku]['sku'], 'il' => max(0, liczba($b['ilosc'] ?? 1)), 'kto' => $kto, 'kiedy' => teraz()];
    }
    zapisz('mapowania', $map);
    ok(['opis' => saPrzelicz()]);
}
if ($action === 'produkt') {
    wymagaj('produkty');
    $prod = produkty();
    $p = nowyProdukt($b);
    if ($p['sku'] === '' || $p['dostawca'] === '') fail(400, 'Podaj SKU i dostawcę.');
    $k = klucz($p['sku']);
    if (!empty($b['nowy']) && isset($prod[$k])) fail(409, 'Taki SKU już jest.');
    if (isset($prod[$k])) {
        if (!isset($b['kategoria'])) $p['kategoria'] = $prod[$k]['kategoria'] ?? '';
        if (!isset($b['grupa'])) $p['grupa'] = $prod[$k]['grupa'] ?? '';
    }
    $prod[$k] = array_merge($prod[$k] ?? [], $p);
    zapisz('produkty', $prod);
    ok();
}
// ---------- Tylko admin: konta, dostępy, ustawienia, klucz n8n ----------
wymagaj();
if ($action === 'uzytkownik') {
    $lista = uzytkownicy();
    $id = tekst($b['id'] ?? '', 20);
    if (!empty($b['usun'])) {
        if ($id === $ja['id']) fail(400, 'Nie możesz usunąć własnego konta.');
        zapisz('uzytkownicy', array_values(array_filter($lista, fn($u) => $u['id'] !== $id)));
        zapisz('sesje', array_values(array_filter(czytaj('sesje'), fn($s) => $s['user'] !== $id)));
        ok();
    }
    $l = login((string)($b['login'] ?? ''));
    $r = (string)($b['rola'] ?? '');
    if (!isset(ROLE[$r])) fail(400, 'Wybierz rolę.');
    foreach ($lista as $u) if ($u['login'] === $l && $u['id'] !== $id) fail(409, 'Taki login już jest.');
    if ($id === '') {
        $lista[] = ['id' => bin2hex(random_bytes(6)), 'login' => $l, 'imie' => tekst($b['imie'] ?? '', 60) ?: $l, 'rola' => $r, 'dostepy' => PRESETY[$r] ?? [],
            'hash' => haslo((string)($b['haslo'] ?? '')), 'utworzono' => teraz()];
    } else {
        $jest = false;
        foreach ($lista as &$u) {
            if ($u['id'] !== $id) continue;
            $jest = true;
            if ($id === $ja['id'] && $r !== 'admin') fail(400, 'Nie odbieraj sobie roli administratora.');
            if ($u['rola'] !== $r) $u['dostepy'] = PRESETY[$r] ?? []; // zmiana roli = startowy zestaw dostępów tej roli
            $u['login'] = $l; $u['imie'] = tekst($b['imie'] ?? '', 60) ?: $l; $u['rola'] = $r;
            if (($b['haslo'] ?? '') !== '') $u['hash'] = haslo((string)$b['haslo']);
        }
        unset($u);
        if (!$jest) fail(404, 'Nie ma takiego konta.');
    }
    zapisz('uzytkownicy', $lista);
    ok(['uzytkownicy' => array_map('jawny', $lista)]);
}
if ($action === 'dostepy') {
    $lista = uzytkownicy();
    $id = tekst($b['id'] ?? '', 20);
    $nowe = array_values(array_intersect(FUNKCJE, is_array($b['dostepy'] ?? null) ? $b['dostepy'] : []));
    $jest = false;
    foreach ($lista as &$u) if ($u['id'] === $id && $u['rola'] !== 'admin') { $u['dostepy'] = $nowe; $jest = true; }
    unset($u);
    if (!$jest) fail(404, 'Nie ma takiego konta (admin ma zawsze wszystko).');
    zapisz('uzytkownicy', $lista);
    ok(['uzytkownicy' => array_map('jawny', $lista)]);
}
if ($action === 'ustawienia') {
    $u = ustawienia();
    foreach (['progCzerwony', 'progPomaranczowy', 'progNiebieski'] as $p) if (isset($b[$p])) $u[$p] = max(0, min(5, liczba($b[$p])));
    if (isset($b['tygodnie'])) $u['tygodnie'] = max(1, min(26, liczba($b['tygodnie'])));
    if (isset($b['dniDostawy'])) $u['dniDostawy'] = max(0, min(90, calk($b['dniDostawy'])));
    if (isset($b['dataStartu']) && ($d = data($b['dataStartu']))) $u['dataStartu'] = $d;
    if (isset($b['statusyPomijane'])) $u['statusyPomijane'] = tekst($b['statusyPomijane'], 300);
    if (isset($b['statusyWyslane'])) $u['statusyWyslane'] = tekst($b['statusyWyslane'], 300);
    if (isset($b['statusyZwrot'])) $u['statusyZwrot'] = tekst($b['statusyZwrot'], 300);
    if (is_array($b['dostawcy'] ?? null)) {
        $lista = [];
        foreach ($b['dostawcy'] as $d) {
            $nazwa = tekst($d['nazwa'] ?? '', 40);
            $email = tekst($d['email'] ?? '', 120);
            if ($nazwa === '') continue;
            if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) fail(400, "Zły adres e-mail przy dostawcy $nazwa.");
            $lista[] = ['nazwa' => $nazwa, 'email' => $email, 'dni' => max(0, min(90, calk($d['dni'] ?? 4)))];
        }
        if (!$lista) fail(400, 'Musi zostać co najmniej jeden dostawca.');
        $u['dostawcy'] = $lista;
    }
    zapisz('ustawienia', $u);
    if (isset($b['statusyPomijane']) || isset($b['statusyWyslane']) || isset($b['statusyZwrot'])) saPrzelicz();
    ok(['ustawienia' => ustawieniaJawne($u)]);
}
if ($action === 'token') {
    $token = bin2hex(random_bytes(24));
    $u = ustawienia();
    $u['tokenHash'] = hash('sha256', $token);
    zapisz('ustawienia', $u);
    ok(['token' => $token]);
}
fail(404, 'Nieznana akcja.');
