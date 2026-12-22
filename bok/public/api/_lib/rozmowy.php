<?php
declare(strict_types=1);

// Rozmowy: lista, szczegóły i wszystko, co operator robi w rozmowie.
//
// Statusy:
//   do_odpisania — klient czeka na naszą odpowiedź (nowa sprawa albo klient odpisał),
//   w_trakcie    — odpowiedzieliśmy, rozmowa otwarta, czekamy na klienta,
//   zamknieta    — operator kliknął „Zamknij rozmowę" (albo automat: samo podziękowanie).
// Wiadomość klienta w zamkniętej rozmowie otwiera ją z powrotem (n8n.php).

function rozmowaPubliczna(array $r, bool $pelna = false): array {
    $out = [
        'id' => (int)$r['id'], 'sprawa_id' => $r['sprawa_id'], 'status' => $r['status'], 'kolejka' => $r['kolejka'],
        'rodzaj' => $r['rodzaj'], 'kanal' => $r['kanal'], 'konto' => $r['konto'], 'konto_platformy' => $r['konto_platformy'],
        'kanal_odpowiedzi' => $r['kanal_odpowiedzi'], 'do_kogo' => $r['do_kogo'], 'link_panel' => $r['link_panel'],
        'klient' => $r['klient'], 'temat' => $r['temat'], 'order_id' => $r['order_id'],
        'przypisana_do' => $r['przypisana_do'] !== null ? (int)$r['przypisana_do'] : null,
        'ostatnia_od' => $r['ostatnia_od'], 'ostatnia_wiadomosc' => iso($r['ostatnia_wiadomosc']),
        'utworzono' => iso($r['utworzono']), 'zamknieta' => iso($r['zamknieta']),
        'ma_szkic' => trim((string)$r['szkic_ai']) !== '',
        'test' => zImportu($r),
    ];
    if (isset($r['podglad'])) $out['podglad'] = mb_substr(preg_replace('/\s+/u', ' ', (string)$r['podglad']) ?? '', 0, 180);
    if (isset($r['liczba'])) $out['liczba_wiadomosci'] = (int)$r['liczba'];
    if ($pelna) {
        $out += [
            'temat_odpowiedzi' => $r['temat_odpowiedzi'], 'szkic_ai' => (string)$r['szkic_ai'],
            'szkic_operatora' => $r['szkic_operatora'], 'instrukcja' => (string)$r['instrukcja'], 'powody' => (string)$r['powody'],
            'zamowienie' => $r['zamowienie'] ? json_decode((string)$r['zamowienie'], true) : null,
            'meta' => $r['meta'] ? (json_decode((string)$r['meta'], true) ?: []) : [],
        ];
    }
    return $out;
}

function liczniki(?int $userId): array {
    $out = ['do_odpisania' => 0, 'w_trakcie' => 0, 'zamknieta' => 0, 'moje' => 0, 'amazon_reklamacje' => 0];
    foreach (wszystkie('SELECT status, COUNT(*) AS n FROM rozmowy GROUP BY status') as $row) $out[$row['status']] = (int)$row['n'];
    if ($userId) $out['moje'] = (int)(jeden("SELECT COUNT(*) AS n FROM rozmowy WHERE przypisana_do = ? AND status <> 'zamknieta'", [$userId])['n'] ?? 0);
    $out['amazon_reklamacje'] = (int)(jeden("SELECT COUNT(*) AS n FROM rozmowy WHERE " . WARUNEK_AMAZON_REKLAMACJE)['n'] ?? 0);
    return $out;
}

// Zakładka „Amazon reklamacje": otwarte reklamacje z Amazona. Te same rozmowy
// są też w „Do odpisania" / „W trakcie" — zakładka to tylko filtr, nie osobna kolejka.
const WARUNEK_AMAZON_REKLAMACJE = "kanal = 'amazon' AND rodzaj = 'reklamacja' AND status <> 'zamknieta'";

