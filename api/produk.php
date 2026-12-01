<?php
/* =====================================================
   PRODUK.PHP (khusus penjual)
   POST produk.php?aksi=tambah  (dikirim sebagai form, ada foto)
   POST produk.php?aksi=ubah    (JSON: id, nama_produk, harga)
   POST produk.php?aksi=hapus   (JSON: id)
   ===================================================== */
require 'koneksi.php';

wajib_post();
$uid  = wajib_login();
$toko = ambil_toko_milik($pdo, $uid);
if (!$toko) galat('Daftarkan tokomu dulu di halaman Profil.', 403);

$aksi = $_GET['aksi'] ?? '';

function simpan_foto() {
    if (empty($_FILES['foto']) || $_FILES['foto']['error'] === UPLOAD_ERR_NO_FILE) return null;

    $f = $_FILES['foto'];
    if ($f['error'] !== UPLOAD_ERR_OK)  galat('Foto gagal diunggah.');
    if ($f['size'] > 2 * 1024 * 1024)   galat('Foto maksimal 2 MB.');

    $info = @getimagesize($f['tmp_name']);
    $ekstensi = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!$info || !isset($ekstensi[$info['mime']])) galat('Foto harus berformat JPG, PNG, atau WebP.');

    $folder = __DIR__ . '/../image/uploads';
    if (!is_dir($folder) && !mkdir($folder, 0777, true)) galat('Folder foto tidak bisa dibuat.', 500);

    $nama = bin2hex(random_bytes(8)) . '.' . $ekstensi[$info['mime']];
    if (!move_uploaded_file($f['tmp_name'], $folder . '/' . $nama)) galat('Foto gagal disimpan.', 500);

    return 'image/uploads/' . $nama;
}

function ambil_produk_milik($pdo, $id, $sellerId) {
    $s = $pdo->prepare('SELECT * FROM products WHERE id = ? AND seller_id = ?');
    $s->execute([$id, $sellerId]);
    return $s->fetch() ?: null;
}

/* ---------- Tambah ---------- */
if ($aksi === 'tambah') {
    $nama  = trim($_POST['nama_produk'] ?? '');
    $desk  = trim($_POST['deskripsi'] ?? '');
    $harga = filter_var($_POST['harga'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
    $stok  = filter_var($_POST['stok'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);

    if ($nama === '' || mb_strlen($nama) > 100) galat('Nama produk wajib diisi (maksimal 100 huruf).');
    if ($harga === false) galat('Harga harus berupa angka 0 atau lebih.');
    if ($stok === false)  galat('Stok harus berupa angka 0 atau lebih.');

    $foto = simpan_foto();

    $s = $pdo->prepare('INSERT INTO products (seller_id, nama_produk, harga, stok, deskripsi, foto) VALUES (?, ?, ?, ?, ?, ?)');
    $s->execute([$toko['id'], $nama, $harga, $stok, $desk === '' ? null : $desk, $foto]);

    jawab(['produk' => ambil_produk($pdo, (int)$toko['id'])]);
}

$in = input();
$id = (int)($in['id'] ?? 0);

/* ---------- Ubah ---------- */
if ($aksi === 'ubah') {
    if (!ambil_produk_milik($pdo, $id, $toko['id'])) galat('Produk tidak ditemukan.', 404);

    $nama  = trim($in['nama_produk'] ?? '');
    $harga = filter_var($in['harga'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
    if ($nama === '' || mb_strlen($nama) > 100) galat('Nama produk wajib diisi (maksimal 100 huruf).');
    if ($harga === false) galat('Harga harus berupa angka 0 atau lebih.');

    $pdo->prepare('UPDATE products SET nama_produk = ?, harga = ? WHERE id = ? AND seller_id = ?')
        ->execute([$nama, $harga, $id, $toko['id']]);

    jawab(['produk' => ambil_produk($pdo, (int)$toko['id'])]);
}

/* ---------- Hapus ---------- */
if ($aksi === 'hapus') {
    $p = ambil_produk_milik($pdo, $id, $toko['id']);
    if (!$p) galat('Produk tidak ditemukan.', 404);

    $pdo->prepare('DELETE FROM products WHERE id = ? AND seller_id = ?')->execute([$id, $toko['id']]);

    // hapus berkas foto bila ada
    if ($p['foto'] && preg_match('#^image/uploads/[a-f0-9]+\.(jpg|png|webp)$#', $p['foto'])) {
        @unlink(__DIR__ . '/../' . $p['foto']);
    }
    jawab(['produk' => ambil_produk($pdo, (int)$toko['id'])]);
}

galat('Aksi tidak dikenal.', 404);
