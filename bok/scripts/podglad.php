<?php
// Router wbudowanego serwera PHP do lokalnego podglądu zbudowanego panelu (dist/):
// pliki statyczne bez zmian, /api/ do API, reszta adresów do index.html (trasy React).
//   BOK_PRIVATE_DIR=.lokalnie php -S 127.0.0.1:8790 -t dist scripts/podglad.php
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$root = $_SERVER['DOCUMENT_ROOT'];
if (str_starts_with($path, '/api/') || $path === '/api') { require $root . '/api/index.php'; return true; }
if ($path !== '/' && is_file($root . $path)) return false;
header('Content-Type: text/html; charset=utf-8');
readfile($root . '/index.html');
return true;
