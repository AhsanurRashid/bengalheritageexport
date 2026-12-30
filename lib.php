<?php
// Shared by index.php (the pages) and api.php (the admin side).
declare(strict_types=1);
ini_set('display_errors', '0');
require __DIR__ . '/config.php';

const DATA = __DIR__ . '/data', UP = __DIR__ . '/uploads';
const GUARD = "<?php http_response_code(404); exit; ?>\n"; // makes every data file unreadable from a browser

function load(string $n): array {
    $f = DATA . "/$n.php";
    if (!is_file($f)) return [];
    $d = json_decode(substr((string)file_get_contents($f), strlen(GUARD)), true);
    if (!is_array($d)) throw new RuntimeException("data/$n.php is damaged. Restore it from a backup.");
    return $d;
}
function https(): bool { return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'; }
