<?php
/* =====================================================
   AUTH.PHP - daftar, masuk, keluar, cek siapa yang login
   Dipanggil: auth.php?aksi=saya | daftar | masuk | keluar | ubah_nama
   ===================================================== */
require 'koneksi.php';

$aksi = $_GET['aksi'] ?? '';

function data_user($pdo, $u) {
    $s = $pdo->prepare('SELECT COUNT(*) FROM sellers WHERE user_id = ?');
    $s->execute([$u['id']]);
    return [
        'id'         => (int)$u['id'],
        'nama'       => $u['nama'],
        'email'      => $u['email'],
        'punya_toko' => (int)$s->fetchColumn() > 0,
    ];
}

/* ---------- Siapa yang sedang login? ---------- */
if ($aksi === 'saya') {
    $uid = user_id();
    if (!$uid) jawab(['user' => null]);

    $s = $pdo->prepare('SELECT id, nama, email FROM users WHERE id = ?');
    $s->execute([$uid]);
    $u = $s->fetch();
    if (!$u) { $_SESSION = []; jawab(['user' => null]); }
    jawab(['user' => data_user($pdo, $u)]);
}

/* ---------- Cek email sudah terdaftar belum? ---------- */
if ($aksi === 'cekEmail') {
    $email = strtolower(trim($_GET['email'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) jawab(['ada' => false]);

    $cek = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $cek->execute([$email]);
    jawab(['ada' => (bool)$cek->fetch()]);
}

wajib_post();
$in = input();

/* ---------- Daftar akun baru ---------- */
if ($aksi === 'daftar') {
    $nama  = trim($in['nama'] ?? '');
    $email = strtolower(trim($in['email'] ?? ''));
    $sandi = (string)($in['password'] ?? '');
    $lahir = $in['tanggal_lahir'] ?? '';

    if ($nama === '' || mb_strlen($nama) > 100) galat('Nama wajib diisi (maksimal 100 huruf).');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 100) galat('Format email tidak valid.');
    if (strlen($sandi) < 6) galat('Password minimal 6 karakter.');

    $tgl = DateTime::createFromFormat('Y-m-d', $lahir);
    if (!$tgl || $tgl->format('Y-m-d') !== $lahir) galat('Tanggal lahir tidak valid.');
    if ($tgl->diff(new DateTime('today'))->y < 18 || $tgl > new DateTime('today')) {
        galat('Maaf, pendaftaran hanya untuk usia 18 tahun ke atas.');
    }

    $cek = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $cek->execute([$email]);
    if ($cek->fetch()) galat('Email ini sudah terdaftar. Silakan masuk.', 409);

    $s = $pdo->prepare('INSERT INTO users (nama, email, password, tanggal_lahir) VALUES (?, ?, ?, ?)');
    $s->execute([$nama, $email, password_hash($sandi, PASSWORD_DEFAULT), $lahir]);
    $id = (int)$pdo->lastInsertId();

    session_regenerate_id(true);
    $_SESSION['user_id'] = $id;
    jawab(['user' => data_user($pdo, ['id' => $id, 'nama' => $nama, 'email' => $email])]);
}

/* ---------- Masuk ---------- */
if ($aksi === 'masuk') {
    $email = strtolower(trim($in['email'] ?? ''));
    $sandi = (string)($in['password'] ?? '');

    $s = $pdo->prepare('SELECT id, nama, email, password FROM users WHERE email = ?');
    $s->execute([$email]);
    $u = $s->fetch();

    if (!$u || !password_verify($sandi, $u['password'])) {
        galat('Email atau password salah.', 401);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$u['id'];
    jawab(['user' => data_user($pdo, $u)]);
}

/* ---------- Keluar ---------- */
if ($aksi === 'keluar') {
    $_SESSION = [];
    session_destroy();
    jawab(['ok' => true]);
}

/* ---------- Ubah nama ---------- */
if ($aksi === 'ubah_nama') {
    $uid  = wajib_login();
    $nama = trim($in['nama'] ?? '');
    if ($nama === '' || mb_strlen($nama) > 100) galat('Nama wajib diisi (maksimal 100 huruf).');

    $pdo->prepare('UPDATE users SET nama = ? WHERE id = ?')->execute([$nama, $uid]);
    jawab(['ok' => true]);
}

galat('Aksi tidak dikenal.', 404);