function listaRozmow(array $user): never {
    $status = (string)($_GET['status'] ?? 'do_odpisania');
    $where = [];
    $params = [];
    if ($status === 'moje') { $where[] = "r.przypisana_do = ? AND r.status <> 'zamknieta'"; $params[] = (int)$user['id']; }
    elseif ($status === 'amazon_reklamacje') $where[] = 'r.' . str_replace(' AND ', ' AND r.', WARUNEK_AMAZON_REKLAMACJE);
    elseif (in_array($status, STATUSY, true)) { $where[] = 'r.status = ?'; $params[] = $status; }
    $kanal = strtolower(tekst($_GET['kanal'] ?? '', 32));
    if ($kanal !== '') { $where[] = 'r.kanal = ?'; $params[] = $kanal; }
    $szukaj = tekst($_GET['q'] ?? '', 100);
    if ($szukaj !== '') {
        $like = '%' . mb_strtolower($szukaj) . '%';
        $where[] = "(LOWER(r.temat) LIKE ? OR LOWER(r.klient) LIKE ? OR LOWER(r.do_kogo) LIKE ? OR r.order_id LIKE ? OR EXISTS (SELECT 1 FROM wiadomosci s WHERE s.rozmowa_id = r.id AND LOWER(s.tresc) LIKE ?))";
        array_push($params, $like, $like, $like, $like, $like);
    }
    $limit = 50;
    $strona = max(0, (int)($_GET['strona'] ?? 0));
    // Domyślnie w „Do odpisania" czekające najdłużej na górze, w pozostałych od najnowszych.
    // `sort` (asc = najstarsze, desc = najnowsze) to wybór z listy nad rozmowami.
    $sort = (string)($_GET['sort'] ?? '');
    if (!in_array($sort, ['asc', 'desc'], true)) $sort = $status === 'do_odpisania' ? 'asc' : 'desc';
    $kolejnosc = 'r.ostatnia_wiadomosc ' . strtoupper($sort);
    $sql = 'SELECT r.*, (SELECT w.tresc FROM wiadomosci w WHERE w.rozmowa_id = r.id ORDER BY w.utworzono DESC, w.id DESC LIMIT 1) AS podglad,'
        . ' (SELECT COUNT(*) FROM wiadomosci c WHERE c.rozmowa_id = r.id) AS liczba FROM rozmowy r'
        . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . " ORDER BY $kolejnosc, r.id DESC LIMIT " . ($limit + 1) . ' OFFSET ' . ($strona * $limit);
    $rows = wszystkie($sql, $params);
    $kanaly = array_map(fn($r) => $r['kanal'], wszystkie("SELECT DISTINCT kanal FROM rozmowy WHERE kanal <> '' ORDER BY kanal"));
    respond([
        'rozmowy' => array_map('rozmowaPubliczna', array_slice($rows, 0, $limit)),
        'jest_wiecej' => count($rows) > $limit,
        'liczniki' => liczniki((int)$user['id']),
        'kanaly' => $kanaly,
        'ostatni_ingest' => iso(ustawienie('ostatni_ingest')),
    ]);
}

function pobierzRozmowe(int $id): array {
    $r = $id ? jeden('SELECT * FROM rozmowy WHERE id = ?', [$id]) : null;
    if (!$r) fail(404, 'Nie ma takiej rozmowy.');
    return $r;
}

