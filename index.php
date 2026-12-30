<?php
// Every public page starts here. The full text, title, description and structured data are
// written on the server, so Google and link previews can read a page without running its scripts.
declare(strict_types=1);
// Only for trying the site on your own computer with: php -S localhost:8000 index.php
if (PHP_SAPI === 'cli-server') {
    $f = __DIR__ . rawurldecode((string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
    if (is_file($f)) return false;
    $_SERVER['SCRIPT_NAME'] = '/index.php';
}
require __DIR__ . '/lib.php';

const NAME = 'Bengal Heritage Export';
const SAY = 'Cane is still split and woven. Jute is still twisted into rope. Clay is still turned, then fired. We bring that work from Bangladesh to you.';
const LEAD = 'Bengal Heritage Export supplies products made in Bangladesh to buyers in every market.';

function h($v): string { return htmlspecialchars((string)$v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function lower(string $v): string { return function_exists('mb_strtolower') ? mb_strtolower($v, 'UTF-8') : strtolower($v); }
function slug(string $v): string { return trim((string)preg_replace('~[\s/\\\\?#%&+.,;:\'"]+~u', '-', lower(trim($v))), '-'); }
// Cuts at a word, so a description never ends mid-word in Google.
function cut(string $v, int $n): string {
    $v = trim((string)preg_replace('/\s+/u', ' ', $v));
    if (preg_match_all('/./us', $v, $c) <= $n) return $v;
    $v = implode('', array_slice($c[0], 0, $n - 1));
    return rtrim((string)preg_replace('/\s+\S*$/u', '', $v), ' ,.;:') . '…';
}

$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';
$path = rawurldecode((string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
$path = trim(strpos($path, $base) === 0 ? substr($path, strlen($base)) : $path, '/');
$host = preg_match('/^[A-Za-z0-9.-]+(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '') ? $_SERVER['HTTP_HOST'] : 'localhost';
$site_url = defined('SITE_URL') && SITE_URL !== '' ? rtrim(SITE_URL, '/') . '/' : (https() ? 'https://' : 'http://') . $host . $base;
function url(string $p = ''): string { global $site_url; return $site_url . implode('/', array_map('rawurlencode', explode('/', $p))); }

try { $all = load('products'); $site = load('site'); }
catch (RuntimeException $e) { http_response_code(500); header('Retry-After: 3600'); exit('The site is being repaired. Please come back soon.'); }
usort($all, function ($a, $b) { return [$a['order'] ?? 1e9, $a['name']] <=> [$b['order'] ?? 1e9, $b['name']]; });
$real = array_values(array_filter($all, function ($p) { return empty($p['sample']); })); // samples stay out of Google
$cats = array_values(array_unique(array_filter(array_column($all, 'category'))));
$realCats = array_values(array_unique(array_filter(array_column($real, 'category'))));

// ---- robots.txt and sitemap.xml
if ($path === 'robots.txt') {
    header('Content-Type: text/plain; charset=utf-8');
    exit("User-agent: *\nDisallow: {$base}api.php\n\nSitemap: " . url('sitemap.xml') . "\n");
}
if ($path === 'sitemap.xml') {
    header('Content-Type: application/xml; charset=utf-8');
    $day = function (array $l): string { $t = $l ? max(array_map(function ($p) { return (int)($p['updatedAt'] ?? 0); }, $l)) : 0; return $t ? '<lastmod>' . gmdate('Y-m-d', intdiv($t, 1000)) . '</lastmod>' : ''; };
    $x = '<url><loc>' . h(url()) . '</loc>' . $day($real) . '</url>';
    if ($real) $x .= '<url><loc>' . h(url('products')) . '</loc>' . $day($real) . '</url>';
    foreach ($realCats as $c) $x .= '<url><loc>' . h(url('category/' . slug($c))) . '</loc>' . $day(array_filter($real, function ($p) use ($c) { return $p['category'] === $c; })) . '</url>';
    foreach ($real as $p) {
        $x .= '<url><loc>' . h(url('products/' . $p['id'])) . '</loc>' . $day([$p]);
        foreach ($p['photos'] as $f) $x .= '<image:image><image:loc>' . h(url('uploads/' . $f['id'])) . '</image:loc></image:image>';
        $x .= '</url>';
    }
    exit('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' . $x . '</urlset>');
}

// ---- which page
$page = 'missing'; $item = null; $cat = '';
if ($path === '' || $path === 'index.php' || $path === 'index.html') $page = 'home';
elseif (in_array($path, ['products', 'inquiry', 'manage'], true)) $page = $path;
elseif (strpos($path, 'products/') === 0) { foreach ($all as $p) if ($p['id'] === substr($path, 9)) { $item = $p; $page = 'product'; } }
elseif (strpos($path, 'category/') === 0) { foreach ($cats as $c) if (slug($c) === substr($path, 9)) { $cat = $c; $page = 'products'; } }
if ($path === 'index.php' || $path === 'index.html') { header('Location: ' . url(), true, 301); exit; }
if ($page === 'missing') http_response_code(404);
// One address per page: /products/ goes to /products.
elseif ($path !== '' && substr((string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), -1) === '/') { header('Location: ' . url($path), true, 301); exit; }

// ---- title, description, structured data. js/app.js builds the same titles when a visitor moves between pages.
$trade = $item['trade'] ?? []; $index = true; $image = url('img/share.jpg'); $ld = []; $list = $cat === '' ? $all : array_values(array_filter($all, function ($p) use ($cat) { return $p['category'] === $cat; }));
if ($page === 'product') {
    $title = ($item['seo']['title'] ?? '') ?: $item['name'] . ' wholesale from Bangladesh | ' . NAME;
    $desc = ($item['seo']['desc'] ?? '') ?: cut(trim(($item['tagline'] ?? '') . ' ' . ($item['description'] ?? '') . (isset($trade['moq']) ? ' Minimum order ' . $trade['moq'] . '.' : '')), 158);
    $index = empty($item['sample']); $path = 'products/' . $item['id'];
    if (!empty($item['og'])) $image = url('uploads/' . $item['og']); elseif ($item['photos']) $image = url('uploads/' . $item['photos'][0]['id']);
    $pr = ['@type' => 'Product', 'name' => $item['name'], 'url' => url($path), 'sku' => $item['id'], 'image' => array_map(function ($f) { return url('uploads/' . $f['id']); }, $item['photos']), 'description' => $item['description'] ?: $item['tagline'], 'countryOfOrigin' => ['@type' => 'Country', 'name' => 'Bangladesh']];
    if ($item['category']) $pr['category'] = $item['category'];
    foreach ($item['specs'] as $s) $pr['additionalProperty'][] = ['@type' => 'PropertyValue', 'name' => $s[0], 'value' => $s[1]];
    if ($index) $ld[] = $pr;
    $crumb = [['Products', 'products']]; if ($item['category']) $crumb[] = [$item['category'], 'category/' . slug($item['category'])]; $crumb[] = [$item['name'], $path];
    $ld[] = ['@type' => 'BreadcrumbList', 'itemListElement' => array_map(function ($c, $i) { return ['@type' => 'ListItem', 'position' => $i + 1, 'name' => $c[0], 'item' => url($c[1])]; }, $crumb, array_keys($crumb))];
} elseif ($page === 'products') {
    $title = ($cat === '' ? 'Products for export from Bangladesh' : "$cat products from Bangladesh") . ' | ' . NAME;
    $own = array_values(array_filter($list, function ($p) { return empty($p['sample']); }));
    $names = implode(', ', array_slice(array_column($own ?: $list, 'name'), 0, 6));
    $desc = cut(($cat === '' ? 'Browse the ' . NAME . ' catalogue' : "$cat for wholesale buyers") . ($names === '' ? '.' : ": $names.") . ' Send one inquiry for your whole order.', 158);
    $index = (bool)$own;
    if ($own) $ld[] = ['@type' => 'ItemList', 'name' => $cat ?: 'Products', 'itemListElement' => array_map(function ($p, $i) { return ['@type' => 'ListItem', 'position' => $i + 1, 'name' => $p['name'], 'url' => url('products/' . $p['id'])]; }, $own, array_keys($own))];
} elseif ($page === 'home') {
    $title = ($site['seoTitle'] ?? '') ?: NAME . ' | Products made in Bangladesh, shipped worldwide';
    $desc = ($site['seoDesc'] ?? '') ?: cut(LEAD . ($realCats ? ' ' . implode(', ', array_slice($realCats, 0, 6)) . '.' : '') . ' Send one inquiry for your whole order.', 158);
    $org = ['@type' => 'Organization', '@id' => url() . '#company', 'name' => NAME, 'url' => url(), 'logo' => url('img/logo.png'), 'slogan' => 'From Bangladesh to the world'];
    if (!empty($site['email'])) $org['email'] = $site['email'];
    $tel = ($site['phone'] ?? '') ?: ($site['whatsapp'] ?? ''); if ($tel !== '') $org['telephone'] = $tel;
    if (!empty($site['address'])) $org['address'] = ['@type' => 'PostalAddress', 'streetAddress' => preg_replace('/\s*\n\s*/', ', ', $site['address']), 'addressCountry' => 'BD'];
    $ld[] = $org; $ld[] = ['@type' => 'WebSite', 'name' => NAME, 'url' => url(), 'publisher' => ['@id' => url() . '#company']];
} else {
    $title = ['inquiry' => 'Your inquiry', 'manage' => 'Manage', 'missing' => 'Page not found'][$page] . ' | ' . NAME;
    $desc = LEAD; $index = false;
}

// ---- the same markup js/app.js draws, so the page looks finished before any script runs
function theme(array $p): string { return in_array($p['theme'] ?? '', ['white', 'mist', 'sprout', 'cane', 'forest'], true) ? $p['theme'] : 'mist'; }
function shape(array $p, ?array $f): string { if (!$f) return ''; $w = $f['fit'] === 'whole' && !($f['bg'] === 'white' && $p['theme'] === 'forest'); return ($w ? 'whole' : 'fill') . ($w && $f['bg'] === 'white' ? ' mul' : ''); }
function img(?array $f, string $alt, bool $lazy = true, string $more = ''): string { return $f ? '<img ' . $more . ' src="uploads/' . h($f['id']) . '" alt="' . h($alt) . '"' . ($f['w'] ? ' width="' . (int)$f['w'] . '" height="' . (int)$f['h'] . '"' : '') . ($lazy ? ' loading="lazy"' : '') . ' decoding="async">' : ''; }
function card(array $p): string { $f = $p['photos'][0] ?? null; return '<article class="card on-g t-' . theme($p) . '" data-pid="' . h($p['id']) . '"><a class="hit" href="products/' . h($p['id']) . '" aria-label="' . h($p['name']) . '"></a><p class="cat">' . h($p['category']) . '</p><h3>' . h($p['name']) . '</h3><p class="tag">' . h($p['tagline']) . '</p><div class="shot ' . shape($p, $f) . '">' . img($f, $p['name']) . '</div>' . (!empty($p['sample']) ? '<span class="smp">Sample</span>' : '') . '</article>'; }
function tile(array $p, bool $wide): string { $f = $p['photos'][0] ?? null; return '<article class="tile on-g t-' . theme($p) . ($wide ? ' wide' : '') . '" data-pid="' . h($p['id']) . '"><div class="txt"><h2>' . h($p['name']) . '</h2><p class="tag">' . h($p['tagline']) . '</p><div class="acts"><a class="btn" href="products/' . h($p['id']) . '" aria-label="Learn more about ' . h($p['name']) . '">Learn more</a></div></div><div class="pic ' . shape($p, $f) . '" data-scrub><span class="glow"></span>' . img($f, $p['name']) . '</div>' . (!empty($p['sample']) ? '<span class="smp">Sample product</span>' : '') . '</article>'; }

$view = '';
if ($page === 'products') {
    $view = '<div class="wrap cat-top"><h1>' . h($cat ?: 'Products') . '</h1></div><div class="bar"><div class="wrap"><div class="chips"><a class="chip" href="products"' . ($cat === '' ? ' aria-current="page"' : '') . '>All</a>';
    foreach ($cats as $c) $view .= '<a class="chip" href="category/' . h(rawurlencode(slug($c))) . '"' . ($c === $cat ? ' aria-current="page"' : '') . '>' . h($c) . '</a>';
    $view .= '</div></div></div><div class="wrap grid">' . implode('', array_map('card', $list)) . '</div>';
} elseif ($page === 'product') {
    $f = $item['photos'][0] ?? null; $t = $trade; $c = $item['category'];
    $add = '<button class="btn" data-add="' . h($item['id']) . '" data-words>Add to inquiry</button>';
    $view = '<div class="sub"><div class="wrap"><strong>' . h($item['name']) . '</strong>' . ($item['specs'] ? '<button class="lk" data-go="d-spec">Details</button>' : '') . '<button class="lk" data-go="d-terms">Export terms</button>' . $add . '</div></div><section class="phero on-g t-' . theme($item) . '"><nav class="crumb" aria-label="Breadcrumb"><a href="products">Products</a>' . ($c ? ' / <a href="category/' . h(rawurlencode(slug($c))) . '">' . h($c) . '</a>' : '') . '</nav><h1>' . h($item['name']) . '</h1><p class="tag">' . h($item['tagline']) . '</p><div class="acts">' . $add . '<button class="btn line" data-go="d-terms">Export terms</button></div><div class="stage ' . shape($item, $f) . '"><span class="glow"></span>' . img($f, $item['name'], false, 'class="main" fetchpriority="high"') . '</div></section>';
    if ($item['description']) $view .= '<section class="desc"><p class="words">' . h($item['description']) . '</p></section>';
    if ($item['highlights']) { $view .= '<section class="wrap his">'; foreach ($item['highlights'] as $x) $view .= '<div><h3>' . h($x[0]) . '</h3><p>' . h($x[1]) . '</p></div>'; $view .= '</section>'; }
    if ($item['specs']) { $view .= '<section class="spec" id="d-spec"><div class="wrap"><h2>Details</h2><dl>'; foreach ($item['specs'] as $x) $view .= '<div><dt>' . h($x[0]) . '</dt><dd>' . h($x[1]) . '</dd></div>'; $view .= '</dl></div></section>'; }
    $view .= '<section class="terms" id="d-terms"><div class="wrap"><h2>Export terms</h2><dl>';
    foreach (['Price' => $t['price'] ?? 'On request', 'Minimum order' => $t['moq'] ?? '', 'Lead time' => $t['lead'] ?? '', 'Packing' => $t['packing'] ?? '', 'HS code' => $t['hs'] ?? '', 'Ships from' => $t['port'] ?? ''] as $k => $x) if ($x !== '') $view .= "<div><dt>$k</dt><dd>" . h($x) . '</dd></div>';
    $view .= '</dl></div></section>';
    $more = array_values(array_filter($all, function ($p) use ($item) { return $p['id'] !== $item['id']; }));
    usort($more, function ($a, $b) use ($c) { return ($b['category'] === $c) <=> ($a['category'] === $c); });
    if ($more) $view .= '<section class="shelf"><div class="wrap head"><h2>More products</h2></div><div class="rail">' . implode('', array_map('card', array_slice($more, 0, 8))) . '</div></section>';
} elseif ($page === 'missing') $view = '<div class="wrap" style="padding-block:60px"><div class="state"><b>This page is not here</b><p>The product may have been removed.</p><a class="btn" href="products">See all products</a></div></div>';

$feat = array_slice(array_values(array_filter($all, function ($p) { return !empty($p['featured']); })), 0, 5) ?: array_slice($all, 0, 5);
$tiles = '';
if ($page === 'home') foreach ($feat as $i => $p) $tiles .= tile($p, $i === 0 && count($feat) % 2 === 1);
$public = ['email' => 1, 'whatsapp' => 1, 'phone' => 1, 'address' => 1, 'statement' => 1, 'seoTitle' => 1, 'seoDesc' => 1];
$boot = json_encode(['products' => $all, 'site' => (object)array_intersect_key($site, $public), 'admin' => isset($_COOKIE['bhe_admin'])], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
$v = function (string $f): string { return $f . '?v=' . @filemtime(__DIR__ . "/$f"); };
$home = $page === 'home';

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');
?><!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<base href="<?= h($base) ?>">
<title><?= h($title) ?></title>
<meta name="description" content="<?= h($desc) ?>">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="<?= $index ? 'index,follow,max-image-preview:large' : 'noindex,follow' ?>">
<?php if ($page !== 'missing'): ?>
<link rel="canonical" href="<?= h(url($path)) ?>">
<?php endif ?>
<meta property="og:site_name" content="<?= NAME ?>">
<meta property="og:type" content="<?= $page === 'product' ? 'product' : 'website' ?>">
<meta property="og:title" content="<?= h($title) ?>">
<meta property="og:description" content="<?= h($desc) ?>">
<meta property="og:url" content="<?= h(url($page === 'missing' ? '' : $path)) ?>">
<meta property="og:image" content="<?= h($image) ?>">
<meta property="og:image:alt" content="<?= h($item['name'] ?? NAME) ?>">
<meta name="twitter:card" content="summary_large_image">
<?php if (!empty($site['google'])): ?>
<meta name="google-site-verification" content="<?= h($site['google']) ?>">
<?php endif ?>
<?php if ($ld): ?>
<script type="application/ld+json"><?= json_encode(['@context' => 'https://schema.org', '@graph' => $ld], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
<?php endif ?>
<link rel="icon" href="img/icon.png" sizes="96x96">
<link rel="apple-touch-icon" href="img/icon-180.png">
<link rel="preload" href="fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="<?= $v('css/site.css') ?>">
<noscript><style>.hero{height:auto}.stick{position:relative}.cap.two{opacity:1;visibility:visible}.cap.one,.scrim,.poster{display:none}.stick{background:#fff url(globe/044.webp) 100% 50%/contain no-repeat}.words span{opacity:1!important}</style></noscript>
</head>
<body>
<a class="skip" href="products">Skip to products</a>
<header class="nav" id="nav">
  <div class="in">
    <a class="brand" href="./"><img src="img/mark.webp" alt="" width="30" height="28"><span><?= NAME ?></span></a>
    <nav aria-label="Main">
      <a href="products" data-nav="products">Products</a>
      <a href="./#order" data-nav="order">How to order</a>
      <a href="./#contact" data-nav="contact">Contact</a>
      <a href="manage" data-nav="manage" id="nav-manage" rel="nofollow" hidden>Manage</a>
    </nav>
    <a class="bag" id="bag" href="inquiry" rel="nofollow" aria-label="Inquiry list">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h16l-1.4 9.1a1.8 1.8 0 0 1-1.8 1.5H7.200a1.8 1.8 0 0 1-1.8-1.500zM8 9.500c0-3.300 1.500-5.600 4-5.600s4 2.300 4 5.600"/><path d="M9.300 13.200v3.200M14.700 13.200v3.200"/></svg>
      <b id="bag-n" hidden>0</b>
    </a>
  </div>
</header>

<main id="home"<?= $home ? '' : ' hidden' ?>>
  <section class="hero" id="hero" aria-label="From Bangladesh to the world">
    <div class="stick">
      <img class="poster" id="poster" src="globe/000.webp" alt="Globe woven from cane strips, with Bangladesh picked out in bright leaf green" <?= $home ? 'fetchpriority="high"' : 'loading="lazy"' ?>>
      <canvas id="globe" aria-hidden="true"></canvas>
      <div class="scrim" id="scrim"></div>
      <span class="pin" id="pin" aria-hidden="true">Bangladesh</span>
      <<?= $home ? 'h1' : 'p' ?> class="cap one" id="cap1">From Bangladesh</<?= $home ? 'h1' : 'p' ?>>
      <div class="cap two" id="cap2">
        <p class="big">To the world.</p>
        <p><?= LEAD ?></p>
        <p class="acts"><a class="btn" href="products">See products</a><a class="btn line" href="./#order">How to order</a></p>
      </div>
    </div>
  </section>

  <section class="say" aria-label="About the company"><p id="say" class="words"><?= h(($site['statement'] ?? '') ?: SAY) ?></p></section>

  <section class="feat" id="feat" aria-label="Featured products"><div id="tiles" class="tiles"><?= $tiles ?></div></section>

  <section class="shelf" id="shelf"<?= $home && $all ? '' : ' hidden' ?>>
    <div class="wrap head"><h2>The whole catalogue</h2><a class="more" href="products">Browse all products</a></div>
    <div class="rail" id="rail" tabindex="0" aria-label="Products, scroll sideways"><?= $home ? implode('', array_map('card', $all)) : '' ?></div>
    <div class="wrap ctl"><button class="rnd" id="rail-prev" aria-label="Previous products">‹</button><button class="rnd" id="rail-next" aria-label="Next products">›</button></div>
  </section>

  <section class="order" id="order">
    <div class="wrap">
      <div>
        <h2>One inquiry for your whole order</h2>
        <ol>
          <li><b>Choose products.</b> Add anything you want priced to your inquiry list.</li>
          <li><b>Set quantities.</b> Say how many you need and where they should go.</li>
          <li><b>Send it once.</b> We answer with prices, packing and shipping for the full list.</li>
        </ol>
        <a class="btn dark" href="inquiry" rel="nofollow">Open inquiry list</a>
      </div>
      <div class="pick"><h3 id="pick-h">Start with one of these</h3><ul id="pick"></ul></div>
    </div>
  </section>
</main>

<main id="view" tabindex="-1"<?= $home ? ' hidden' : '' ?>><?= $view ?></main>

<footer id="contact">
  <div class="wrap">
    <img src="img/logo.webp" alt="Bengal Heritage Export. From Bangladesh to the world" width="300" height="244" loading="lazy">
    <div><h2>Contact</h2><div id="contact-body"><?php foreach (['email', 'phone', 'address'] as $k) if (!empty($site[$k])) echo '<p style="white-space:pre-line">' . h($site[$k]) . '</p>' ?></div></div>
    <div><h2>Products</h2><p><a href="products">All products</a></p><div id="foot-cats"><?php foreach ($cats as $c) echo '<p><a href="category/' . h(rawurlencode(slug($c))) . '">' . h($c) . '</a></p>' ?></div></div>
  </div>
  <p class="wrap fine" id="fine">© <?= gmdate('Y') ?> <?= NAME ?></p>
</footer>
<div id="toast" role="status" aria-live="polite"></div>

<script type="application/json" id="boot"><?= $boot ?></script>
<?php foreach (['store', 'hero', 'app', 'manage', 'boot'] as $s): ?>
<script src="<?= $v("js/$s.js") ?>"></script>
<?php endforeach ?>
</body>
</html>
