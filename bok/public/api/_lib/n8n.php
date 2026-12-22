<?php
declare(strict_types=1);

// Połączenie z n8n w obie strony.
//
//  n8n → panel:  POST /api/?action=n8n_ingest, nagłówek „Authorization: Bearer <token>".
//                Workflow v8 wysyła tu każdą przetworzoną wiadomość: treść, szkic AI,
//                dane zamówienia z SellAsist, kolejkę. Panel trzyma tylko skrót tokenu.
//  panel → n8n:  POST na webhook „BOK — wysyłka z panelu", nagłówek „X-BOK-Panel-Secret".
//                n8n wysyła mail ze skrzynki, z której przyszła wiadomość, i zapisuje
//                odpowiedź w arkuszu `Wiadomości` (pamięć wątku dla modelu).

function sprawdzTokenN8n(array $config): void {
    $header = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if ($header === '' && function_exists('getallheaders')) {
        foreach (getallheaders() as $name => $value) if (strtolower((string)$name) === 'authorization') $header = (string)$value;
    }
    $token = preg_match('/^Bearer\s+(\S+)$/i', trim($header), $m) ? $m[1] : '';
    // Część konfiguracji Apache/PHP-FPM gubi nagłówek Authorization. Zapasowo: X-BOK-Token.
    if ($token === '') $token = trim((string)($_SERVER['HTTP_X_BOK_TOKEN'] ?? ''));
    $expected = (string)($config['n8n_token_hash'] ?? '');
    if ($token === '' || $expected === '' || !hash_equals($expected, skrot($token))) fail(401, 'Nieprawidłowy token n8n.');
}

function obsluzN8n(string $action, string $method, array $config): never {
    sprawdzTokenN8n($config);
    if ($action === 'n8n_ping') respond(['ok' => true, 'panel' => 'bok', 'czas' => iso(teraz())]);
    if ($action === 'n8n_ingest' && $method === 'POST') {
        $b = body();
        $lista = isset($b['wiadomosci']) && is_array($b['wiadomosci']) ? array_slice($b['wiadomosci'], 0, 50) : [$b];
        $wyniki = [];
        foreach ($lista as $item) {
            if (!is_array($item)) fail(400, 'Nieprawidłowa wiadomość.');
            $wyniki[] = przyjmijWiadomosc($item);
        }
        ustaw('ostatni_ingest', teraz());
        respond(count($wyniki) === 1 && !isset($b['wiadomosci']) ? $wyniki[0] : ['ok' => true, 'wyniki' => $wyniki]);
    }
    fail(404, 'Nieznana operacja n8n.');
}

// Jedna wiadomość klienta z n8n. Zwraca stan rozmowy po przyjęciu.
// Dwa wywołania z tą samą sprawą naraz (dwa przebiegi n8n) kończą się
// konfliktem unikalności — wtedy jedno powtarzamy, już jako dopisanie.
function przyjmijWiadomosc(array $j): array {
    for ($proba = 0; $proba < 2; $proba++) {
        try { return przyjmijWiadomoscRaz($j); }
        catch (PDOException $e) {
            if (baza()->inTransaction()) baza()->rollBack();
            if ($proba === 0 && in_array((string)$e->getCode(), ['23000', '23505'], true)) continue;
            error_log('[bok] ingest: ' . $e->getMessage());
            fail(500, 'Nie udało się zapisać wiadomości.');
        }
    }
    fail(500, 'Nie udało się zapisać wiadomości.');
}

