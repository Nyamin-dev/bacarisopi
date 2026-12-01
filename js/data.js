/* =====================================================
   DATA.JS - penghubung ke server (API PHP) + fungsi bantu
   Dimuat PALING AWAL di semua halaman.

   Semua halaman memanggil DB.namaFungsi(...). Sekarang data
   diambil dari database MySQL lewat folder api/, bukan lagi
   dari localStorage. Karena harus menunggu jawaban server,
   fungsi-fungsi di sini bersifat async (dipanggil dengan await).
   ===================================================== */

/* ---------- PENGATURAN ---------- */
// Isi dengan API key Google Maps agar peta memakai Google Maps.
// Biarkan kosong ('') untuk memakai peta OpenStreetMap (gratis, tanpa kunci).
const GOOGLE_MAPS_API_KEY = '';

const DB = (function () {

  const API = '../api/';   // karena file HTML ada di folder html/

  /* ---------- Bicara dengan server ---------- */
  async function panggil(url, opsi) {
    let res;
    try {
      res = await fetch(API + url, opsi);
    } catch (e) {
      throw new Error('Tidak bisa menghubungi server. Pastikan Apache dan MySQL di XAMPP menyala, dan halaman dibuka lewat http://localhost/... (bukan klik dua kali file HTML).');
    }

    let data;
    try {
      data = await res.json();
    } catch (e) {
      throw new Error('Jawaban server tidak terbaca. Buka tab Network di F12 dan lihat isi jawaban file PHP-nya.');
    }

    if (!res.ok) {
      const err = new Error(data.galat || 'Terjadi kesalahan.');
      err.status = res.status;
      err.detail = data.detail;
      throw err;
    }
    return data;
  }

  function kirim(url, isi) {   // kirim data JSON
    return panggil(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isi || {})
    });
  }

  function kirimForm(url, formData) {   // kirim form (dipakai untuk foto)
    return panggil(url, { method: 'POST', body: formData });
  }

  /* ---------- Fungsi bantu tampilan ---------- */
  function esc(teks) {   // cegah HTML/skrip nyasar dari input pengguna
    return String(teks == null ? '' : teks)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function rupiah(angka) {
    return 'Rp' + Number(angka).toLocaleString('id-ID');
  }

  function pesan(el, teks, jenis) {
    if (!el) return;
    el.textContent = teks;
    el.className = 'pesan ' + (jenis || '');
  }

  function peringatan(teks) {   // pita merah di atas halaman
    let el = document.getElementById('banner-galat');
    if (!el) {
      el = document.createElement('div');
      el.id = 'banner-galat';
      el.style.cssText = 'background:#C0392B;color:#fff;padding:10px 16px;text-align:center;font-size:.9rem';
      document.body.insertBefore(el, document.body.firstChild);
    }
    el.textContent = teks;
  }

  function nomorWa(no) {   // 0812... -> 62812...
    let n = String(no).replace(/\D/g, '');
    if (n.charAt(0) === '0') n = '62' + n.slice(1);
    return n;
  }

  function jarakKm(lat1, lng1, lat2, lng2) {   // rumus Haversine
    const r = Math.PI / 180;
    const a = Math.sin((lat2 - lat1) * r / 2) * Math.sin((lat2 - lat1) * r / 2) +
      Math.cos(lat1 * r) * Math.cos(lat2 * r) *
      Math.sin((lng2 - lng1) * r / 2) * Math.sin((lng2 - lng1) * r / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function bintangTeks(n) {
    n = Math.round(n);
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  function formatRating(rata, jumlah) {
    return jumlah ? '★ ' + Number(rata).toFixed(1).replace('.', ',') : 'Belum ada rating';
  }

  /* ---------- Tanggal (waktu dari server berbentuk "2026-11-21 08:30:00") ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }

  function hariIni() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function tanggalIndo(waktu, panjang) {
    const p = String(waktu).slice(0, 10).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('id-ID',
      { day: 'numeric', month: panjang ? 'long' : 'short', year: 'numeric' });
  }

  function teksUpdate(waktu) {
    if (!waktu) return 'Belum pernah update stok';
    if (String(waktu).slice(0, 10) === hariIni()) {
      return 'Diupdate hari ini, ' + String(waktu).slice(11, 16).replace(':', '.');
    }
    return 'Terakhir update ' + tanggalIndo(waktu, false);
  }

  function labelStatus(status, total) {
    if (status === 'buka')    return '● Buka · stok ' + total;
    if (status === 'menipis') return '● Stok menipis · ' + total;
    if (status === 'habis')   return '● Habis';
    return '● Tutup / belum update';
  }

  function fotoUrl(path) {   // foto disimpan di folder image/uploads, halaman ada di html/
    return path ? '../' + path : '';
  }

  /* ---------- Akun ---------- */
  let _user = null;   // menyimpan jawaban "siapa yang login" agar tidak bertanya berulang

  function userAktif() {
    if (!_user) {
      _user = panggil('auth.php?aksi=saya').then(function (r) { return r.user; })
        .catch(function (e) { _user = null; throw e; });
    }
    return _user;
  }

  async function daftar(data) {
    const r = await kirim('auth.php?aksi=daftar', data);
    _user = Promise.resolve(r.user);
    return r.user;
  }

  async function masuk(email, password) {
    const r = await kirim('auth.php?aksi=masuk', { email: email, password: password });
    _user = Promise.resolve(r.user);
    return r.user;
  }

  async function keluar() {
    await kirim('auth.php?aksi=keluar');
    _user = Promise.resolve(null);
  }

  function ubahNama(nama) { return kirim('auth.php?aksi=ubah_nama', { nama: nama }); }

  /* ---------- Toko, produk, stok ---------- */
  function semuaToko()      { return panggil('toko.php'); }
  function getToko(id)      { return panggil('toko.php?id=' + encodeURIComponent(id)); }   // { toko, produk }
  function tokoSaya()       { return panggil('toko.php?aksi=saya'); }                      // { toko, produk }
  function daftarToko(data) { return kirim('toko.php?aksi=daftar', data); }

  function tambahProduk(formData) { return kirimForm('produk.php?aksi=tambah', formData); }
  function ubahProduk(id, nama, harga) { return kirim('produk.php?aksi=ubah', { id: id, nama_produk: nama, harga: harga }); }
  function hapusProduk(id) { return kirim('produk.php?aksi=hapus', { id: id }); }

  function simpanStok(jumlah) { return kirim('stok.php', { jumlah: jumlah }); }   // jumlah: { idProduk: stok }

  /* ---------- Rating dan ulasan ---------- */
  function ulasan(sellerId) { return panggil('rating.php?seller_id=' + encodeURIComponent(sellerId)); }
  function beriRatingToko(sellerId, bintang, komentar) {
    return kirim('rating.php?aksi=toko', { seller_id: sellerId, bintang: bintang, komentar: komentar });
  }
  function beriUlasanProduk(productId, bintang, teks) {
    return kirim('rating.php?aksi=produk', { product_id: productId, bintang: bintang, ulasan: teks });
  }

  function cariEmail(email) {
  return panggil('auth.php?aksi=cekEmail&email=' + encodeURIComponent(email));
}

  return {
    esc: esc, rupiah: rupiah, pesan: pesan, peringatan: peringatan, nomorWa: nomorWa,
    jarakKm: jarakKm, bintangTeks: bintangTeks, formatRating: formatRating,
    hariIni: hariIni, tanggalIndo: tanggalIndo, teksUpdate: teksUpdate,
    labelStatus: labelStatus, fotoUrl: fotoUrl,
    userAktif: userAktif, daftar: daftar, masuk: masuk, cariEmail: cariEmail, keluar: keluar, ubahNama: ubahNama,
    semuaToko: semuaToko, getToko: getToko, tokoSaya: tokoSaya, daftarToko: daftarToko,
    tambahProduk: tambahProduk, ubahProduk: ubahProduk, hapusProduk: hapusProduk,
    simpanStok: simpanStok,
    ulasan: ulasan, beriRatingToko: beriRatingToko, beriUlasanProduk: beriUlasanProduk
  };
  
})();
