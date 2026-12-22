<?php
declare(strict_types=1);

// Regularne (Dawid 19.11): lista stałych czynności osoby z BOK — codziennych i cotygodniowych — z odhaczaniem
// na każdy dzień / tydzień. Cały stan to jeden JSON w tabeli `ustawienia` (klucz „regularne”).
// Odhaczenia starsze niż 150 dni są obcinane, żeby zapis zmieścił się w kolumnie TEXT.

function obsluzRegularne(string $action, string $method): void {
    if ($action === 'regularne' && $method === 'GET') {
        $raw = ustawienie('regularne');
        $dane = $raw !== null ? json_decode($raw, true) : null;
        respond(['dane' => is_array($dane) ? $dane : null]);
    }
    if ($action === 'regularne_zapisz' && $method === 'POST') {
        $dane = body()['dane'] ?? null;
        if (!is_array($dane) || !is_array($dane['punkty'] ?? null)) fail(400, 'Nieprawidłowe dane.');
        $punkty = [];
        foreach (array_slice($dane['punkty'], 0, 200) as $p) {
            if (!is_array($p)) continue;
            $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($p['id'] ?? ''));
            $tytul = tekst($p['tytul'] ?? '', 300);
            if ($id === '' || $tytul === '') continue;
            $punkty[] = ['id' => $id, 'tytul' => $tytul, 'opis' => tekst($p['opis'] ?? '', 1000), 'cykl' => ($p['cykl'] ?? '') === 'tydzien' ? 'tydzien' : 'dzien', 'grupa' => tekst($p['grupa'] ?? '', 80)];
        }
        $granica = gmdate('Y-m-d', time() - 150 * 86400);
        $odhaczone = [];
        foreach ((is_array($dane['odhaczone'] ?? null) ? $dane['odhaczone'] : []) as $okres => $ids) {
            if (!preg_match('/^(dzien|tydzien):(\d{4}-\d{2}-\d{2})$/', (string)$okres, $m) || $m[2] < $granica || !is_array($ids)) continue;
            $odhaczone[(string)$okres] = array_values(array_unique(array_map(fn($x) => preg_replace('/[^a-zA-Z0-9_-]/', '', (string)$x), array_slice($ids, 0, 200))));
        }
        $json = json_encode(['punkty' => $punkty, 'odhaczone' => (object)$odhaczone], JSON_UNESCAPED_UNICODE);
        if ($json === false || strlen($json) > 60000) fail(413, 'Za dużo danych w Regularnych.');
        ustaw('regularne', $json);
        respond(['ok' => true]);
    }
}
