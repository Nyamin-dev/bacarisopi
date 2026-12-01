/* =====================================================
   TOKO.JS - urusan toko dan produk
   - profil.html : registrasi penjual + kelola produk
   - stok.html   : update stok harian
   - toko.html   : detail toko
   Dimuat setelah data.js, auth.js, dan peta.js
   ===================================================== */

(async function () {
  let user = null;
  try { user = await DB.userAktif(); } catch (e) { /* auth.js sudah menampilkan peringatan */ }

  /* =================================================
     A. PROFIL: registrasi penjual + kelola produk
     ================================================= */
  const formPenjual = document.getElementById('form-penjual');

  if (formPenjual && user) {
    const bagianAjakan = document.getElementById('bagian-ajakan');
    const bagianRegistrasi = document.getElementById('bagian-registrasi');
    const bagianProduk = document.getElementById('bagian-produk');
    const daftarSaya = document.getElementById('produk-saya');
    const pesanPenjual = document.getElementById('pesan-penjual');
    const pesanProduk = document.getElementById('pesan-produk');

    function tampilkanProdukSaya(produk) {
      if (!produk.length) {
        daftarSaya.innerHTML = '<li><span>Belum ada produk.</span></li>';
        return;
      }
      daftarSaya.innerHTML = produk.map(function (p) {
        return '<li><span>' + DB.esc(p.nama_produk) + ' · ' + DB.rupiah(p.harga) + ' · stok ' + p.stok + '</span>' +
          '<span class="aksi-kecil">' +
          '<button type="button" class="btn-kecil" data-aksi="ubah" data-id="' + p.id + '">Ubah</button>' +
          '<button type="button" class="btn-kecil bahaya" data-aksi="hapus" data-id="' + p.id + '">Hapus</button>' +
          '</span></li>';
      }).join('');
    }

    async function perbaruiTampilan() {
      try {
        const r = await DB.tokoSaya();
        if (r.toko) {
          bagianAjakan.hidden = true;
          bagianRegistrasi.hidden = true;
          bagianProduk.hidden = false;
          const menuStok = document.getElementById('menu-stok');
          if (menuStok) menuStok.hidden = false;
          tampilkanProdukSaya(r.produk);
        } else {
          bagianAjakan.hidden = false;
          bagianProduk.hidden = true;
        }
      } catch (e) {
        DB.peringatan(e.message);
      }
    }

    // Mulai berjualan -> tampilkan form registrasi
    document.getElementById('btn-mulai-jual').addEventListener('click', function () {
      bagianAjakan.hidden = true;
      bagianRegistrasi.hidden = false;
      if (window.PetaPilih) PetaPilih.mulai();
    });

    // Simpan registrasi toko
    formPenjual.addEventListener('submit', async function (e) {
      e.preventDefault();
      const lat = parseFloat(document.getElementById('toko-lat').value);
      const lng = parseFloat(document.getElementById('toko-lng').value);

      if (isNaN(lat) || isNaN(lng)) {
        return DB.pesan(pesanPenjual, 'Tentukan lokasi tokomu di peta: geser penanda, klik peta, atau tekan "Gunakan lokasi saya".', 'galat');
      }

      try {
        await DB.daftarToko({
          nama_toko: document.getElementById('toko-nama').value.trim(),
          alamat: document.getElementById('toko-alamat').value.trim(),
          no_telepon: document.getElementById('toko-telepon').value.trim(),
          jam_buka: document.getElementById('toko-buka').value,
          jam_tutup: document.getElementById('toko-tutup').value,
          latitude: lat,
          longitude: lng
        });
        DB.pesan(pesanPenjual, 'Toko berhasil didaftarkan.', 'sukses');
        await perbaruiTampilan();
      } catch (err) {
        DB.pesan(pesanPenjual, err.message, 'galat');
      }
    });

    // Tambah produk
    document.getElementById('form-produk').addEventListener('submit', async function (e) {
      e.preventDefault();
      const foto = document.getElementById('produk-foto').files[0];
      if (foto && foto.size > 2 * 1024 * 1024) {
        return DB.pesan(pesanProduk, 'Foto maksimal 2 MB.', 'galat');
      }

      const data = new FormData();
      data.append('nama_produk', document.getElementById('produk-nama').value.trim());
      data.append('harga', document.getElementById('produk-harga').value);
      data.append('stok', document.getElementById('produk-stok').value);
      data.append('deskripsi', document.getElementById('produk-deskripsi').value.trim());
      if (foto) data.append('foto', foto);

      try {
        const r = await DB.tambahProduk(data);
        e.target.reset();
        DB.pesan(pesanProduk, 'Produk ditambahkan. Ingat: toko baru tampil "Buka" setelah kamu menekan Simpan di halaman Update Stok.', 'sukses');
        tampilkanProdukSaya(r.produk);
      } catch (err) {
        DB.pesan(pesanProduk, err.message, 'galat');
      }
    });

    // Ubah / hapus produk
    daftarSaya.addEventListener('click', async function (e) {
      const tombol = e.target.closest('button[data-aksi]');
      if (!tombol) return;
      const id = Number(tombol.dataset.id);

      try {
        if (tombol.dataset.aksi === 'hapus') {
          if (!confirm('Hapus produk ini beserta ulasannya?')) return;
          const r = await DB.hapusProduk(id);
          tampilkanProdukSaya(r.produk);
        } else {
          const nama = prompt('Nama produk baru:');
          if (nama === null) return;
          const harga = prompt('Harga baru (Rp):');
          if (harga === null) return;
          const angka = parseInt(harga, 10);
          if (!nama.trim() || isNaN(angka) || angka < 0) return alert('Data tidak valid.');
          const r = await DB.ubahProduk(id, nama.trim(), angka);
          tampilkanProdukSaya(r.produk);
        }
      } catch (err) {
        alert(err.message);
      }
    });

    perbaruiTampilan();
  }

  /* =================================================
     B. UPDATE STOK HARIAN
     ================================================= */
  const formStok = document.getElementById('form-stok');

  if (formStok && user) {
    const daftarStok = document.getElementById('daftar-stok');
    const pesanStok = document.getElementById('pesan-stok');
    const elStatus = document.getElementById('status-toko');

    document.getElementById('tanggal-hari-ini').textContent =
      new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    function perbaruiStatus(toko) {
      elStatus.className = 'status ' + toko.status;
      elStatus.textContent = toko.status === 'tutup' ? '● Belum update hari ini' : DB.labelStatus(toko.status, toko.total_stok);
    }

    function tampilkanBaris(produk) {
      document.getElementById('produk-kosong').hidden = produk.length > 0;
      formStok.hidden = produk.length === 0;

      // Kolom sengaja kosong: penjual harus mengisi stok hari ini, bukan menyalin angka kemarin
      daftarStok.innerHTML = produk.map(function (p) {
        return '<div class="baris-stok"><div class="nama-produk"><strong>' + DB.esc(p.nama_produk) + '</strong>' +
          '<small>' + DB.rupiah(p.harga) + ' · stok terakhir: ' + p.stok + '</small></div>' +
          '<input type="number" min="0" step="1" required data-id="' + p.id + '" placeholder="' + p.stok +
          '" aria-label="Jumlah stok ' + DB.esc(p.nama_produk) + '"></div>';
      }).join('');
    }

    try {
      const r = await DB.tokoSaya();
      if (!r.toko) {
        alert('Daftarkan tokomu dulu di halaman Profil.');
        location.replace('profil.html');
        return;
      }
      perbaruiStatus(r.toko);
      tampilkanBaris(r.produk);
    } catch (err) {
      DB.peringatan(err.message);
    }

    formStok.addEventListener('submit', async function (e) {
      e.preventDefault();
      const jumlah = {};
      let valid = true;

      daftarStok.querySelectorAll('input[data-id]').forEach(function (input) {
        const n = parseInt(input.value, 10);
        if (isNaN(n) || n < 0) valid = false;
        jumlah[input.dataset.id] = n;
      });

      if (!valid) return DB.pesan(pesanStok, 'Isi semua jumlah stok dengan angka 0 atau lebih.', 'galat');

      try {
        const r = await DB.simpanStok(jumlah);
        perbaruiStatus(r.toko);
        tampilkanBaris(r.produk);
        DB.pesan(pesanStok, 'Stok tersimpan. Tokomu sekarang tampil di peta.', 'sukses');
      } catch (err) {
        DB.pesan(pesanStok, err.message, 'galat');
      }
    });
  }

  /* =================================================
     C. DETAIL TOKO
     ================================================= */
  const elNamaToko = document.getElementById('nama-toko');

  if (elNamaToko) {
    const id = Number(new URLSearchParams(location.search).get('id'));
    let petaDibuat = false;

    // Dibuat global agar rating.js bisa memanggil ulang setelah ada penilaian baru
    window.renderHalamanToko = async function () {
      let r;
      try {
        r = await DB.getToko(id);
      } catch (err) {
        document.querySelector('.halaman').innerHTML =
          '<p class="kosong">' + DB.esc(err.message) + ' <a href="index.html">Kembali ke beranda</a></p>';
        return;
      }

      const toko = r.toko;
      document.title = toko.nama_toko + ' - Sopi Finder';
      elNamaToko.textContent = toko.nama_toko;

      const elStatus = document.getElementById('status-toko');
      elStatus.className = 'status ' + toko.status;
      elStatus.textContent = DB.labelStatus(toko.status, toko.total_stok);

      document.getElementById('rating-toko').innerHTML = toko.jumlah_rating
        ? DB.formatRating(toko.rata_rating, toko.jumlah_rating) + ' <small>(' + toko.jumlah_rating + ' penilaian)</small>'
        : 'Belum ada rating';
      document.getElementById('alamat-toko').textContent = toko.alamat;
      document.getElementById('jam-toko').textContent = 'Jam buka: ' + toko.jam_buka.replace(':', '.') + ' - ' + toko.jam_tutup.replace(':', '.');
      document.getElementById('update-toko').textContent = DB.teksUpdate(toko.terakhir_update_stok);
      document.getElementById('btn-hubungi').href = 'https://wa.me/' + DB.nomorWa(toko.no_telepon);
      document.getElementById('btn-arah').href =
        'https://www.google.com/maps/dir/?api=1&destination=' + toko.latitude + ',' + toko.longitude;

      // peta kecil (dibuat sekali)
      if (!petaDibuat && window.PetaLib) {
        petaDibuat = true;
        try {
          const peta = await PetaLib.buat('peta-kecil', [toko.latitude, toko.longitude], 16);
          peta.tandai(toko.latitude, toko.longitude, { popup: DB.esc(toko.nama_toko) });
        } catch (err) {
          DB.peringatan(err.message);
        }
      }

      // produk
      document.getElementById('daftar-produk').innerHTML = r.produk.length ? r.produk.map(function (p) {
        const foto = p.foto ? ' style="background-image:url(\'' + DB.esc(DB.fotoUrl(p.foto)) + '\')"' : '';
        return '<article class="kartu-produk"><div class="foto"' + foto + '></div><div class="detail">' +
          '<h3>' + DB.esc(p.nama_produk) + '</h3>' +
          '<p class="harga">' + DB.rupiah(p.harga) + '</p>' +
          '<p class="stok">Stok: ' + p.stok + '</p>' +
          '<p class="bintang">' + DB.formatRating(p.rata_rating, p.jumlah_rating) + '</p>' +
          (p.deskripsi ? '<p>' + DB.esc(p.deskripsi) + '</p>' : '') +
          '</div></article>';
      }).join('') : '<p class="kosong">Belum ada produk.</p>';
    };

    window.renderHalamanToko();
  }
})();
