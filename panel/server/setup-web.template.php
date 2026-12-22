<?php
declare(strict_types=1);

// One-time DOS OS installer. A release script replaces the placeholder with a
// cryptographically random bootstrap key. The file deletes itself on success.
const BOOTSTRAP_KEY = '__BOOTSTRAP_TOKEN__';

header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");

$https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
if (!$https) { http_response_code(403); exit('Wymagane HTTPS.'); }

ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_name('DOSOSSETUP');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
session_start();

$providedKey = (string)($_GET['key'] ?? '');
if (strlen(BOOTSTRAP_KEY) !== 64 || !ctype_xdigit(BOOTSTRAP_KEY) || !hash_equals(BOOTSTRAP_KEY, $providedKey)) {
    http_response_code(404); exit('Nie znaleziono strony.');
}

$privateDir = __DIR__ . '/.dos-os-private';
$configPath = $privateDir . '/config.json';
$protection = (string)@file_get_contents($privateDir . '/.htaccess');
if (!is_dir($privateDir) || is_link($privateDir) || !str_contains($protection, 'Require all denied')) {
    http_response_code(503); exit('Brak poprawnie chronionego katalogu konfiguracji.');
}
if (is_file($configPath)) { http_response_code(404); exit('Konfiguracja została już wykonana.'); }

$_SESSION['setup_csrf'] ??= bin2hex(random_bytes(24));
$error = '';
$done = false;

