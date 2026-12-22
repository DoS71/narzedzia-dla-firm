<?php
declare(strict_types=1);

// Panel BOK — jedno wejście API. Akcja w ?action=..., dane w JSON.
// Logika w _lib/ (katalog zablokowany dla przeglądarki w .htaccess).

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
date_default_timezone_set('UTC');

require __DIR__ . '/_lib/pomoc.php';
require __DIR__ . '/_lib/logowanie.php';
require __DIR__ . '/_lib/n8n.php';
require __DIR__ . '/_lib/rozmowy.php';
require __DIR__ . '/_lib/admin.php';
require __DIR__ . '/_lib/instalacja.php';
require __DIR__ . '/_lib/regularne.php';

$dir = katalogPrywatny();
$config = wczytajKonfig($dir);
$secure = bezpiecznePolaczenie();
// HTTPS jest obowiązkowy na produkcji. Wyłączyć go można tylko w konfiguracji
// (lokalny podgląd i testy), nigdy z przeglądarki.
if (($config['wymagaj_https'] ?? true) && !$secure) fail(403, 'Wymagane bezpieczne połączenie HTTPS.');

$action = (string)($_GET['action'] ?? 'status');
$method = (string)($_SERVER['REQUEST_METHOD'] ?? 'GET');

// n8n nie ma sesji ani CSRF — ma własny token.
if (str_starts_with($action, 'n8n_') && !in_array($action, ['n8n_test', 'n8n_ustaw', 'n8n_nowy_token'], true)) {
    if (!$config) fail(503, 'Panel nie został jeszcze zainstalowany.');
    baza($config);
    obsluzN8n($action, $method, $config);
}

startSesji($secure);
if (!$config || !$dir) obsluzInstalacje($action, $method);
baza($config);
zalogujZaufanym($secure);

if ($action === 'status' && $method === 'GET') {
    $u = uzytkownik();
    $stage = $u ? 'ok' : (!empty($_SESSION['pending_user']) && time() < (int)($_SESSION['pending_until'] ?? 0) ? 'totp' : 'login');
    respond(['configured' => true, 'stage' => $stage, 'user' => $u ? publicznyUzytkownik($u) : null, 'csrf' => $_SESSION['csrf']]);
}
if ($method !== 'GET') sprawdzCsrf();
obsluzLogowanie($action, $method, $secure);

$user = wymagajUzytkownika();
obsluzRozmowy($action, $method, $user, $config);
obsluzAdmin($action, $method, $user, $config, $dir);
obsluzRegularne($action, $method);
fail(404, 'Nieznana operacja.');
