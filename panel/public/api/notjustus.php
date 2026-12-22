<?php
declare(strict_types=1);
// Not Just Us: filmy, miniatury i dane serialu z prywatnego folderu .dos-os-private/notjustus.
// Tylko po zalogowaniu (index.php sprawdza sesję przed dołączeniem). Obsługuje Range, żeby film dało się przewijać.

$base = realpath($privateDir . '/notjustus');
$file = (string)($_GET['f'] ?? '');
if (!$base || !preg_match('~^[A-Za-z0-9_.\-]+(?:/[A-Za-z0-9_.\-]+)*$~', $file) || str_contains($file, '..')) fail(404, 'Brak pliku.');
$path = realpath($base . '/' . $file);
if (!$path || !str_starts_with($path, $base . DIRECTORY_SEPARATOR) || !is_file($path)) fail(404, 'Brak pliku.');

$types = ['mp4' => 'video/mp4', 'mov' => 'video/quicktime', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp',
    'json' => 'application/json; charset=utf-8', 'txt' => 'text/plain; charset=utf-8', 'md' => 'text/plain; charset=utf-8'];
$ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
if (!isset($types[$ext])) fail(404, 'Brak pliku.');

session_write_close();
$size = filesize($path);
$start = 0; $end = $size - 1;
header_remove('Content-Type');
header_remove('Cache-Control');
header('Content-Type: ' . $types[$ext]);
header('Accept-Ranges: bytes');
header('Cache-Control: ' . ($ext === 'json' ? 'no-store, private' : 'private, max-age=86400'));
if (!empty($_GET['pobierz'])) header('Content-Disposition: attachment; filename="' . basename($path) . '"');
if (isset($_SERVER['HTTP_RANGE'])) {
    if (!preg_match('/^bytes=(\d*)-(\d*)$/', trim((string)$_SERVER['HTTP_RANGE']), $m) || ($m[1] === '' && $m[2] === '')) {
        http_response_code(416); header("Content-Range: bytes */$size"); exit;
    }
    if ($m[1] === '') { $start = max(0, $size - (int)$m[2]); }
    else { $start = (int)$m[1]; if ($m[2] !== '') $end = min($end, (int)$m[2]); }
    if ($start > $end || $start >= $size) { http_response_code(416); header("Content-Range: bytes */$size"); exit; }
    http_response_code(206);
    header("Content-Range: bytes $start-$end/$size");
}
header('Content-Length: ' . ($end - $start + 1));
if ($_SERVER['REQUEST_METHOD'] === 'HEAD') exit;
while (ob_get_level()) ob_end_clean();
set_time_limit(0);
$handle = fopen($path, 'rb');
fseek($handle, $start);
$left = $end - $start + 1;
while ($left > 0 && !feof($handle) && !connection_aborted()) {
    $chunk = fread($handle, (int)min(1048576, $left));
    if ($chunk === false) break;
    echo $chunk; flush();
    $left -= strlen($chunk);
}
fclose($handle);
exit;