function b32(string $bytes): string {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $bits = '';
    foreach (str_split($bytes) as $char) $bits .= str_pad(decbin(ord($char)), 8, '0', STR_PAD_LEFT);
    $out = '';
    foreach (str_split($bits, 5) as $chunk) {
        if (strlen($chunk) < 5) $chunk = str_pad($chunk, 5, '0');
        $out .= $alphabet[bindec($chunk)];
    }
    return $out;
}
function b32decode(string $input): string {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; $bits = '';
    foreach (str_split(strtoupper($input)) as $char) {
        $value = strpos($alphabet, $char);
        if ($value === false) return '';
        $bits .= str_pad(decbin($value), 5, '0', STR_PAD_LEFT);
    }
    $result = '';
    foreach (str_split(substr($bits, 0, intdiv(strlen($bits), 8) * 8), 8) as $byte) $result .= chr(bindec($byte));
    return $result;
}
function validTotp(string $secret, string $submitted): bool {
    if (!preg_match('/^[0-9]{6}$/', $submitted)) return false;
    $key = b32decode($secret); if ($key === '') return false;
    $counter = intdiv(time(), 30);
    for ($offset = -1; $offset <= 1; $offset++) {
        $step = $counter + $offset;
        $binary = pack('N2', intdiv($step, 4294967296), $step % 4294967296);
        $hash = hash_hmac('sha1', $binary, $key, true);
        $position = ord($hash[19]) & 15;
        $value = ((ord($hash[$position]) & 127) << 24) | (ord($hash[$position + 1]) << 16) |
            (ord($hash[$position + 2]) << 8) | ord($hash[$position + 3]);
        if (hash_equals(str_pad((string)($value % 1_000_000), 6, '0', STR_PAD_LEFT), $submitted)) return true;
    }
    return false;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $csrf = (string)($_POST['csrf'] ?? '');
    if (!hash_equals((string)$_SESSION['setup_csrf'], $csrf)) { http_response_code(403); exit('Sesja wygasła.'); }
    $action = (string)($_POST['action'] ?? '');
    if ($action === 'password') {
        $password = (string)($_POST['password'] ?? '');
        $repeat = (string)($_POST['repeat'] ?? '');
        if (strlen($password) < 8) $error = 'Hasło musi mieć co najmniej 8 znaków.';
        elseif (!hash_equals($password, $repeat)) $error = 'Hasła nie są identyczne.';
        else {
            $_SESSION['pending_hash'] = password_hash($password, PASSWORD_DEFAULT);
            $_SESSION['pending_secret'] = b32(random_bytes(20));
            $_SESSION['pending_until'] = time() + 600;
            $_SESSION['setup_csrf'] = bin2hex(random_bytes(24));
        }
    } elseif ($action === 'verify') {
        $attempts = (int)($_SESSION['setup_attempts'] ?? 0) + 1;
        $_SESSION['setup_attempts'] = $attempts;
        $secret = (string)($_SESSION['pending_secret'] ?? '');
        if ($attempts > 10) $error = 'Za dużo prób. Odśwież konfigurator i zacznij ponownie.';
        elseif (empty($_SESSION['pending_until']) || time() > (int)$_SESSION['pending_until']) $error = 'Czas konfiguracji minął. Zacznij ponownie.';
        elseif (!validTotp($secret, (string)($_POST['code'] ?? ''))) $error = 'Kod jest nieprawidłowy. Sprawdź czas telefonu i wpisz nowy kod.';
        else {
            $config = [
                'password_hash' => (string)$_SESSION['pending_hash'],
                'totp_secret' => $secret,
                'created_at' => gmdate('c'),
            ];
            $json = json_encode($config, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
            if ($json === false || file_put_contents($configPath, $json, LOCK_EX) === false) {
                $error = 'Nie można zapisać konfiguracji.';
            } else {
                @chmod($configPath, 0600);
                @unlink($privateDir . '/probe.txt');
                $_SESSION = [];
                session_destroy();
                $done = true;
                @unlink(__FILE__);
            }
        }
    }
}

$secret = (string)($_SESSION['pending_secret'] ?? '');
$pending = $secret !== '' && !empty($_SESSION['pending_until']) && time() <= (int)$_SESSION['pending_until'];
function h(string $value): string { return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
?>
<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Konfiguracja DOS OS</title><style>
body{margin:0;background:#090b12;color:#eef2ff;font:16px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}main{width:min(520px,calc(100% - 40px));background:#121725;border:1px solid #2b3550;border-radius:18px;padding:28px;box-shadow:0 24px 80px #0008}h1{margin-top:0}p{color:#b8c1d9;line-height:1.5}.error{color:#ffaaa7}.secret{font:700 18px ui-monospace,monospace;letter-spacing:2px;overflow-wrap:anywhere;background:#090d18;padding:16px;border-radius:10px;color:#8db5ff}label{display:block;margin:16px 0 7px}input{box-sizing:border-box;width:100%;padding:12px;border-radius:9px;border:1px solid #3a4666;background:#0b101d;color:white;font-size:16px}button{margin-top:20px;padding:12px 18px;border:0;border-radius:9px;background:#78a6ff;color:#061020;font-weight:800;cursor:pointer}.ok{color:#8ee6b2}small{color:#8e99b3}</style></head><body><main>
<?php if ($done): ?>
<h1 class="ok">Konfiguracja gotowa</h1><p>Hasło i Authenticator zostały zapisane. Jednorazowy konfigurator został wyłączony.</p><p><a style="color:#8db5ff" href="/">Przejdź do logowania DOS OS</a></p>
<?php elseif ($pending): ?>
<h1>Dodaj Authenticator</h1><p>W aplikacji Google Authenticator, Microsoft Authenticator lub 2FAS dodaj konto ręcznie:</p>
<p><strong>Nazwa:</strong> DOS OS — Dawid</p><p><strong>Typ:</strong> czasowy (TOTP), 6 cyfr, 30 sekund, SHA-1</p>
<div class="secret"><?= h($secret) ?></div><p><small>Zachowaj ten klucz w menedżerze haseł. Nie wysyłaj go w wiadomości.</small></p>
<?php if ($error !== ''): ?><p class="error"><?= h($error) ?></p><?php endif; ?>
<form method="post" action="?key=<?= h($providedKey) ?>"><input type="hidden" name="csrf" value="<?= h((string)$_SESSION['setup_csrf']) ?>"><input type="hidden" name="action" value="verify"><label for="code">Aktualny kod z aplikacji</label><input id="code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required autofocus><button type="submit">Sprawdź kod i uruchom panel</button></form>
<?php else: ?>
<h1>Uruchom logowanie DOS OS</h1><p>Ustaw hasło do panelu. Po następnym kroku dodasz również kod z aplikacji Authenticator.</p>
<?php if ($error !== ''): ?><p class="error"><?= h($error) ?></p><?php endif; ?>
<form method="post" action="?key=<?= h($providedKey) ?>"><input type="hidden" name="csrf" value="<?= h((string)$_SESSION['setup_csrf']) ?>"><input type="hidden" name="action" value="password"><label for="password">Hasło</label><input id="password" type="password" name="password" minlength="8" autocomplete="new-password" required><label for="repeat">Powtórz hasło</label><input id="repeat" type="password" name="repeat" minlength="8" autocomplete="new-password" required><button type="submit">Przejdź do Authenticatora</button></form>
<?php endif; ?>
</main></body></html>
