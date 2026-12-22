<?php
declare(strict_types=1);

// Adres powrotu z Google po autoryzacji YouTube („Authorized redirect URI”
// w Google Cloud: https://panel.twojadomena.pl/api/yt-callback.php). Osobny plik,
// bo Google wymaga adresu bez parametrów. Obsługa jest w youtube.php.
$_GET['action'] = 'yt_callback';
require __DIR__ . '/index.php';