function przyjmijWiadomoscRaz(array $j): array {
    $msgId = tekst($j['msg_id'] ?? '', 500);
    $sprawa = tekst($j['sprawa_id'] ?? '', 500) ?: $msgId;
    if ($msgId === '' || $sprawa === '') fail(400, 'Brak msg_id albo sprawa_id.');
    $kolejka = in_array($j['kolejka'] ?? '', KOLEJKI, true) ? (string)$j['kolejka'] : 'sprawdzenie';
    $kiedy = czasZ($j['otrzymano'] ?? $j['przyjeto'] ?? '');
    $tresc = tekst($j['tresc'] ?? '', 60000);
    $temat = tekst($j['temat'] ?? '', 500);

    $pdo = baza();
    $pdo->beginTransaction();
    $msgKlucz = skrot('in|' . $msgId);
    $juz = jeden('SELECT w.rozmowa_id, r.status FROM wiadomosci w JOIN rozmowy r ON r.id = w.rozmowa_id WHERE w.msg_klucz = ?', [$msgKlucz]);
    if ($juz) {
        $pdo->commit();
        return ['ok' => true, 'duplikat' => true, 'rozmowa_id' => (int)$juz['rozmowa_id'], 'status' => $juz['status']];
    }

    $meta = array_filter([
        'intencja' => tekst($j['ai_intencja'] ?? '', 64),
        'pewnosc' => is_numeric($j['ai_pewnosc'] ?? null) ? (float)$j['ai_pewnosc'] : null,
        'dzialanie' => tekst($j['dzialanie'] ?? '', 32),
        'obietnica' => tekst($j['obietnica'] ?? '', 500),
        'obietnica_termin' => tekst($j['obietnica_termin'] ?? '', 32),
        'brak_wiedzy' => tekst($j['brak_wiedzy'] ?? '', 1000),
        'zmiana_zewnetrzna' => tekst($j['zmiana_zewnetrzna'] ?? '', 1000),
        'zmiana_decyzja' => tekst($j['zmiana_decyzja'] ?? '', 1000),
        'kandydaci' => is_array($j['kandydaci'] ?? null) ? array_slice($j['kandydaci'], 0, 5) : null,
        'ma_zalaczniki' => !empty($j['ma_zalaczniki']),
        'login' => tekst($j['login'] ?? '', 120),
        'jezyk' => tekst($j['ai_jezyk'] ?? '', 8),
        // Sprawa z importu testowego (Ustawienia → Import testowy). Wysyłka jest dla niej wyłączona.
        'import' => tekst($j['_import'] ?? '', 32),
    ], fn($v) => $v !== null && $v !== '' && $v !== false);
    $zam = is_array($j['zamowienie'] ?? null) ? $j['zamowienie'] : null;
    if ($zam && isset($zam['link_sledzenia'])) $zam['link_sledzenia'] = bezpiecznyLink((string)$zam['link_sledzenia']) ?: null;
    $zamowienie = $zam ? json_encode($zam, JSON_UNESCAPED_UNICODE) : null;
    $pola = [
        'kolejka' => $kolejka,
        'rodzaj' => tekst($j['rodzaj'] ?? '', 32),
        'kanal' => strtolower(tekst($j['kanal'] ?? '', 32)),
        'konto' => strtolower(tekst($j['konto'] ?? '', 190)),
        'konto_platformy' => tekst($j['konto_platformy'] ?? '', 190),
        'kanal_odpowiedzi' => in_array($j['kanal_odpowiedzi'] ?? '', ['mail', 'panel'], true) ? (string)$j['kanal_odpowiedzi'] : '',
        'do_kogo' => tekst($j['do_kogo'] ?? '', 1000),
        'link_panel' => bezpiecznyLink(tekst($j['link_panel'] ?? '', 1000)),
        'klient' => tekst($j['klient'] ?? '', 255),
        'temat' => $temat,
        'temat_odpowiedzi' => tekst($j['temat_odpowiedzi'] ?? '', 500),
        'szkic_ai' => tekst($j['sugestia_ai'] ?? '', 60000),
        'instrukcja' => tekst($j['instrukcja'] ?? '', 4000),
        'powody' => tekst($j['powody'] ?? '', 4000),
        'meta' => json_encode($meta, JSON_UNESCAPED_UNICODE),
    ];
    $orderId = tekst($j['order_id'] ?? '', 64);

    $rozmowa = jeden('SELECT * FROM rozmowy WHERE sprawa_klucz = ?', [skrot($sprawa)]);
    $nowa = !$rozmowa;
    if ($nowa) {
        // Nowa sprawa. Podziękowanie bez pytania (kolejka „zamkniete") od razu ląduje w zamkniętych.
        $status = $kolejka === 'zamkniete' ? 'zamknieta' : 'do_odpisania';
        $kolumny = array_merge($pola, [
            'sprawa_klucz' => skrot($sprawa), 'sprawa_id' => $sprawa, 'status' => $status,
            'order_id' => $orderId, 'zamowienie' => $zamowienie, 'ostatnia_od' => 'klient',
            'ostatnia_wiadomosc' => $kiedy, 'utworzono' => teraz(), 'zmieniono' => teraz(),
            'zamknieta' => $status === 'zamknieta' ? teraz() : null,
        ]);
        q('INSERT INTO rozmowy (' . implode(', ', array_keys($kolumny)) . ') VALUES (' . implode(', ', array_fill(0, count($kolumny), '?')) . ')', array_values($kolumny));
        $rozmowaId = (int)$pdo->lastInsertId();
        zaimportujHistorie($rozmowaId, $sprawa, is_array($j['historia_watku'] ?? null) ? $j['historia_watku'] : []);
        zdarzenie($rozmowaId, null, 'nowa', $status === 'zamknieta' ? 'Automat: samo podziękowanie — zamknięte bez odpowiedzi.' : 'Nowa sprawa z ' . ($pola['kanal'] ?: 'nieznanego kanału') . '.');
    } else {
        $rozmowaId = (int)$rozmowa['id'];
        $przed = (string)$rozmowa['status'];
        if ($kolejka === 'zamkniete') {
            // Podziękowanie zamyka rozmowę, w której już odpowiedzieliśmy. Gdy klient
            // czeka jeszcze na odpowiedź (do_odpisania), nie zamykamy mu sprawy za plecami.
            $status = $przed === 'w_trakcie' ? 'zamknieta' : $przed;
            q('UPDATE rozmowy SET status = ?, ostatnia_od = ?, ostatnia_wiadomosc = ?, zmieniono = ?, zamknieta = ? WHERE id = ?',
                [$status, 'klient', $kiedy, teraz(), $status === 'zamknieta' ? ($rozmowa['zamknieta'] ?: teraz()) : null, $rozmowaId]);
            if ($status !== $przed) zdarzenie($rozmowaId, null, 'zamknieta', 'Automat: klient podziękował — rozmowa zamknięta.');
        } else {
            $status = 'do_odpisania';
            $set = $pola + ['status' => $status, 'ostatnia_od' => 'klient', 'ostatnia_wiadomosc' => $kiedy, 'zmieniono' => teraz(), 'zamknieta' => null];
            if ($orderId !== '') $set['order_id'] = $orderId;
            if ($zamowienie !== null) $set['zamowienie'] = $zamowienie;
            q('UPDATE rozmowy SET ' . implode(', ', array_map(fn($k) => "$k = ?", array_keys($set))) . ' WHERE id = ?', [...array_values($set), $rozmowaId]);
            if ($przed === 'zamknieta') zdarzenie($rozmowaId, null, 'ponownie', 'Klient napisał w zamkniętej rozmowie — wraca do odpisania.');
            elseif ($przed === 'w_trakcie') zdarzenie($rozmowaId, null, 'wiadomosc', 'Klient odpisał — wraca do odpisania.');
        }
    }
    q('INSERT INTO wiadomosci (rozmowa_id, msg_klucz, msg_id, kierunek, zrodlo, temat, tresc, status, utworzono) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$rozmowaId, $msgKlucz, $msgId, 'in', 'klient', $temat, $tresc, '', $kiedy]);
    $pdo->commit();
    return ['ok' => true, 'duplikat' => false, 'nowa' => $nowa, 'rozmowa_id' => $rozmowaId, 'status' => $status];
}

// Przy pierwszej wiadomości sprawy n8n podaje wcześniejsze wpisy wątku z arkusza
// (`historia_watku`, do 20). Dzięki temu rozmowa zaczęta przed panelem ma całą historię.
function zaimportujHistorie(int $rozmowaId, string $sprawa, array $historia): void {
    foreach (array_slice($historia, -20) as $h) {
        if (!is_array($h)) continue;
        $tresc = tekst($h['body'] ?? '', 20000);
        if ($tresc === '') continue;
        $kier = ($h['direction'] ?? 'in') === 'out' ? 'out' : 'in';
        $kiedy = czasZ($h['created_at'] ?? '');
        $klucz = skrot('hist|' . $sprawa . '|' . $kiedy . '|' . $kier . '|' . $tresc);
        if (jeden('SELECT id FROM wiadomosci WHERE msg_klucz = ?', [$klucz])) continue;
        q('INSERT INTO wiadomosci (rozmowa_id, msg_klucz, kierunek, zrodlo, temat, tresc, status, utworzono) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [$rozmowaId, $klucz, $kier, 'historia', tekst($h['subject'] ?? '', 500), $tresc, $kier === 'out' ? 'wyslane' : '', $kiedy]);
    }
}

// ── panel → n8n ─────────────────────────────────────────────────────────
// Zwraca: ok, http, dane, blad, nieznany. „nieznany" = połączenie było, ale
// odpowiedź nie przyszła — mail MÓGŁ wyjść. Taki wynik nie może być ponawiany
// automatycznie, bo klient dostałby dwie wiadomości.
function wywolajN8n(array $config, array $payload, int $timeout = 45): array {
    $url = (string)($config['n8n_webhook_url'] ?? '');
    $secret = (string)($config['n8n_webhook_secret'] ?? '');
    if ($url === '' || $secret === '') return ['ok' => false, 'http' => 0, 'dane' => null, 'blad' => 'W ustawieniach brakuje adresu albo sekretu webhooka n8n.', 'nieznany' => false];
    if (isset($config['n8n_timeout'])) $timeout = max(1, (int)$config['n8n_timeout']);
    if (!function_exists('curl_init')) return ['ok' => false, 'http' => 0, 'dane' => null, 'blad' => 'Serwer nie ma rozszerzenia cURL.', 'nieznany' => false];
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'X-BOK-Panel-Secret: ' . $secret],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ]);
    $raw = curl_exec($ch);
    $errno = curl_errno($ch);
    $error = curl_error($ch);
    $http = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $polaczono = (float)curl_getinfo($ch, CURLINFO_PRETRANSFER_TIME) > 0;
    curl_close($ch);
    if ($raw === false) {
        $nieznany = $polaczono && $errno === 28;
        return ['ok' => false, 'http' => 0, 'dane' => null, 'nieznany' => $nieznany,
            'blad' => $nieznany ? 'n8n nie odpowiedział na czas.' : 'Brak połączenia z n8n: ' . $error];
    }
    $dane = json_decode((string)$raw, true);
    $dane = is_array($dane) ? $dane : null;
    if ($http >= 200 && $http < 300 && $dane && !empty($dane['ok'])) return ['ok' => true, 'http' => $http, 'dane' => $dane, 'blad' => '', 'nieznany' => false];
    $opis = $dane['blad'] ?? $dane['message'] ?? $dane['error'] ?? mb_substr(trim(strip_tags((string)$raw)), 0, 300);
    // 5xx bez naszego `ok` w odpowiedzi = przepływ padł w trakcie i nie wiemy,
    // na którym węźle — może już po wysłaniu maila. Wtedy „nie wiadomo", nie „nie wyszedł".
    $nieznany = $http >= 500 && !($dane && array_key_exists('ok', $dane));
    return ['ok' => false, 'http' => $http, 'dane' => $dane, 'nieznany' => $nieznany, 'blad' => 'n8n: ' . ($opis !== '' ? $opis : 'błąd HTTP ' . $http)];
}