function szczegolyRozmowy(int $id): never {
    $r = pobierzRozmowe($id);
    $wiadomosci = wszystkie('SELECT w.*, u.nazwa AS autor FROM wiadomosci w LEFT JOIN uzytkownicy u ON u.id = w.autor_id WHERE w.rozmowa_id = ? ORDER BY w.utworzono ASC, w.id ASC', [$id]);
    $zdarzenia = wszystkie('SELECT z.*, u.nazwa AS kto FROM zdarzenia z LEFT JOIN uzytkownicy u ON u.id = z.uzytkownik_id WHERE z.rozmowa_id = ? ORDER BY z.utworzono DESC, z.id DESC LIMIT 100', [$id]);
    respond([
        'rozmowa' => rozmowaPubliczna($r, true),
        'wiadomosci' => array_map(fn($w) => [
            'id' => (int)$w['id'], 'kierunek' => $w['kierunek'], 'zrodlo' => $w['zrodlo'], 'temat' => $w['temat'],
            'tresc' => $w['tresc'], 'status' => $w['status'], 'blad' => $w['blad'], 'autor' => $w['autor'],
            'utworzono' => iso($w['utworzono']),
        ], $wiadomosci),
        'zdarzenia' => array_map(fn($z) => ['id' => (int)$z['id'], 'typ' => $z['typ'], 'opis' => $z['opis'], 'kto' => $z['kto'], 'utworzono' => iso($z['utworzono'])], $zdarzenia),
        'uzytkownicy' => array_map(fn($u) => ['id' => (int)$u['id'], 'nazwa' => $u['nazwa']], wszystkie('SELECT id, nazwa FROM uzytkownicy WHERE aktywny = 1 ORDER BY nazwa')),
    ]);
}

function ustawStatus(int $id, string $status, ?int $userId, string $opis): void {
    q('UPDATE rozmowy SET status = ?, zmieniono = ?, zamknieta = ? WHERE id = ?', [$status, teraz(), $status === 'zamknieta' ? teraz() : null, $id]);
    zdarzenie($id, $userId, $status === 'zamknieta' ? 'zamknieta' : 'status', $opis);
}

const NAZWY_STATUSOW = ['do_odpisania' => 'Do odpisania', 'w_trakcie' => 'W trakcie', 'zamknieta' => 'Zamknięta'];

function obsluzRozmowy(string $action, string $method, array $user, array $config): void {
    $uid = (int)$user['id'];
    if ($action === 'rozmowy' && $method === 'GET') listaRozmow($user);
    if ($action === 'liczniki' && $method === 'GET') respond(['liczniki' => liczniki($uid), 'ostatni_ingest' => iso(ustawienie('ostatni_ingest'))]);
    if ($action === 'rozmowa' && $method === 'GET') szczegolyRozmowy((int)($_GET['id'] ?? 0));
    if ($method !== 'POST') return;
    $b = body();
    $id = (int)($b['id'] ?? 0);

    if ($action === 'zmien_status') {
        $r = pobierzRozmowe($id);
        $status = (string)($b['status'] ?? '');
        if (!in_array($status, STATUSY, true)) fail(400, 'Nieznany status.');
        if ($status !== $r['status']) {
            $notatka = tekst($b['notatka'] ?? '', 2000);
            $opis = ($status === 'zamknieta' ? 'Zamknął rozmowę' : 'Zmiana statusu na „' . NAZWY_STATUSOW[$status] . '"') . ($notatka !== '' ? ': ' . $notatka : '.');
            ustawStatus($id, $status, $uid, $opis);
        }
        szczegolyRozmowy($id);
    }
    if ($action === 'zamknij_wiele') {
        // Masowe zamykanie z listy. To samo co „Zamknij rozmowę" w każdej z osobna:
        // tylko status w panelu, nic nie idzie do klienta ani do n8n.
        $ids = array_values(array_unique(array_filter(array_map('intval', is_array($b['ids'] ?? null) ? $b['ids'] : []), fn($i) => $i > 0)));
        if (!$ids) fail(400, 'Nie zaznaczono rozmów.');
        if (count($ids) > 500) fail(400, 'Najwyżej 500 rozmów naraz.');
        $zamkniete = 0;
        foreach ($ids as $rid) {
            $r = jeden('SELECT id, status FROM rozmowy WHERE id = ?', [$rid]);
            if (!$r || $r['status'] === 'zamknieta') continue;
            ustawStatus($rid, 'zamknieta', $uid, 'Zamknął rozmowę (zamknięcie zbiorcze z listy).');
            $zamkniete++;
        }
        respond(['ok' => true, 'zamkniete' => $zamkniete, 'liczniki' => liczniki($uid)]);
    }
    if ($action === 'przypisz') {
        pobierzRozmowe($id);
        $do = isset($b['user_id']) && $b['user_id'] !== null ? (int)$b['user_id'] : null;
        $kto = $do ? jeden('SELECT nazwa FROM uzytkownicy WHERE id = ? AND aktywny = 1', [$do]) : null;
        if ($do && !$kto) fail(400, 'Nie ma takiej osoby.');
        q('UPDATE rozmowy SET przypisana_do = ?, zmieniono = ? WHERE id = ?', [$do, teraz(), $id]);
        zdarzenie($id, $uid, 'przypisanie', $do ? 'Przypisano: ' . $kto['nazwa'] . '.' : 'Usunięto przypisanie.');
        szczegolyRozmowy($id);
    }
    if ($action === 'szkic') {
        pobierzRozmowe($id);
        $tresc = tekst($b['tresc'] ?? '', 60000);
        q('UPDATE rozmowy SET szkic_operatora = ? WHERE id = ?', [$tresc !== '' ? $tresc : null, $id]);
        respond(['ok' => true]);
    }
    if ($action === 'notatka') {
        pobierzRozmowe($id);
        $tresc = tekst($b['tresc'] ?? '', 4000);
        if ($tresc === '') fail(400, 'Pusta notatka.');
        zdarzenie($id, $uid, 'notatka', $tresc);
        szczegolyRozmowy($id);
    }
    if ($action === 'wyslij') wyslijOdpowiedz($id, $b, $user, $config);
    if ($action === 'zapisz_reczna') zapiszReczna($id, $b, $user, $config);
    if ($action === 'oznacz_wysylke') oznaczWysylke($b, $user);
}

