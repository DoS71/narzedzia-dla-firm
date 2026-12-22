<?php
declare(strict_types=1);

// Temporary read/write check. Place in site/, open once, then DELETE.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$site = realpath(__DIR__);
$documentRoot = realpath((string)($_SERVER['DOCUMENT_ROOT'] ?? ''));
$candidate = __DIR__ . '/.dos-os-private';
$private = @realpath($candidate);
$layout = $site !== false && $documentRoot === $site &&
    basename($site) === 'site' && basename(dirname($site)) === 'public_html' &&
    $private === $site . '/.dos-os-private' &&
    str_contains((string)@file_get_contents($private . '/.htaccess'), 'Require all denied') &&
    !is_link($candidate);
$writable = false;
if ($layout) {
    $probe = @tempnam($private, 'preflight-');
    if ($probe !== false) {
        $writable = realpath(dirname($probe)) === $private &&
            @file_put_contents($probe, 'ok', LOCK_EX) === 2;
        @unlink($probe);
    }
}
$ready = $layout && $writable && PHP_VERSION_ID >= 80100;
http_response_code($ready ? 200 : 503);
echo json_encode([
    'ready' => $ready,
    'php_compatible' => PHP_VERSION_ID >= 80100,
    'document_root_is_site' => $documentRoot === $site,
    'private_directory_accessible' => $private !== false,
    'private_writable' => $writable,
    'next_check' => $ready ? 'Sprawdź, czy /.dos-os-private/probe.txt zwraca 403 lub 404.' : null,
], JSON_UNESCAPED_UNICODE);
