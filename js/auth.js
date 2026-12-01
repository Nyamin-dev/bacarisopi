/* =====================================================
   AUTH.JS - daftar, login, menu, dan penjagaan halaman
   Dimuat di semua halaman setelah data.js
   ===================================================== */

(async function () {
  const halaman = location.pathname.split('/').pop() || 'index.html';

  let user = null;
  let serverBermasalah = false;
  try {
    user = await DB.userAktif();
  } catch (e) {
    serverBermasalah = true;
    DB.peringatan(e.message);
  }

  /* ---------- 1. Menu di header ---------- */
  const menuMasuk = document.getElementById('menu-masuk');
  const menuStok = document.getElementById('menu-stok');

  if (user) {
    if (menuMasuk) {
      menuMasuk.textContent = 'Keluar';
      menuMasuk.href = '#';
      menuMasuk.addEventListener('click', async function (e) {
        e.preventDefault();
        await DB.keluar();
        location.href = 'login.html';
      });
    }
    if (menuStok && user.punya_toko) menuStok.hidden = false;
  }

  /* ---------- 2. Penjagaan halaman ---------- */
  // Profil dan Update Stok hanya untuk yang sudah login
  if ((halaman === 'profil.html' || halaman === 'stok.html') && !user && !serverBermasalah) {
    location.replace('login.html');
    return;
  }

  /* ---------- 3. Halaman login / daftar ---------- */
  const formMasuk = document.getElementById('form-masuk');
  const formDaftar = document.getElementById('form-daftar');

  if (formMasuk && formDaftar) {
    const tabMasuk = document.getElementById('tab-masuk');
    const tabDaftar = document.getElementById('tab-daftar');
    const pesanMasuk = document.getElementById('pesan-masuk');
    const pesanDaftar = document.getElementById('pesan-daftar');

    function tampil(mode) {
      const masuk = mode === 'masuk';
      formMasuk.hidden = !masuk;
      formDaftar.hidden = masuk;
      tabMasuk.classList.toggle('aktif', masuk);
      tabDaftar.classList.toggle('aktif', !masuk);
    }

    tabMasuk.addEventListener('click', function () { tampil('masuk'); });
    tabDaftar.addEventListener('click', function () { tampil('daftar'); });

    // Daftar
    formDaftar.addEventListener('submit', async function (e) {
      e.preventDefault();
      DB.pesan(pesanDaftar, 'Memproses...', '');
      try {
        await DB.daftar({
          nama: document.getElementById('daftar-nama').value.trim(),
          email: document.getElementById('daftar-email').value.trim(),
          password: document.getElementById('daftar-password').value,
          tanggal_lahir: document.getElementById('daftar-lahir').value
        });
        location.href = 'index.html';
      } catch (err) {
        DB.pesan(pesanDaftar, err.message, 'galat');
      }
    });

    // Masuk
    formMasuk.addEventListener('submit', async function (e) {
      e.preventDefault();
      DB.pesan(pesanMasuk, 'Memproses...', '');
      try {
        await DB.masuk(
          document.getElementById('masuk-email').value.trim(),
          document.getElementById('masuk-password').value
        );
        location.href = 'index.html';
      } catch (err) {
        DB.pesan(pesanMasuk, err.message, 'galat');
      }
    });
  }

  /* ---------- 4. Data akun di halaman profil ---------- */
  const formAkun = document.getElementById('form-akun');
  if (formAkun && user) {
    document.getElementById('akun-nama').value = user.nama;
    document.getElementById('akun-email').value = user.email;

    formAkun.addEventListener('submit', async function (e) {
      e.preventDefault();
      const nama = document.getElementById('akun-nama').value.trim();
      if (!nama) return;
      try {
        await DB.ubahNama(nama);
        alert('Perubahan disimpan.');
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById('btn-keluar').addEventListener('click', async function () {
      await DB.keluar();
      location.href = 'login.html';
    });
  }
})();
