<?php
declare(strict_types=1);

// Run from SSH only, after the preflight confirms access to the protected
// hidden data directory and direct HTTP access to it returns 403/404.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$target = $argv[1] ?? '';
$site = realpath($argv[2] ?? '');
if ($target === '' || $target[0] !== '/' || $site === false) {
    fwrite(STDERR, "Użycie: php setup.php /home/USER/domains/panel.twojadomena.pl/public_html/site/.dos-os-private /home/USER/domains/panel.twojadomena.pl/public_html/site\n");
    exit(1);
}
if (!is_dir($target) && !mkdir($target, 0700, true)) { fwrite(STDERR, "Nie można utworzyć katalogu.\n"); exit(1); }
$resolved = realpath($target);
if ($resolved === false || is_link($target) || basename($site) !== 'site' ||
    basename(dirname($site)) !== 'public_html' ||
    $resolved !== $site . '/.dos-os-private' ||
    !str_contains((string)@file_get_contents($resolved . '/.htaccess'), 'Require all denied')) {
    fwrite(STDERR, "Nieprawidłowy układ katalogów lub brak ochrony katalogu danych.\n");
    exit(1);
}
$configPath = rtrim($target, '/') . '/config.json';
if (file_exists($configPath)) { fwrite(STDERR, "Konfiguracja już istnieje — nie nadpisuję.\n"); exit(1); }
fwrite(STDOUT, "Podaj hasło do DOS OS (będzie widoczne w terminalu): ");
$password = trim((string)fgets(STDIN));
if ($password === '') { fwrite(STDERR, "Hasło nie może być puste.\n"); exit(1); }
$alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; $secret = '';
for ($i = 0; $i < 32; $i++) $secret .= $alphabet[random_int(0, 31)];
$config = ['password_hash' => password_hash($password, PASSWORD_DEFAULT), 'totp_secret' => $secret, 'created_at' => gmdate('c')];
if (file_put_contents($configPath, json_encode($config, JSON_PRETTY_PRINT), LOCK_EX) === false) { fwrite(STDERR, "Nie można zapisać konfiguracji.\n"); exit(1); }
chmod($configPath, 0600);
fwrite(STDOUT, "\nKonfiguracja gotowa. Wpisz ten klucz ręcznie w aplikacji Authenticator:\n$secret\n\nTyp: czasowy (TOTP), 6 cyfr, 30 sekund, SHA-1.\nKlucz zachowaj poza repo i nie wysyłaj go w rozmowie.\n");
