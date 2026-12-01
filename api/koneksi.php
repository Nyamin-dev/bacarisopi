<?php
/* =====================================================
   KONEKSI.PHP - dipakai oleh semua file API
   Isi: sambungan database, sesi login, dan fungsi bantu
   ===================================================== */

date_default_timezone_set('Asia/Makassar');
session_start();
header('Content-Type: application/json; charset=utf-8');

/* ---------- Fungsi bantu jawaban ---------- */
function jawab($data, $kode = 200) {
    http_response_code($kode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function galat($pesan, $kode = 400) {
    jawab(['galat' => $pesan], $kode);
}

// Kalau ada kesalahan tak terduga, tetap jawab dalam bentuk JSON
set_exception_handler(function ($e) {
    jawab(['galat' => 'Terjadi kesalahan di server.', 'detail' => $e->getMessage()], 500);
});

/* ---------- Sambungan database ---------- */
$pdo = new PDO(
    'mysql:host=localhost;dbname=sopi_finder;charset=utf8mb4',
    'root',   // bawaan XAMPP
    '',       // password kosong (bawaan XAMPP)
    [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]
);
// Samakan zona waktu database dengan PHP (WITA) supaya "hari ini" konsisten
$pdo->exec("SET time_zone = '+08:00'");

/* ---------- Fungsi bantu umum ---------- */
function input() {   // membaca data JSON yang dikirim JavaScript
    static $data = null;
    if ($data === null) {
        $data = json_decode(file_get_contents('php://input'), true);
        if (!is_array($data)) $data = [];
    }
    return $data;
}

function wajib_post() {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') galat('Metode tidak diizinkan.', 405);
}

function user_id() {
    return $_SESSION['user_id'] ?? null;
}

function wajib_login() {
    $id = user_id();
    if (!$id) galat('Silakan masuk dulu.', 401);
    return (int)$id;
}

/* ---------- Toko dan produk ---------- */
function ambil_toko($pdo, $sellerId) {      // dari view v_status_toko (ada status & rating)
    $s = $pdo->prepare('SELECT * FROM v_status_toko WHERE seller_id = ?');
    $s->execute([$sellerId]);
    $t = $s->fetch();
    return $t ? rapikan_toko($t) : null;
}

function ambil_toko_milik($pdo, $userId) {  // dari tabel sellers (data mentah)
    $s = $pdo->prepare('SELECT * FROM sellers WHERE user_id = ?');
    $s->execute([$userId]);
    return $s->fetch() ?: null;
}

function rapikan_toko($t) {                 // ubah teks angka dari database menjadi angka sungguhan
    $t['seller_id']      = (int)$t['seller_id'];
    $t['user_id']        = (int)$t['user_id'];
    $t['latitude']       = (float)$t['latitude'];
    $t['longitude']      = (float)$t['longitude'];
    $t['total_stok']     = (int)$t['total_stok'];
    $t['harga_terendah'] = $t['harga_terendah'] === null ? null : (int)$t['harga_terendah'];
    $t['rata_rating']    = (float)$t['rata_rating'];
    $t['jumlah_rating']  = (int)$t['jumlah_rating'];
    $t['jam_buka']       = substr($t['jam_buka'], 0, 5);
    $t['jam_tutup']      = substr($t['jam_tutup'], 0, 5);
    return $t;
}

function ambil_produk($pdo, $sellerId) {
    $s = $pdo->prepare(
        'SELECT p.id, p.seller_id, p.nama_produk, p.harga, p.stok, p.deskripsi, p.foto,
                COALESCE((SELECT ROUND(AVG(r.bintang), 1) FROM product_reviews r WHERE r.product_id = p.id), 0) AS rata_rating,
                (SELECT COUNT(*) FROM product_reviews r WHERE r.product_id = p.id) AS jumlah_rating
         FROM products p WHERE p.seller_id = ? ORDER BY p.id'
    );
    $s->execute([$sellerId]);
    return array_map('rapikan_produk', $s->fetchAll());
}

function rapikan_produk($p) {
    $p['id']            = (int)$p['id'];
    $p['seller_id']     = (int)$p['seller_id'];
    $p['harga']         = (int)$p['harga'];
    $p['stok']          = (int)$p['stok'];
    $p['rata_rating']   = (float)$p['rata_rating'];
    $p['jumlah_rating'] = (int)$p['jumlah_rating'];
    return $p;
}
