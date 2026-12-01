/* =====================================================
   RATING.JS - rating toko, ulasan produk, daftar ulasan
   Dimuat di toko.html setelah data.js, auth.js, peta.js, toko.js
   ===================================================== */

(async function () {
  const form = document.getElementById('form-rating');
  if (!form) return;

  const id = Number(new URLSearchParams(location.search).get('id'));

  let user = null;
  let data = null;
  try {
    user = await DB.userAktif();
    data = await DB.getToko(id);
  } catch (e) {
    if (e.status !== 404) DB.peringatan(e.message);   // 404 sudah ditangani toko.js
    return;
  }

  const toko = data.toko;
  const produk = data.produk;
  let ulasan = { toko: [], produk: [] };

  const pesanRating = document.getElementById('pesan-rating');
  const komentar = document.getElementById('komentar');
  const tombolBintang = document.querySelectorAll('#input-bintang button');
  let nilai = 0;

  /* ---------- Pilihan: nilai toko atau salah satu produk ---------- */
  const labelPilih = document.createElement('label');
  labelPilih.setAttribute('for', 'pilih-target');
  labelPilih.textContent = 'Yang ingin dinilai';

  const pilih = document.createElement('select');
  pilih.id = 'pilih-target';

  form.insertBefore(labelPilih, form.firstChild);
  form.insertBefore(pilih, labelPilih.nextSibling);

  // label lama "Rating pelayanan toko" dibuat netral
  Array.prototype.forEach.call(form.querySelectorAll('label'), function (l) {
    if (l !== labelPilih && !l.htmlFor) l.textContent = 'Rating (1-5 bintang)';
  });

  pilih.innerHTML = '<option value="toko">Pelayanan toko</option>' +
    produk.map(function (p) {
      return '<option value="p' + p.id + '">Produk: ' + DB.esc(p.nama_produk) + '</option>';
    }).join('');

  /* ---------- Bintang ---------- */
  function setNilai(n) {
    nilai = n;
    tombolBintang.forEach(function (b) {
      b.classList.toggle('aktif', Number(b.dataset.nilai) <= n);
    });
  }

  tombolBintang.forEach(function (b) {
    b.addEventListener('click', function () { setNilai(Number(b.dataset.nilai)); });
  });

  // Isi otomatis dengan penilaian sebelumnya (bila ada)
  function muatSebelumnya() {
    setNilai(0);
    komentar.value = '';
    if (!user) return;

    const target = pilih.value;
    let lama;
    if (target === 'toko') {
      lama = ulasan.toko.find(function (r) { return r.user_id === user.id; });
    } else {
      const pid = Number(target.slice(1));
      lama = ulasan.produk.find(function (r) { return r.product_id === pid && r.user_id === user.id; });
    }

    if (lama) {
      setNilai(lama.bintang);
      komentar.value = lama.teks || '';
    }
  }

  pilih.addEventListener('change', function () {
    DB.pesan(pesanRating, '', '');
    muatSebelumnya();
  });

  /* ---------- Daftar ulasan ---------- */
  function tampilkanUlasan() {
    const semua = [];

    ulasan.toko.forEach(function (r) {
      semua.push({ nama: r.nama, bintang: r.bintang, teks: r.teks, tanggal: r.tanggal, label: 'Pelayanan toko' });
    });
    ulasan.produk.forEach(function (r) {
      semua.push({ nama: r.nama, bintang: r.bintang, teks: r.teks, tanggal: r.tanggal, label: 'Produk: ' + r.nama_produk });
    });

    semua.sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); });

    document.getElementById('daftar-ulasan').innerHTML = semua.length ? semua.map(function (u) {
      return '<article class="ulasan">' +
        '<p class="nama">' + DB.esc(u.nama) + ' <span class="bintang">' + DB.bintangTeks(u.bintang) + '</span></p>' +
        '<p>' + (u.teks ? DB.esc(u.teks) : '<em>(tanpa komentar)</em>') + '</p>' +
        '<p class="tanggal">' + DB.esc(u.label) + ' · ' + DB.tanggalIndo(u.tanggal, true) + '</p></article>';
    }).join('') : '<p class="kosong">Belum ada ulasan.</p>';
  }

  async function muatUlasan() {
    try {
      ulasan = await DB.ulasan(id);
    } catch (e) {
      DB.peringatan(e.message);
    }
    tampilkanUlasan();
    muatSebelumnya();
  }

  /* ---------- Kirim ---------- */
  form.addEventListener('submit', async function (e) {
    e.preventDefault();

    if (!user) {
      return DB.pesan(pesanRating, 'Masuk dulu untuk memberi penilaian.', 'galat');
    }
    if (toko.user_id === user.id) {
      return DB.pesan(pesanRating, 'Kamu tidak bisa menilai tokomu sendiri.', 'galat');
    }
    if (nilai < 1) {
      return DB.pesan(pesanRating, 'Pilih jumlah bintang dulu.', 'galat');
    }

    const target = pilih.value;
    const teks = komentar.value.trim();

    try {
      if (target === 'toko') {
        await DB.beriRatingToko(id, nilai, teks);
      } else {
        await DB.beriUlasanProduk(Number(target.slice(1)), nilai, teks);
      }
    } catch (err) {
      return DB.pesan(pesanRating, err.message, 'galat');
    }

    DB.pesan(pesanRating, 'Terima kasih, penilaianmu tersimpan.', 'sukses');
    await muatUlasan();
    if (window.renderHalamanToko) window.renderHalamanToko();
  });

  await muatUlasan();
})();
