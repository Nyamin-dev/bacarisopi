<?php
/* =====================================================
   STOK.PHP - update stok harian (khusus penjual)
   POST stok.php   JSON: { "jumlah": { "idProduk": stok, ... } }
   Efek: stok produk diperbarui, riwayat dicatat, dan toko
   dianggap "sudah update hari ini" (jadi tampil Buka).
   ===================================================== */
require 'koneksi.php';

wajib_post();
$uid  = wajib_login();
$toko = ambil_toko_milik($pdo, $uid);
if (!$toko) galat('Daftarkan tokomu dulu di halaman Profil.', 403);

$jumlah = input()['jumlah'] ?? null;
if (!is_array($jumlah) || count($jumlah) === 0) galat('Data stok kosong.');

$pdo->beginTransaction();
try {
    $cek = $pdo->prepare('SELECT id FROM products WHERE id = ? AND seller_id = ?');
    $upd = $pdo->prepare('UPDATE products SET stok = ? WHERE id = ?');
    $log = $pdo->prepare('INSERT INTO stock_updates (product_id, jumlah_stok, tanggal) VALUES (?, ?, CURDATE())');

    foreach ($jumlah as $idProduk => $n) {
        $n = filter_var($n, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
        if ($n === false) throw new Exception('Jumlah stok harus angka 0 atau lebih.');

        $cek->execute([(int)$idProduk, $toko['id']]);
        if (!$cek->fetch()) throw new Exception('Produk tidak ditemukan.');

        $upd->execute([$n, (int)$idProduk]);
        $log->execute([(int)$idProduk, $n]);
    }

    $pdo->prepare('UPDATE sellers SET terakhir_update_stok = NOW() WHERE id = ?')->execute([$toko['id']]);
    $pdo->commit();
} catch (Exception $e) {
    $pdo->rollBack();
    galat($e->getMessage());
}

jawab([
    'toko'   => ambil_toko($pdo, (int)$toko['id']),
    'produk' => ambil_produk($pdo, (int)$toko['id']),
]);
