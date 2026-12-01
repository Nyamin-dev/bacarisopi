/* =====================================================
   PETA.JS - semua urusan peta
   - PetaLib   : lapisan peta yang bisa memakai Google Maps
                 ATAU Leaflet/OpenStreetMap (otomatis, tergantung
                 GOOGLE_MAPS_API_KEY di data.js)
   - beranda   : peta + daftar toko di index.html
   - PetaPilih : pemilih lokasi toko di profil.html
   Urutan muat: data.js, auth.js, peta.js, lalu toko.js
   ===================================================== */

/* =====================================================
   PetaLib - satu cara memakai peta, dua mesin di baliknya
   buat(idElemen, [lat, lng], zoom)  -> janji berisi objek peta
   peta.tandai(lat, lng, {warna, popup, geser, saatGeser}) -> penanda
   penanda: pindah(lat,lng) buka() hapus() posisi()
   peta: saatKlik(fn) pusat(lat,lng,zoom) muatBatas(titik,maxZoom)
         segarkan() titikSaya(lat,lng)
   ===================================================== */
const PetaLib = (function () {

  const pakaiGoogle = typeof GOOGLE_MAPS_API_KEY === 'string' && GOOGLE_MAPS_API_KEY.trim() !== '';

  /* ---------- Mesin 1: Leaflet + OpenStreetMap ---------- */
  function buatLeaflet(idElemen, tengah, zoom) {
    const peta = L.map(idElemen).setView(tengah, zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap', maxZoom: 19
    }).addTo(peta);

    function ikonBulat(warna) {
      return L.divIcon({
        className: '',
        html: '<span style="display:block;width:22px;height:22px;border-radius:50%;background:' + warna +
              ';border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45)"></span>',
        iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -12]
      });
    }

    return {
      tandai: function (lat, lng, opsi) {
        opsi = opsi || {};
        const pilihan = { draggable: !!opsi.geser };
        if (opsi.warna) pilihan.icon = ikonBulat(opsi.warna);
        const m = L.marker([lat, lng], pilihan).addTo(peta);
        if (opsi.popup) m.bindPopup(opsi.popup);
        if (opsi.geser && opsi.saatGeser) {
          m.on('dragend', function () { const p = m.getLatLng(); opsi.saatGeser(p.lat, p.lng); });
        }
        return {
          pindah: function (a, b) { m.setLatLng([a, b]); },
          buka: function () { m.openPopup(); },
          hapus: function () { peta.removeLayer(m); },
          posisi: function () { const p = m.getLatLng(); return [p.lat, p.lng]; }
        };
      },
      saatKlik: function (fn) { peta.on('click', function (e) { fn(e.latlng.lat, e.latlng.lng); }); },
      pusat: function (lat, lng, z) { peta.setView([lat, lng], z); },
      muatBatas: function (titik, maxZoom) {
        peta.fitBounds(L.latLngBounds(titik), { padding: [40, 40], maxZoom: maxZoom });
      },
      segarkan: function () { peta.invalidateSize(); },
      titikSaya: function (lat, lng) {
        L.circleMarker([lat, lng], { radius: 8, color: '#1a73e8', fillColor: '#1a73e8', fillOpacity: 0.9 })
          .addTo(peta).bindPopup('Lokasi kamu');
      }
    };
  }

  /* ---------- Mesin 2: Google Maps ---------- */
  let janjiGoogle = null;

  function muatGoogle() {   // memuat skrip Google Maps satu kali saja
    if (janjiGoogle) return janjiGoogle;
    janjiGoogle = new Promise(function (selesai, gagal) {
      window.__googleSiap = selesai;
      window.gm_authFailure = function () {   // dipanggil Google bila kunci ditolak
        DB.peringatan('Google Maps menolak API key. Periksa: Maps JavaScript API sudah aktif, penagihan (billing) aktif, dan pembatasan domain mengizinkan http://localhost/*. Buka Console (F12) untuk detailnya.');
      };
      const s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(GOOGLE_MAPS_API_KEY.trim()) +
              '&loading=async&callback=__googleSiap&v=weekly';
      s.async = true;
      s.onerror = function () { gagal(new Error('Skrip Google Maps gagal dimuat (cek koneksi internet).')); };
      document.head.appendChild(s);
    });
    return janjiGoogle;
  }

  function latLngDari(p) {   // posisi bisa berupa LatLng atau objek biasa
    return [typeof p.lat === 'function' ? p.lat() : p.lat, typeof p.lng === 'function' ? p.lng() : p.lng];
  }

  function bulatGoogle(warna, ukuran, garis) {
    const el = document.createElement('div');
    el.style.cssText = 'width:' + ukuran + 'px;height:' + ukuran + 'px;border-radius:50%;background:' + warna +
      ';border:' + garis + 'px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45);transform:translateY(50%)';
    return el;
  }

  async function buatGoogle(idElemen, tengah, zoom) {
    await muatGoogle();
    const lib = await google.maps.importLibrary('maps');
    const markerLib = await google.maps.importLibrary('marker');

    const peta = new lib.Map(document.getElementById(idElemen), {
      center: { lat: tengah[0], lng: tengah[1] },
      zoom: zoom,
      mapId: 'DEMO_MAP_ID',          // ID peta contoh dari Google (cukup untuk belajar)
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false
    });
    const info = new lib.InfoWindow();

    return {
      tandai: function (lat, lng, opsi) {
        opsi = opsi || {};
        const m = new markerLib.AdvancedMarkerElement({
          map: peta,
          position: { lat: lat, lng: lng },
          gmpDraggable: !!opsi.geser,
          content: opsi.warna ? bulatGoogle(opsi.warna, 22, 3) : undefined
        });
        function bukaPopup() {
          if (!opsi.popup) return;
          info.setContent(opsi.popup);
          info.open({ map: peta, anchor: m });
        }
        if (opsi.popup) m.addListener('click', bukaPopup);
        if (opsi.geser && opsi.saatGeser) {
          m.addListener('dragend', function () { const p = latLngDari(m.position); opsi.saatGeser(p[0], p[1]); });
        }
        return {
          pindah: function (a, b) { m.position = { lat: a, lng: b }; },
          buka: bukaPopup,
          hapus: function () { m.map = null; },
          posisi: function () { return latLngDari(m.position); }
        };
      },
      saatKlik: function (fn) { peta.addListener('click', function (e) { fn(e.latLng.lat(), e.latLng.lng()); }); },
      pusat: function (lat, lng, z) { peta.setCenter({ lat: lat, lng: lng }); peta.setZoom(z); },
      muatBatas: function (titik, maxZoom) {
        const batas = new google.maps.LatLngBounds();
        titik.forEach(function (t) { batas.extend({ lat: t[0], lng: t[1] }); });
        peta.fitBounds(batas, 40);
        google.maps.event.addListenerOnce(peta, 'idle', function () {
          if (peta.getZoom() > maxZoom) peta.setZoom(maxZoom);
        });
      },
      segarkan: function () { google.maps.event.trigger(peta, 'resize'); },
      titikSaya: function (lat, lng) {
        new markerLib.AdvancedMarkerElement({ map: peta, position: { lat: lat, lng: lng }, content: bulatGoogle('#1a73e8', 16, 3), title: 'Lokasi kamu' });
      }
    };
  }

  /* ---------- Pintu masuk ---------- */
  async function buat(idElemen, tengah, zoom) {
    if (pakaiGoogle) {
      try {
        return await buatGoogle(idElemen, tengah, zoom);
      } catch (e) {
        DB.peringatan(e.message + ' Peta OpenStreetMap dipakai sebagai gantinya.');
      }
    }
    return buatLeaflet(idElemen, tengah, zoom);
  }

  return { buat: buat, pakaiGoogle: pakaiGoogle };
})();

