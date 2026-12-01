<?php
/* =====================================================
   RATING.PHP
   GET  rating.php?seller_id=3     -> rating toko + ulasan produk toko itu
   POST rating.php?aksi=toko       JSON: seller_id, bintang, komentar
   POST rating.php?aksi=produk     JSON: product_id, bintang, ulasan
   Satu pengguna hanya punya satu penilaian per toko / produk
   (kalau dikirim lagi, penilaian lama diperbarui).
   ===================================================== */
require 'koneksi.php';

$aksi = $_GET['aksi'] ?? '';

/* ---------- Ambil semua ulasan sebuah toko ---------- */
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $sid = (int)($_GET['seller_id'] ?? 0);

    $a = $pdo->prepare(
        'SELECT r.user_id, u.nama, r.bintang, r.komentar AS teks, r.tanggal
         FROM seller_ratings r JOIN users u ON u.id = r.user_id
         WHERE r.seller_id = ? ORDER BY r.tanggal DESC'
    );
    $a->execute([$sid]);

    $b = $pdo->prepare(
        'SELECT r.user_id, u.nama, r.bintang, r.ulasan AS teks, r.tanggal, r.product_id, p.nama_produk
         FROM product_reviews r
         JOIN users u    ON u.id = r.user_id
         JOIN products p ON p.id = r.product_id
         WHERE p.seller_id = ? ORDER BY r.tanggal DESC'
    );
    $b->execute([$sid]);

    $toko   = array_map(function ($r) { $r['user_id'] = (int)$r['user_id']; $r['bintang'] = (int)$r['bintang']; return $r; }, $a->fetchAll());
    $produk = array_map(function ($r) {
        $r['user_id'] = (int)$r['user_id']; $r['bintang'] = (int)$r['bintang']; $r['product_id'] = (int)$r['product_id'];
        return $r;
    }, $b->fetchAll());

    jawab(['toko' => $toko, 'produk' => $produk]);
}

/* ---------- Kirim penilaian ---------- */
wajib_post();
$uid = wajib_login();
$in  = input();

$bintang = filter_var($in['bintang'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 5]]);
if ($bintang === false) galat('Pilih 1 sampai 5 bintang.');

if ($aksi === 'toko') {
    $sid = (int)($in['seller_id'] ?? 0);
    $komentar = mb_substr(trim($in['komentar'] ?? ''), 0, 1000);

    $s = $pdo->prepare('SELECT user_id FROM sellers WHERE id = ?');
    $s->execute([$sid]);
    $toko = $s->fetch();
    if (!$toko) galat('Toko tidak ditemukan.', 404);
    if ((int)$toko['user_id'] === $uid) galat('Kamu tidak bisa menilai tokomu sendiri.', 403);

    $pdo->prepare(
        'INSERT INTO seller_ratings (seller_id, user_id, bintang, komentar) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE bintang = VALUES(bintang), komentar = VALUES(komentar), tanggal = NOW()'
    )->execute([$sid, $uid, $bintang, $komentar === '' ? null : $komentar]);

    jawab(['ok' => true]);
}

if ($aksi === 'produk') {
    $pid = (int)($in['product_id'] ?? 0);
    $ulasan = mb_substr(trim($in['ulasan'] ?? ''), 0, 1000);

    $s = $pdo->prepare('SELECT s.user_id FROM products p JOIN sellers s ON s.id = p.seller_id WHERE p.id = ?');
    $s->execute([$pid]);
    $pemilik = $s->fetch();
    if (!$pemilik) galat('Produk tidak ditemukan.', 404);
    if ((int)$pemilik['user_id'] === $uid) galat('Kamu tidak bisa menilai produkmu sendiri.', 403);

    $pdo->prepare(
        'INSERT INTO product_reviews (product_id, user_id, bintang, ulasan) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE bintang = VALUES(bintang), ulasan = VALUES(ulasan), tanggal = NOW()'
    )->execute([$pid, $uid, $bintang, $ulasan === '' ? null : $ulasan]);

    jawab(['ok' => true]);
}

galat('Aksi tidak dikenal.', 404);
