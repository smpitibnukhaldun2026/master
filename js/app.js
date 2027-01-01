/* app.js — layar masuk dan titik mulai aplikasi. */
function ingatClient(v) { try { localStorage.setItem('mds_cid', v || ''); } catch (e) { } }
function layarMasuk(pesan) {
  var cid = ''; try { cid = localStorage.getItem('mds_cid') || ''; } catch (e) { }
  document.title = 'Masuk · Master Data Sekolah'; document.body.classList.remove('sisi-buka', 'yayasan');
  $('#akar').innerHTML = '<main class="masuk"><div class="mk"><span class="lgw tgh">' + Kepala.logo2(Kepala.data()) + '</span><h1>' + E(Kepala.tersimpan().nama || 'Master Data Sekolah') + '</h1><p id="ketM">Portal Administrasi Data Induk Siswa & Pegawai</p>' + (pesan ? '<div class="awas">' + ik('info') + '<span>' + E(pesan) + '</span></div>' : '') +
    (DEMO ? '<button class="tb biru" data-a="masukDemo">Coba sebagai admin</button><button class="tb" data-a="masukDemo" data-p="guru">Coba sebagai guru</button><button class="tb" data-a="masukDemo" data-p="demo-yayasan">Coba sebagai yayasan</button><small>Mode demo. Isi alamat backend di js/config.js untuk memakai data sekolah.</small>' :
      '<div id="gbtn"></div><small id="gket">Admin, guru, dan yayasan masuk dengan akun Google yang emailnya sudah terdaftar di sekolah.</small><details' + (location.hash === '#darurat' ? ' open' : '') + '><summary>Masuk dengan akses darurat</summary><form data-s="masukDarurat"><div class="fd"><label for="dn">Nama pengguna</label><input id="dn" name="nama" autocomplete="username" autocapitalize="none" required></div><div class="fd"><label for="ds">Kata sandi</label><input id="ds" name="sandi" type="password" autocomplete="current-password" required></div><button class="tb utama" type="submit">Masuk</button></form></details>') + '</div><footer>Sumber Tunggal Data Sekolah • v' + VERSI + '</footer></main>';
  Sso.judul(); if (DEMO) return;
  if (cid) tombolGoogle(cid);
  API.panggil('auth.config', {}, { diam: true }).then(function (r) { ingatClient(r.data.client_id); if (r.data.client_id !== cid) tombolGoogle(r.data.client_id); if (!r.data.client_id) belumGoogle(); }, function (e) { if ($('#gket')) $('#gket').textContent = e.message; });
  fetch(GAS + '?w=1', { mode: 'no-cors' }).catch(function () { });            // isi cache server selagi pengguna mengetik
}
function belumGoogle() { var k = $('#gket'); if (k) { k.textContent = 'Login Google belum diaktifkan. Gunakan akses darurat, lalu isi Client ID di Pengaturan.'; $('.masuk details').open = true; } }
function tombolGoogle(cid) {
  if (!cid) return; var gambar = function () {
    var w = $('#gbtn'); if (!w || !window.google) return; google.accounts.id.initialize({ client_id: cid, callback: function (r) { masukkan('auth.google', { credential: r.credential }); } });
    w.innerHTML = ''; google.accounts.id.renderButton(w, { theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'rectangular', width: Math.min(320, w.clientWidth || 300), locale: 'id' });
  };
  if (window.google) return gambar(); var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = gambar; s.onerror = function () { var k = $('#gket'); if (k) k.textContent = 'Tombol Google tidak dapat dimuat. Periksa koneksi internet.'; }; document.head.appendChild(s);
}
function masukkan(aksi, p) { return Sesi.masuk(aksi, p).then(function () { Sso.baru = true; mulai(); }, function (e) { gagal(e); }); }
Aksi.masukDarurat = function (f, b) { sibuk(b, masukkan('auth.darurat', { nama: f.nama.value, sandi: f.sandi.value })); };
Aksi.masukDemo = function (b) { sibuk(b, siapkanDemo().then(function () { return b.dataset.p ? masukkan('auth.google', { credential: b.dataset.p }) : masukkan('auth.darurat', window.AkunDemo); })); };
function mulai() {
  if (Sso.minta()) return Sso.tampil();
  var jk = guru() && Data.c.jadwalku && Data.c.jadwalku.d;
  if (guru() ? !/^#\/(jadwalku|biodata)$/.test(location.hash) : !/^#\//.test(location.hash) || /^#\/biodata\/?$/.test(location.hash)) history.replaceState(null, '', guru() ? jk && (jk.tugas.length || jk.wali.length) ? '#/jadwalku' : '#/biodata' : '#/dashboard');
  Router.kini = null; kerangka(); Kepala.segar(); Router.tampil();
  setTimeout(function () { Data.prefetch(); }, 60);       // sisa data diambil di latar dalam satu panggilan
}
function siapkanDemo() {
  if (window.ServerDemo) return Promise.resolve();
  return ['demo/gas-tiruan.js', 'demo/server-demo.js'].reduce(function (p, u) { return p.then(function () { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }); }, Promise.resolve());
}
addEventListener('hashchange', function () { if (!Sesi.boot) return Sso.judul(); if (Sso.minta()) Sso.tampil(); else if (!$('#isi')) mulai(); else Router.tampil(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden && Sesi.boot) Data.segarkan(); });
addEventListener('beforeunload', function (e) { var h = Router.kini && Hal[Router.kini.id]; if (Router.kini && /-detail$|^biodata$/.test(Router.kini.id) && h.sedangIsi()) e.preventDefault(); });
Kepala.jam();
if (Sesi.pulihkan()) { if (DEMO) siapkanDemo().then(mulai); else { mulai(); setTimeout(function () { Sesi.perbarui(); }, 1500); } } else layarMasuk();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !DEMO) navigator.serviceWorker.register('sw.js').catch(function () { });