// Sprawy z importu testowego to prawdziwe, stare wiadomości klientów — wysłanie
// czegokolwiek trafiłoby do prawdziwego klienta. Dlatego wysyłka jest zablokowana na serwerze.
function zImportu(array $r): bool {
    $meta = $r['meta'] ? (json_decode((string)$r['meta'], true) ?: []) : [];
    return !empty($meta['import']);
}
function blokadaImportu(array $r): void {
    if (zImportu($r)) fail(400, 'To sprawa z importu testowego — wysyłka i zapis odpowiedzi są wyłączone.');
}

function tematOdpowiedzi(array $r): string {
    $t = trim((string)$r['temat_odpowiedzi']);
    if ($t !== '') return $t;
    $t = trim((string)$r['temat']);
    return preg_match('/^\s*(re|odp|aw)\s*:/i', $t) ? $t : 'Re: ' . $t;
}
function ostatniaKlienta(int $id): ?array {
    return jeden("SELECT * FROM wiadomosci WHERE rozmowa_id = ? AND kierunek = 'in' ORDER BY utworzono DESC, id DESC LIMIT 1", [$id]);
}
function poWyslaniu(int $id, bool $zamknij): void {
    $status = $zamknij ? 'zamknieta' : 'w_trakcie';
    q('UPDATE rozmowy SET status = ?, ostatnia_od = ?, ostatnia_wiadomosc = ?, szkic_operatora = NULL, zmieniono = ?, zamknieta = ? WHERE id = ?',
        [$status, 'my', teraz(), teraz(), $zamknij ? teraz() : null, $id]);
}