window.PetaLib = PetaLib;

(function () {

  const PUSAT = [-9.4467, 124.4780];
  const WARNA = { buka: '#2E8B57', menipis: '#E67E22', habis: '#C0392B', tutup: '#8A8A8A' };
  const URUTAN_STATUS = { buka: 0, menipis: 1, habis: 2, tutup: 3 };

  /* =================================================
     BERANDA: peta + daftar toko
     ================================================= */
  async function beranda() {
    const peta = await PetaLib.buat('peta', PUSAT, 15);
    let penanda = {};            // id toko -> penanda di peta
    let semua = [];              // data toko dari server
    let posisiSaya = null;
    let filter = 'semua';
    let kata = '';
    let sudahFit = false;

    // Siapkan data tiap toko
    function ambilData() {
      return semua.map(function (t) {
        return {
          toko: t,
          status: t.status,
          label: DB.labelStatus(t.status, t.total_stok),
          rating: { rata: t.rata_rating, jumlah: t.jumlah_rating },
          harga: t.harga_terendah,
          jarak: posisiSaya ? DB.jarakKm(posisiSaya[0], posisiSaya[1], t.latitude, t.longitude) : null
        };
      });
    }

    function terapkanFilter(data) {
      const hasil = data.filter(function (d) {
        const cocok = (d.toko.nama_toko + ' ' + d.toko.alamat).toLowerCase().indexOf(kata) !== -1;
        if (!cocok) return false;
        if (filter === 'buka') return d.status === 'buka' || d.status === 'menipis';
        return true;
      });

      hasil.sort(function (a, b) {
        if (filter === 'terdekat' && a.jarak !== null) return a.jarak - b.jarak;
        if (filter === 'rating') return b.rating.rata - a.rating.rata;
        const s = URUTAN_STATUS[a.status] - URUTAN_STATUS[b.status];
        return s !== 0 ? s : b.rating.rata - a.rating.rata;
      });
      return hasil;
    }

    function kartu(d) {
      const t = d.toko;
      const harga = d.harga !== null ? 'Mulai ' + DB.rupiah(d.harga) : 'Belum ada produk';
      const jarak = d.jarak !== null ? '<span>' + d.jarak.toFixed(1).replace('.', ',') + ' km</span>' : '';
      return '<article class="kartu-toko" data-id="' + t.seller_id + '">' +
        '<div class="kartu-atas"><h3>' + DB.esc(t.nama_toko) + '</h3>' +
        '<span class="status ' + d.status + '">' + d.label + '</span></div>' +
        '<p class="alamat">' + DB.esc(t.alamat) + '</p>' +
        '<p class="info"><span>' + harga + '</span>' + jarak +
        '<span class="bintang">' + DB.formatRating(d.rating.rata, d.rating.jumlah) + '</span></p>' +
        '<p class="update">' + DB.teksUpdate(t.terakhir_update_stok) + '</p>' +
        '<div class="aksi">' +
        '<a class="btn btn-garis" href="toko.html?id=' + t.seller_id + '">Lihat Detail</a>' +
        '<a class="btn btn-utama" href="https://wa.me/' + DB.nomorWa(t.no_telepon) +
        '" target="_blank" rel="noopener">Hubungi</a></div></article>';
    }

    function tampilkan() {
      const data = terapkanFilter(ambilData());

      // daftar
      document.getElementById('daftar-toko').innerHTML = data.map(kartu).join('');
      document.getElementById('toko-kosong').hidden = data.length > 0;

      // peta
      Object.keys(penanda).forEach(function (k) { penanda[k].hapus(); });
      penanda = {};
      data.forEach(function (d) {
        const t = d.toko;
        penanda[t.seller_id] = peta.tandai(t.latitude, t.longitude, {
          warna: WARNA[d.status],
          popup: '<b>' + DB.esc(t.nama_toko) + '</b><br>' + d.label + '<br>' +
                 (d.harga !== null ? 'Mulai ' + DB.rupiah(d.harga) + '<br>' : '') +
                 '<a href="toko.html?id=' + t.seller_id + '">Lihat detail</a>'
        });
      });

      if (!sudahFit && data.length) {
        peta.muatBatas(data.map(function (d) { return [d.toko.latitude, d.toko.longitude]; }), 15);
        sudahFit = true;
      }
    }

    async function muat() {
      try {
        semua = await DB.semuaToko();
        tampilkan();
      } catch (e) {
        DB.peringatan(e.message);
      }
    }

    // klik kartu -> sorot di peta
    document.getElementById('daftar-toko').addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      const kartuEl = e.target.closest('.kartu-toko');
      if (!kartuEl) return;
      const m = penanda[kartuEl.dataset.id];
      if (m) { const p = m.posisi(); peta.pusat(p[0], p[1], 16); m.buka(); }
    });

    // pencarian
    document.getElementById('cari').addEventListener('input', function (e) {
      kata = e.target.value.toLowerCase().trim();
      tampilkan();
    });

    // filter
    const chips = document.querySelectorAll('.chip');
    function setChip(nilai) {
      filter = nilai;
      chips.forEach(function (c) { c.classList.toggle('aktif', c.dataset.filter === nilai); });
    }

    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        const nilai = c.dataset.filter;
        if (nilai === 'terdekat' && !posisiSaya) {
          if (!navigator.geolocation) return alert('Browser kamu tidak mendukung lokasi.');
          navigator.geolocation.getCurrentPosition(function (pos) {
            posisiSaya = [pos.coords.latitude, pos.coords.longitude];
            peta.titikSaya(posisiSaya[0], posisiSaya[1]);
            setChip('terdekat');
            tampilkan();
          }, function () {
            alert('Lokasi tidak bisa diakses. Izinkan akses lokasi di browser untuk memakai filter "Terdekat".');
            setChip('semua');
            tampilkan();
          });
          return;
        }
        setChip(nilai);
        tampilkan();
      });
    });

    // tab Peta / Daftar (tampilan ponsel)
    const konten = document.querySelector('.konten');
    const tabPeta = document.getElementById('tab-peta');
    const tabDaftar = document.getElementById('tab-daftar');

    function pilihTab(mode) {
      konten.dataset.tampil = mode;
      tabPeta.classList.toggle('aktif', mode === 'peta');
      tabDaftar.classList.toggle('aktif', mode === 'daftar');
      if (mode === 'peta') setTimeout(function () { peta.segarkan(); }, 50);
    }

    tabPeta.addEventListener('click', function () { pilihTab('peta'); });
    tabDaftar.addEventListener('click', function () { pilihTab('daftar'); });
    pilihTab('peta');

    await muat();
    setInterval(muat, 60000);   // segarkan data tiap 1 menit (stok bisa berubah)
  }

  /* =================================================
     PROFIL: pilih lokasi toko saat registrasi
     Dipanggil dari toko.js lewat PetaPilih.mulai()
     ================================================= */
  const PetaPilih = (function () {
    let peta = null;
    let penanda = null;
    let janji = null;

    function setTitik(lat, lng) {
      document.getElementById('toko-lat').value = lat.toFixed(7);
      document.getElementById('toko-lng').value = lng.toFixed(7);
    }

    function pindah(lat, lng) {
      penanda.pindah(lat, lng);
      setTitik(lat, lng);
    }

    function mulai() {
      if (!document.getElementById('peta-pilih')) return;
      if (peta) { setTimeout(function () { peta.segarkan(); }, 50); return; }
      if (janji) return janji;

      janji = (async function () {
        peta = await PetaLib.buat('peta-pilih', PUSAT, 14);
        penanda = peta.tandai(PUSAT[0], PUSAT[1], { geser: true, saatGeser: setTitik });
        peta.saatKlik(pindah);

        document.getElementById('btn-lokasi-saya').addEventListener('click', function () {
          if (!navigator.geolocation) return alert('Browser kamu tidak mendukung lokasi.');
          navigator.geolocation.getCurrentPosition(function (pos) {
            pindah(pos.coords.latitude, pos.coords.longitude);
            peta.pusat(pos.coords.latitude, pos.coords.longitude, 17);
          }, function () {
            alert('Lokasi tidak bisa diakses. Geser penanda secara manual ke lokasi tokomu.');
          });
        });

        setTimeout(function () { peta.segarkan(); }, 50);
      })();
      return janji;
    }

    return { mulai: mulai };
  })();

  window.PetaPilih = PetaPilih;

  if (document.getElementById('peta')) beranda();
})();
