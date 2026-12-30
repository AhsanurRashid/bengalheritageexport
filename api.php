<?php
// Server side of the site: products, drafts, contact details, photos and the admin login.
// Needs PHP 7.4 or newer. No database: records are files in data/, photos are files in uploads/.
declare(strict_types=1);
require __DIR__ . '/lib.php';

const TYPES = [IMAGETYPE_WEBP => 'webp', IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png'];

function out(array $d, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex');
    echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(string $m, int $code = 400): void { out(['error' => $m], $code); }

set_exception_handler(function ($e) { out(['error' => $e instanceof RuntimeException ? $e->getMessage() : 'The server hit a problem. Try again.'], 500); });
function store(string $n, array $d): void {
    $t = DATA . "/$n." . bin2hex(random_bytes(4)) . '.tmp.php';
    $j = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if ($j === false || @file_put_contents($t, GUARD . $j) === false || !@rename($t, DATA . "/$n.php")) {
        @unlink($t);
        fail('The server cannot write to the data folder. Make data and uploads writable.', 500);
    }
}
// One writer at a time, so two admins saving together cannot lose each other's work.
function lock(): void {
    global $lock;
    $lock = @fopen(DATA . '/lock.php', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) fail('The server cannot write to the data folder. Make data and uploads writable.', 500);
}

$https = https();
ini_set('session.use_strict_mode', '1');
ini_set('session.gc_maxlifetime', '28800');
session_name('bhe_admin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);

$a = is_string($_GET['a'] ?? null) ? $_GET['a'] : '';
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($a === 'login' || isset($_COOKIE['bhe_admin'])) session_start();

// A session ends after 8 idle hours, or as soon as the user name or password in config.php changes.
$stamp = hash('sha256', ADMIN_USER . "\0" . ADMIN_PASSWORD);
$admin = ADMIN_PASSWORD !== '' && isset($_SESSION['stamp'], $_SESSION['seen']) && hash_equals($stamp, $_SESSION['stamp']) && time() - $_SESSION['seen'] < 28800;
if ($admin) $_SESSION['seen'] = time();

if ($a === 'state') {
    $r = ['products' => load('products'), 'site' => (object)load('site'), 'admin' => $admin];
    if ($admin) { $r['drafts'] = load('drafts'); $r['token'] = $_SESSION['token']; }
    out($r);
}
if (!$post) fail('Not found.', 404);

function body(): array {
    if (strpos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) fail('Send JSON.', 415);
    $d = json_decode((string)file_get_contents('php://input', false, null, 0, 300000), true);
    if (!is_array($d)) fail('The request could not be read.');
    return $d;
}

if ($a === 'login') {
    if (strlen(ADMIN_PASSWORD) < 12) fail('Admin login is not set up. Put a password of 12 or more characters in config.php.', 403);
    $b = body();
    lock();
    $who = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
    $now = time();
    $tries = array_filter(load('logins'), function ($t) use ($now) { return $now - $t['t'] < 900; });
    if (($tries[$who]['n'] ?? 0) >= 6) fail('Too many wrong attempts. Try again in 15 minutes.', 429);
    $u = hash_equals(hash('sha256', ADMIN_USER), hash('sha256', is_string($b['user'] ?? null) ? $b['user'] : ''));
    $p = hash_equals(hash('sha256', ADMIN_PASSWORD), hash('sha256', is_string($b['password'] ?? null) ? $b['password'] : ''));
    if (!$u || !$p) {
        $tries[$who] = ['n' => ($tries[$who]['n'] ?? 0) + 1, 't' => $now];
        store('logins', $tries);
        fail('The user name or password is wrong.', 401);
    }
    unset($tries[$who]);
    store('logins', $tries);
    session_regenerate_id(true);
    $_SESSION = ['stamp' => $stamp, 'seen' => $now, 'token' => bin2hex(random_bytes(24))];
    out(['ok' => true]);
}

// ---- everything below changes something: admin only
if (!$admin) fail('Log in as admin first.', 401);
if (!hash_equals($_SESSION['token'], (string)($_SERVER['HTTP_X_ADMIN_TOKEN'] ?? ''))) fail('Reload the page and try again.', 403);

if ($a === 'logout') {
    $_SESSION = [];
    session_destroy();
    setcookie('bhe_admin', '', ['expires' => 1, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
    out(['ok' => true]);
}
session_write_close();

function text($v, int $max): string {
    $v = is_scalar($v) ? trim((string)$v) : '';
    return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max * 3);
}
function pairs($v): array {
    $r = [];
    foreach (array_slice(is_array($v) ? array_values($v) : [], 0, 40) as $p)
        if (is_array($p) && isset($p[0], $p[1]) && text($p[0], 120) !== '') $r[] = [text($p[0], 120), text($p[1], 600)];
    return $r;
}
function okId($v): string { if (!is_string($v) || !preg_match('/^[a-z0-9][a-z0-9-]{0,79}$/', $v)) fail('That product id is not valid.'); return $v; }
function okPhoto($v): bool { return is_string($v) && preg_match('/^[a-z0-9-]{1,64}\.(webp|jpg|png)$/', $v) === 1; }
function clean(array $p): array {
    $r = ['id' => okId($p['id'] ?? null)];
    foreach (['name' => 120, 'category' => 80, 'tagline' => 200, 'description' => 2000] as $k => $n) $r[$k] = text($p[$k] ?? '', $n);
    if ($r['name'] === '') fail('Give the product a name.');
    $r['theme'] = in_array($p['theme'] ?? '', ['white', 'mist', 'sprout', 'cane', 'forest'], true) ? $p['theme'] : 'mist';
    $r['featured'] = !empty($p['featured']);
    $r['sample'] = !empty($p['sample']);
    $r['order'] = (int)($p['order'] ?? 0);
    $r['highlights'] = pairs($p['highlights'] ?? []);
    $r['specs'] = pairs($p['specs'] ?? []);
    $r['trade'] = [];
    foreach (['price', 'moq', 'lead', 'packing', 'hs', 'port', 'unit', 'min'] as $k) if (($t = text($p['trade'][$k] ?? '', 120)) !== '') $r['trade'][$k] = $t;
    $r['seo'] = [];
    foreach (['title' => 120, 'desc' => 320] as $k => $n) if (($t = text($p['seo'][$k] ?? '', $n)) !== '') $r['seo'][$k] = $t;
    if (okPhoto($p['og'] ?? null)) $r['og'] = $p['og'];
    $r['photos'] = [];
    foreach (array_slice(is_array($p['photos'] ?? null) ? $p['photos'] : [], 0, 20) as $f)
        if (is_array($f) && okPhoto($f['id'] ?? null)) $r['photos'][] = ['id' => $f['id'], 'w' => (int)($f['w'] ?? 0), 'h' => (int)($f['h'] ?? 0), 'fit' => ($f['fit'] ?? '') === 'whole' ? 'whole' : 'fill', 'bg' => in_array($f['bg'] ?? '', ['none', 'white'], true) ? $f['bg'] : 'photo'];
    $r['updatedAt'] = time() * 1000;
    return $r;
}
function without(array $l, string $id): array { return array_values(array_filter($l, function ($x) use ($id) { return $x['id'] !== $id; })); }

if ($a === 'upload') {
    $f = $_FILES['photo'] ?? null;
    if (!is_array($f) || $f['error'] !== UPLOAD_ERR_OK) fail(is_array($f) && in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'That photo is larger than this server accepts.' : 'The photo did not arrive. Try again.');
    if ($f['size'] > 12 * 1024 * 1024) fail('That photo is over 12 MB. Choose a smaller one.');
    $i = @getimagesize($f['tmp_name']);
    if (!$i || !isset(TYPES[$i[2]])) fail('Use a JPG, PNG or WebP photo.');
    $n = bin2hex(random_bytes(16)) . '.' . TYPES[$i[2]];
    if (!@move_uploaded_file($f['tmp_name'], UP . "/$n")) fail('The server cannot write to the uploads folder. Make it writable.', 500);
    @chmod(UP . "/$n", 0644);
    out(['id' => $n]);
}

$b = body();
lock();
$live = load('products');
$drafts = load('drafts');

if ($a === 'save') {
    $p = clean(is_array($b['product'] ?? null) ? $b['product'] : []);
    $pub = !empty($b['publish']);
    if ($pub && !$p['photos']) fail('Add at least one photo before publishing.');
    if (!empty($b['fresh'])) foreach (array_merge($live, $drafts) as $x) if ($x['id'] === $p['id']) fail('Another product already uses this web address. Change the name a little.');
    $live = without($live, $p['id']);
    $drafts = without($drafts, $p['id']);
    if ($pub) $live[] = $p; else $drafts[] = $p;
    store('products', $live);
    store('drafts', $drafts);
    out(['ok' => true]);
}
if ($a === 'remove') {
    $id = okId($b['id'] ?? null);
    store('products', without($live, $id));
    store('drafts', without($drafts, $id));
    out(['ok' => true]);
}
if ($a === 'order') {
    $o = array_flip(array_filter(is_array($b['ids'] ?? null) ? $b['ids'] : [], 'is_string'));
    foreach ($live as &$p) if (isset($o[$p['id']])) $p['order'] = $o[$p['id']];
    unset($p);
    store('products', $live);
    out(['ok' => true]);
}
if ($a === 'site') {
    $r = [];
    foreach (['email' => 200, 'whatsapp' => 40, 'phone' => 60, 'address' => 400, 'statement' => 600, 'seoTitle' => 120, 'seoDesc' => 320] as $k => $n) $r[$k] = text($b[$k] ?? '', $n);
    // Takes the bare code or the whole <meta> tag that Google Search Console shows.
    $g = text($b['google'] ?? '', 400);
    if (preg_match('/content=["\']([^"\']+)/', $g, $m)) $g = $m[1];
    if ($g !== '' && !preg_match('/^[A-Za-z0-9_-]{20,100}$/', $g)) fail('Paste the Google verification code exactly as Search Console shows it.');
    $r['google'] = $g;
    if ($r['email'] !== '' && !filter_var($r['email'], FILTER_VALIDATE_EMAIL)) fail('That email address is not complete.');
    store('site', $r);
    out(['ok' => true]);
}
if ($a === 'delphoto') {
    if (!okPhoto($b['id'] ?? null)) fail('That photo name is not valid.');
    foreach (array_merge($live, $drafts) as $p) if (($p['og'] ?? '') === $b['id'] || in_array($b['id'], array_column($p['photos'], 'id'), true)) out(['ok' => false]);
    @unlink(UP . '/' . $b['id']);
    out(['ok' => true]);
}
fail('Not found.', 404);