// Wysyłka maila przez n8n. `klucz` generuje przeglądarka przy każdym kliknięciu
// „Wyślij" — podwójne kliknięcie albo ponowione żądanie nie wyśle drugiego maila.
function wyslijOdpowiedz(int $id, array $b, array $user, array $config): never {
    $r = pobierzRozmowe($id);
    blokadaImportu($r);
    $tresc = tekst($b['tresc'] ?? '', 20000);
    $klucz = (string)($b['klucz'] ?? '');
    if (!preg_match('/^[A-Za-z0-9-]{16,64}$/', $klucz)) fail(400, 'Brak klucza wysyłki.');
    $istnieje = jeden('SELECT * FROM wiadomosci WHERE klucz = ?', [$klucz]);
    if ($istnieje) {
        if ($istnieje['status'] === 'wyslane') szczegolyRozmowy($id);
        fail(409, 'Ta wysyłka już była: ' . ($istnieje['blad'] ?: $istnieje['status']) . '.');
    }
    if ($tresc === '') fail(400, 'Odpowiedź jest pusta.');
    if ($r['kanal_odpowiedzi'] !== 'mail') fail(400, 'Na tę sprawę odpowiada się w panelu platformy, nie mailem.');
    $doKogo = trim((string)$r['do_kogo']);
    if (!emailPoprawny($doKogo)) fail(400, 'Brak poprawnego adresu odbiorcy.');
    $konto = strtolower(trim((string)$r['konto']));
    if (!in_array($konto, kontaNadawcze($config), true)) fail(400, 'Skrzynka ' . ($konto ?: '(brak)') . ' nie jest na liście skrzynek nadawczych.');
    $wToku = jeden("SELECT id FROM wiadomosci WHERE rozmowa_id = ? AND status = 'wysylanie' AND utworzono > ?", [$id, gmdate('Y-m-d H:i:s', time() - 120)]);
    if ($wToku) fail(409, 'Poprzednia wysyłka w tej rozmowie jeszcze trwa.');

    $temat = tematOdpowiedzi($r);
    q('INSERT INTO wiadomosci (rozmowa_id, klucz, kierunek, zrodlo, temat, tresc, status, autor_id, utworzono) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$id, $klucz, 'out', 'panel', $temat, $tresc, 'wysylanie', $user['id'], teraz()]);
    $wid = (int)baza()->lastInsertId();
    $meta = $r['meta'] ? (json_decode((string)$r['meta'], true) ?: []) : [];
    $bezZmian = trim((string)$r['szkic_ai']) !== '' && trim((string)$r['szkic_ai']) === $tresc;
    $zrodlo = ostatniaKlienta($id);
    $wynik = wywolajN8n($config, [
        'akcja' => 'wyslij',
        'klucz' => $klucz,
        'sprawa_id' => $r['sprawa_id'],
        'konto' => $konto,
        'do_kogo' => $doKogo,
        'temat' => $temat,
        'tekst' => $tresc,
        'kanal' => $r['kanal'],
        'klient' => $r['klient'],
        'rodzaj' => $r['rodzaj'] ?: ($meta['intencja'] ?? ''),
        'msg_id_klienta' => $zrodlo['msg_id'] ?? '',
        // Obietnica z szkicu AI liczy się tylko wtedy, gdy człowiek wysłał szkic bez zmian.
        'obietnica' => $bezZmian ? ($meta['obietnica'] ?? '') : '',
        'obietnica_termin' => $bezZmian ? ($meta['obietnica_termin'] ?? '') : '',
        'operator' => $user['nazwa'],
    ]);
    $zamknij = !empty($b['zamknij']);
    if ($wynik['ok']) {
        $zewn = tekst($wynik['dane']['msg_id'] ?? '', 500);
        q("UPDATE wiadomosci SET status = 'wyslane', zewn_id = ?, blad = NULL WHERE id = ?", [$zewn ?: null, $wid]);
        poWyslaniu($id, $zamknij);
        zdarzenie($id, (int)$user['id'], 'wyslano', 'Wysłano mail do ' . $doKogo . ' ze skrzynki ' . $konto . ($zamknij ? ' i zamknięto rozmowę.' : '.'));
        szczegolyRozmowy($id);
    }
    $status = $wynik['nieznany'] ? 'nieznany' : 'blad';
    q('UPDATE wiadomosci SET status = ?, blad = ? WHERE id = ?', [$status, $wynik['blad'], $wid]);
    zdarzenie($id, (int)$user['id'], 'blad_wysylki', $wynik['blad']);
    if ($wynik['nieznany']) fail(504, 'Nie wiadomo, czy mail wyszedł. Sprawdź „Wysłane" na skrzynce ' . $konto . ' i oznacz wynik w rozmowie.', ['wiadomosc_id' => $wid]);
    fail(502, 'Mail NIE wyszedł. ' . $wynik['blad'], ['wiadomosc_id' => $wid]);
}

// Operator odpowiedział w panelu platformy (dyskusja Allegro, wiadomość w panelu
// Kauflanda) i wkleja tu, co napisał. Panel zapisuje to w rozmowie, a n8n
// w arkuszu `Wiadomości` — inaczej następny szkic AI nie wiedziałby o tej odpowiedzi.
function zapiszReczna(int $id, array $b, array $user, array $config): never {
    $r = pobierzRozmowe($id);
    blokadaImportu($r);
    $tresc = tekst($b['tresc'] ?? '', 20000);
    if ($tresc === '') fail(400, 'Wklej odpowiedź, którą wysłano w panelu platformy.');
    $klucz = (string)($b['klucz'] ?? '');
    if (!preg_match('/^[A-Za-z0-9-]{16,64}$/', $klucz)) fail(400, 'Brak klucza zapisu.');
    if (jeden('SELECT id FROM wiadomosci WHERE klucz = ?', [$klucz])) szczegolyRozmowy($id);
    q('INSERT INTO wiadomosci (rozmowa_id, klucz, kierunek, zrodlo, temat, tresc, status, autor_id, utworzono) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$id, $klucz, 'out', 'reczna', tematOdpowiedzi($r), $tresc, 'reczna', $user['id'], teraz()]);
    $wid = (int)baza()->lastInsertId();
    $wynik = wywolajN8n($config, [
        'akcja' => 'zapisz', 'klucz' => $klucz, 'sprawa_id' => $r['sprawa_id'], 'klient' => $r['klient'],
        'kanal' => $r['kanal'], 'temat' => tematOdpowiedzi($r), 'tekst' => $tresc, 'rodzaj' => $r['rodzaj'], 'operator' => $user['nazwa'],
    ], 20);
    if (!$wynik['ok']) q('UPDATE wiadomosci SET blad = ? WHERE id = ?', ['Nie zapisano w arkuszu n8n: ' . $wynik['blad'], $wid]);
    $zamknij = !empty($b['zamknij']);
    poWyslaniu($id, $zamknij);
    zdarzenie($id, (int)$user['id'], 'reczna', 'Zapisano odpowiedź wysłaną w panelu platformy' . ($zamknij ? ' i zamknięto rozmowę.' : '.') . ($wynik['ok'] ? '' : ' Uwaga: n8n nie potwierdził zapisu w arkuszu.'));
    szczegolyRozmowy($id);
}

// Po wyniku „nieznany" operator sprawdza folder „Wysłane" i mówi panelowi, jak było.
function oznaczWysylke(array $b, array $user): never {
    $w = jeden("SELECT * FROM wiadomosci WHERE id = ? AND kierunek = 'out'", [(int)($b['wiadomosc_id'] ?? 0)]);
    if (!$w || !in_array($w['status'], ['nieznany', 'blad'], true)) fail(400, 'Tej wysyłki nie da się oznaczyć.');
    $id = (int)$w['rozmowa_id'];
    if (!empty($b['wyslana'])) {
        q("UPDATE wiadomosci SET status = 'wyslane', blad = NULL WHERE id = ?", [$w['id']]);
        poWyslaniu($id, false);
        zdarzenie($id, (int)$user['id'], 'wyslano', 'Potwierdzono ręcznie: mail jest w „Wysłanych".');
    } else {
        q("UPDATE wiadomosci SET status = 'blad', blad = ? WHERE id = ?", ['Nie wyszedł (sprawdzone w „Wysłanych").', $w['id']]);
        zdarzenie($id, (int)$user['id'], 'blad_wysylki', 'Potwierdzono ręcznie: mail nie wyszedł.');
    }
    szczegolyRozmowy($id);
}
