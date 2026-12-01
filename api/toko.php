<?php
/* =====================================================
   TOKO.PHP
   GET  toko.php            -> daftar semua toko (untuk peta)
   GET  toko.php?id=3       -> detail satu toko + produknya
   GET  toko.php?aksi=saya  -> toko milik akun yang login
   POST toko.php?aksi=daftar -> registrasi penjual
   ===================================================== */
require 'koneksi.php';

$aksi = $_GET['aksi'] ?? '';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {

    // Toko milik saya
    if ($aksi === 'saya') {
        $uid  = wajib_login();
        $toko = ambil_toko_milik($pdo, $uid);
        if (!$toko) jawab(['toko' => null, 'produk' => []]);
        jawab([
            'toko'   => ambil_toko($pdo, (int)$toko['id']),
            'produk' => ambil_produk($pdo, (int)$toko['id']),
        ]);
    }

    // Detail satu toko
    if (isset($_GET['id'])) {
        $id   = (int)$_GET['id'];
        $toko = ambil_toko($pdo, $id);
        if (!$toko) galat('Toko tidak ditemukan.', 404);
        jawab(['toko' => $toko, 'produk' => ambil_produk($pdo, $id)]);
    }

    // Semua toko
    $semua = $pdo->query('SELECT * FROM v_status_toko ORDER BY nama_toko')->fetchAll();
    jawab(array_map('rapikan_toko', $semua));
}

/* ---------- Registrasi penjual ---------- */
if ($aksi === 'daftar') {
    $uid = wajib_login();
    $in  = input();

    if (ambil_toko_milik($pdo, $uid)) galat('Kamu sudah punya toko.', 409);

    $nama    = trim($in['nama_toko'] ?? '');
    $alamat  = trim($in['alamat'] ?? '');
    $telepon = preg_replace('/\D/', '', (string)($in['no_telepon'] ?? ''));
    $buka    = $in['jam_buka'] ?? '';
    $tutup   = $in['jam_tutup'] ?? '';
    $lat     = filter_var($in['latitude'] ?? null, FILTER_VALIDATE_FLOAT);
    $lng     = filter_var($in['longitude'] ?? null, FILTER_VALIDATE_FLOAT);

    if ($nama === '' || mb_strlen($nama) > 100)     galat('Nama toko wajib diisi (maksimal 100 huruf).');
    if ($alamat === '' || mb_strlen($alamat) > 255) galat('Alamat wajib diisi (maksimal 255 huruf).');
    if (strlen($telepon) < 9 || strlen($telepon) > 20) galat('Nomor telepon tidak valid.');
    if (!preg_match('/^\d{2}:\d{2}$/', $buka) || !preg_match('/^\d{2}:\d{2}$/', $tutup)) galat('Jam buka/tutup tidak valid.');
    if ($lat === false || $lng === false || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
        galat('Lokasi di peta belum ditentukan.');
    }

    $s = $pdo->prepare(
        'INSERT INTO sellers (user_id, nama_toko, alamat, latitude, longitude, no_telepon, jam_buka, jam_tutup)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $s->execute([$uid, $nama, $alamat, $lat, $lng, $telepon, $buka, $tutup]);

    jawab(['toko' => ambil_toko($pdo, (int)$pdo->lastInsertId())]);
}

galat('Aksi tidak dikenal.', 404);
