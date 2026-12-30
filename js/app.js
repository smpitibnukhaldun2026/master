/* app.js — layar masuk dan titik mulai aplikasi. */
function ingatClient(v) { try { localStorage.setItem('mds_cid', v || ''); } catch (e) { } }
function layarMasuk(pesan) {
  var cid = ''; try { cid = localStorage.getItem('mds_cid') || ''; } catch (e) { }
  document.title = 'Masuk · Master Data Sekolah'; document.body.classList.remove('sisi-buka');
  $('#akar').innerHTML = '<main class="masuk"><div class="mk"><span class="logo">' + ik('sekolah') + '</span><h1>Master Data Sekolah</h1><p>Portal Administrasi Data Induk Siswa & Pegawai</p>' + (pesan ? '<div class="awas">' + ik('info') + '<span>' + E(pesan) + '</span></div>' : '') +
    (DEMO ? '<button class="tb biru" data-a="masukDemo">Coba dengan data contoh</button><small>Mode demo. Isi alamat backend di js/config.js untuk memakai data sekolah.</small>' :
      '<div id="gbtn"></div><small id="gket">Hanya akun Google admin terdaftar yang dapat masuk.</small><details' + (location.hash === '#darurat' ? ' open' : '') + '><summary>Masuk dengan akses darurat</summary><form data-s="masukDarurat"><div class="fd"><label for="dn">Nama pengguna</label><input id="dn" name="nama" autocomplete="username" autocapitalize="none" required></div><div class="fd"><label for="ds">Kata sandi</label><input id="ds" name="sandi" type="password" autocomplete="current-password" required></div><button class="tb utama" type="submit">Masuk</button></form></details>') + '</div><footer>Sumber Tunggal Data Sekolah • v' + VERSI + '</footer></main>';
  if (DEMO) return;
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
function masukkan(aksi, p) { return Sesi.masuk(aksi, p).then(mulai, function (e) { gagal(e); }); }
Aksi.masukDarurat = function (f, b) { sibuk(b, masukkan('auth.darurat', { nama: f.nama.value, sandi: f.sandi.value })); };
Aksi.masukDemo = function (b) { sibuk(b, siapkanDemo().then(function () { return masukkan('auth.darurat', window.AkunDemo); })); };
/* Halaman SSO (#/sso/APP-001/state): tidak membuka dasbor dan tidak menyimpan sesi baru */
function layarSso(app, state) {
  var token = Simpan.ambil('token') || '';
  document.title = 'Login SSO · Master Data Sekolah';
  $('#akar').innerHTML = '<main class="masuk"><div class="mk"><span class="logo">' + ik('sekolah') + '</span><h1>Login dengan SSO</h1><p id="snama">Memeriksa aplikasi…</p><div id="gbtn"></div><small id="gket" role="status"></small></div><footer>Master Data Sekolah • v' + VERSI + '</footer></main>';
  var ket = function (t) { $('#gket').textContent = t; };
  var galat = function (e) { ket(e.message); };
  var tombol = function () {
    ket('Masuk dengan akun Google yang terdaftar di data pegawai.');
    API.panggil('auth.config', {}, { diam: true }).then(function (r) {
      var cid = r.data.client_id; if (!cid) return ket('Login Google belum diaktifkan di Master Data.');
      var gambar = function () {
        google.accounts.id.initialize({ client_id: cid, callback: function (x) {
          ket('Memeriksa akun…'); API.token = '';
          API.panggil('auth.google', { credential: x.credential }).then(function (y) { API.token = y.data.token; return izin(); }).catch(galat);
        } });
        google.accounts.id.renderButton($('#gbtn'), { theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'rectangular', width: 300, locale: 'id' });
      };
      if (window.google) return gambar();
      var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = gambar; s.onerror = function () { ket('Tombol Google tidak dapat dimuat.'); }; document.head.appendChild(s);
    }, galat);
  };
  var izin = function () { ket('Mengembalikan Anda ke aplikasi…'); return API.panggil('sso.izin', { app: app, state: state }).then(function (r) { location.replace(r.data.url); }); };
  API.panggil('sso.info', { app: app }).then(function (r) {
    $('#snama').textContent = 'Masuk ke ' + r.data.nama;
    if (!token) return tombol();
    API.token = token; izin().catch(function () { API.token = ''; tombol(); });       // sesi lama habis atau akses darurat: pilih akun Google
  }, function (e) { $('#snama').textContent = ''; galat(e); });
}
function mulai() {
  if (!/^#\//.test(location.hash)) history.replaceState(null, '', '#/dashboard');
  Router.kini = null; kerangka(); Router.tampil();
  setTimeout(function () { Data.prefetch(); }, 60);       // sisa data diambil di latar dalam satu panggilan
}
function siapkanDemo() {
  if (window.ServerDemo) return Promise.resolve();
  return ['demo/gas-tiruan.js', 'demo/server-demo.js'].reduce(function (p, u) { return p.then(function () { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }); }, Promise.resolve());
}
addEventListener('hashchange', function () { if (Sesi.boot) Router.tampil(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden && Sesi.boot) Data.segarkan(); });
addEventListener('beforeunload', function (e) { var h = Router.kini && Hal[Router.kini.id]; if (Router.kini && /-detail$/.test(Router.kini.id) && h.sedangIsi()) e.preventDefault(); });
var SSO = /^#\/sso\/(APP-\d+)\/([\w.~-]{8,200})$/.exec(location.hash);
if (SSO && !DEMO) layarSso(SSO[1], SSO[2]); else if (Sesi.pulihkan()) { if (DEMO) siapkanDemo().then(mulai); else mulai(); } else layarMasuk();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !DEMO) navigator.serviceWorker.register('sw.js').catch(function () { });
