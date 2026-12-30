/* unit.js — kelola unit, dan login bersama (SSO) untuk aplikasi konsumen. */
function unitResmi() { return Data.c.unit ? Data.c.unit.d.daftar.map(function (u) { return u.nama; }) : []; }
/* Unit resmi; sebelum ada yang didaftarkan, memakai nama yang sudah dipakai. Nilai lama yang belum terdaftar tetap bisa dipilih */
function opsiUnit(nilai) { var d = unitResmi(); if (!d.length) d = unitDipakai(); if (nilai && d.indexOf(nilai) < 0) d = d.concat(nilai); return opsi([['', 'Belum diatur']].concat(d), nilai); }
var JENJANG = [['', 'Bukan jenjang kelas (mis. Yayasan)'], ['SD', 'SD / MI (kelas 1–6)'], ['SMP', 'SMP / MTs (kelas 7–9)'], ['SMA', 'SMA / SMK / MA (kelas 10–13)']];
function isiUnit(K) {
  var d = Data.c.unit.d, L = d.lain, unit = function (u) { return '<b class="nm">' + E(u.nama) + '</b>'; }, tb = function (a, u, ikon, t, k) { return '<button class="tb kc' + (k || '') + '" data-a="' + a + '" data-n="' + E(u.nama) + '">' + ik(ikon) + t + '</button>'; };
  return K('Daftar Unit', 'Dipakai di data pegawai, daftar kelas, dan filter Dashboard. Mengganti nama di sini langsung berlaku untuk semuanya.', tabel([['Nama Unit', unit, 'ut'], ['Jenjang', function (u) { return u.jenjang ? '<span class="chip ungu">' + E(u.jenjang) + '</span>' : '–'; }], ['Pegawai', function (u) { return angka(u.pegawai); }], ['Kelas', function (u) { return angka(u.kelas); }], ['Aksi', function (u) { return '<div class="ak">' + tb('unitPegawai', u, 'pegawai', 'Pegawai') + tb('unitForm', u, 'pensil', 'Ubah') + tb('unitHapus', u, 'hapus', 'Hapus', ' tepi') + '</div>'; }, 'kn']], d.daftar, { st: { hal: 1 }, per: 100, nama: 'unit', kosong: 'Belum ada unit', bantu: 'Klik Tambah Unit, misalnya SDIT dan SMPIT.' }), '<button class="tb utama" data-a="unitForm">' + ik('tambah') + 'Tambah Unit</button>') +
    (L.length ? K('Belum Terdaftar', 'Nama ini dipakai pegawai atau kelas, tetapi belum ada di daftar unit. Daftarkan, atau gabungkan ke unit yang benar.', tabel([['Nama', unit, 'ut'], ['Pegawai', function (u) { return angka(u.pegawai); }], ['Kelas', function (u) { return angka(u.kelas); }], ['Aksi', function (u) { return '<div class="ak">' + tb('unitDaftar', u, 'tambah', 'Daftarkan') + tb('unitHapus', u, 'panah', 'Gabungkan') + '</div>'; }, 'kn']], L, { st: { hal: 1 }, per: 100, nama: 'nama' })) : '');
}
function unitCari(n) { return Data.c.unit.d.daftar.filter(function (u) { return u.nama === n; })[0]; }
/* tambal: perubahan yang langsung diterapkan di memori, supaya menu lain tidak menunggu unduhan ulang */
function simpanUnitKe(aksi, p, b, pesan, tambal) {
  sibuk(b, API.tulis(aksi, p).then(function (x) {
    if (tambal) { pegawaiSemua().forEach(function (r) { var v = tambal(r); if (v !== undefined) Data.ubahOrang('pegawai', { ID_Pegawai: r.ID_Pegawai, Unit_Kerja: v }); }); HST.pegawai.unit = HST.dash.unit = ''; }
    Data.isi('unit', x.data, x.versi ? x.versi.b.unit : ''); Data.setelahTulis(x, ['unit']); tutupLapis(true); if (Router.kini.id === 'setelan') Router.gambar(false); toast(pesan);
  }).catch(gagal));
}
var ganti = function (dari, ke) { return function (r) { return r.Unit_Kerja === dari ? ke : undefined; }; };
Aksi.unitForm = function (b) {
  var u = b.dataset.n && unitCari(b.dataset.n);
  buka(kepalaDialog(u ? 'Ubah Unit' : 'Tambah Unit') + '<form data-s="unitSimpan" data-n="' + E(u ? u.nama : '') + '" novalidate><div class="di"><div class="fd"><label for="un">Nama unit</label><input id="un" name="nama" maxlength="100" value="' + E(u ? u.nama : '') + '" placeholder="Contoh: SMPIT" autocomplete="off"></div><div class="fd"><label for="uj">Jenjang</label><select id="uj" name="jenjang">' + opsi(JENJANG, u ? u.jenjang : '') + '</select><p class="sb">Kelas di jenjang ini otomatis masuk ke unit ini. Bila ada dua unit di jenjang yang sama, atur tiap kelas di Reposisi Siswa → Daftar Kelas.</p></div></div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>', 'kecil'); $('#un').focus();
};
Aksi.unitSimpan = function (f, b) { var n = f.nama.value.trim().replace(/\s+/g, ' '), u = f.dataset.n && unitCari(f.dataset.n); if (n.length < 2) { f.nama.focus(); return toast('Nama unit minimal 2 karakter.', 'galat'); } simpanUnitKe('unit.simpan', { id: u ? u.id : '', nama: n, jenjang: f.jenjang.value }, b, 'Unit ' + n + ' tersimpan', u && ganti(u.nama, n)); };
Aksi.unitDaftar = function (b) { var n = b.dataset.n, j = /\bSD|\bMI\b/i.test(n) ? 'SD' : /\bSMP|\bMTs/i.test(n) ? 'SMP' : /\bSM[AK]|\bMA\b/i.test(n) ? 'SMA' : ''; simpanUnitKe('unit.simpan', { nama: n, jenjang: j }, b, n + ' didaftarkan'); };
Aksi.unitHapus = function (b) {
  var n = b.dataset.n, u = unitCari(n), x = u || Data.c.unit.d.lain.filter(function (l) { return l.nama === n; })[0], ke = unitResmi().filter(function (k) { return k !== n; });
  buka(kepalaDialog((u ? 'Hapus unit ' : 'Gabungkan ') + n) + '<form data-s="unitPindah" data-n="' + E(n) + '"><div class="di"><p>' + (x.pegawai || x.kelas ? 'Dipakai <b>' + angka(x.pegawai) + '</b> pegawai dan <b>' + angka(x.kelas) + '</b> kelas. Pilih ke mana mereka dipindahkan.' : 'Unit ini belum dipakai siapa pun.') + '</p>' + (x.pegawai || x.kelas ? '<div class="fd"><label for="uk">Pindahkan ke</label><select id="uk" name="ke">' + opsi(ke, u ? '' : ke[0], 'Kosongkan (belum diatur)') + '</select></div>' : '') + '</div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb ' + (u ? 'bahaya' : 'utama') + '" type="submit">' + (u ? 'Hapus' : 'Gabungkan') + '</button></footer></form>', 'kecil');
};
Aksi.unitPindah = function (f, b) { var n = f.dataset.n, ke = f.ke ? f.ke.value : ''; simpanUnitKe('unit.pindah', { dari: n, ke: ke }, b, ke ? n + ' digabungkan ke ' + ke : n + ' dihapus', ganti(n, ke)); };
/* Centang pegawai yang masuk unit ini */
Aksi.unitPegawai = function (b) {
  var n = b.dataset.n, P = pegawaiSemua().slice().sort(function (a, c) { return (c.Unit_Kerja === n) - (a.Unit_Kerja === n) || (a.Nama_Lengkap < c.Nama_Lengkap ? -1 : 1); });
  var d = buka(kepalaDialog('Pegawai ' + n, 'Centang pegawai yang masuk unit ini.') + '<form data-s="unitPegawaiSimpan" data-n="' + E(n) + '"><div class="di"><label class="cari">' + ik('cari') + '<input type="search" id="uq" placeholder="Cari nama, jabatan, atau unit..." aria-label="Cari pegawai" autocomplete="off"></label><div class="upg">' + (P.length ? P.map(function (r) { return '<label data-q="' + E((r.Nama_Lengkap + ' ' + r.Jabatan + ' ' + r.Unit_Kerja).toLowerCase()) + '"><input type="checkbox" value="' + E(r.ID_Pegawai) + '"' + (r.Unit_Kerja === n ? ' checked' : '') + '><span><b>' + E(r.Nama_Lengkap) + '</b><small>' + E([r.Jabatan, r.Unit_Kerja || 'Belum ada unit', r.Status_Kerja === 'Aktif' ? '' : 'Nonaktif'].filter(Boolean).join(' · ')) + '</small></span></label>'; }).join('') : '<p>Belum ada pegawai.</p>') + '</div></div><footer class="df"><span class="sb" id="uh"></span><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>');
  var hit = function () { $('#uh', d).textContent = $$('.upg :checked', d).length + ' pegawai dipilih'; }; hit();
  $('.upg', d).addEventListener('change', hit); $('#uq', d).addEventListener('input', function () { var q = this.value.trim().toLowerCase(); $$('.upg label', d).forEach(function (l) { l.hidden = l.dataset.q.indexOf(q) < 0; }); });
};
Aksi.unitPegawaiSimpan = function (f, b) {
  var n = f.dataset.n, m = [], k = []; $$('.upg input', f).forEach(function (c) { if (c.checked !== c.defaultChecked) (c.checked ? m : k).push(c.value); });
  if (!m.length && !k.length) return tutupLapis();
  simpanUnitKe('unit.pegawai', { id: unitCari(n).id, masuk: m, keluar: k }, b, 'Pegawai ' + n + ' diperbarui', function (r) { return m.indexOf(r.ID_Pegawai) >= 0 ? n : k.indexOf(r.ID_Pegawai) >= 0 ? '' : undefined; });
};

/* ---------- Login bersama: #/sso/APP-001/STATE ---------- */
var Sso = {
  baru: false,
  minta: function () { var m = /^#\/sso\/(APP-\d+)\/([\w.~-]{8,200})$/.exec(location.hash); return m && { app: m[1], state: m[2] }; },
  /* Di layar masuk: beri tahu guru aplikasi mana yang meminta */
  judul: function () { var m = this.minta(), k = $('#ketM'); if (!m || !k || DEMO) return; API.panggil('sso.info', { app: m.app }, { diam: true }).then(function (r) { k.innerHTML = 'Masuk untuk melanjutkan ke <b>' + E(r.data.nama) + '</b>'; }, function (e) { k.textContent = e.message; }); },
  tampil: function () {
    var m = this.minta(), me = Sesi.boot.me, self = this, langsung = this.baru; this.baru = false; Router.kini = null; document.title = 'Login bersama · Master Data Sekolah';
    $('#akar').innerHTML = '<main class="masuk"><div class="mk"><span class="lgw tgh">' + Kepala.logo2(Kepala.data()) + '</span><h1 id="ssJ">Login bersama</h1><p id="ssK">Memeriksa aplikasi…</p><div class="asal"><span>Akun</span><b>' + E(me.nama) + '</b></div><button class="tb utama" data-a="ssoLanjut" id="ssL">Lanjutkan</button><button class="tb" data-a="ssoGanti">Ganti akun</button><button class="tl" data-a="ssoBatal">Buka Master Data saja</button></div></main>';
    API.panggil('sso.info', { app: m.app }, { diam: true }).then(function (r) { if (!$('#ssJ')) return; $('#ssJ').textContent = 'Masuk ke ' + r.data.nama; $('#ssK').textContent = 'Nama, email, jabatan, dan unit kerja Anda dikirim ke aplikasi ini.'; if (langsung) self.lanjut(); }, function (e) { if ($('#ssK')) { $('#ssK').textContent = e.message; $('#ssL').hidden = true; } });
  },
  lanjut: function () { var m = this.minta(), b = $('#ssL'); if (!m) return; sibuk(b, API.tulis('sso.izin', m).then(function (r) { if (/^https?:\/\//.test(r.data.url)) location.replace(r.data.url); return new Promise(function () { }); }).catch(gagal)); }
};
Aksi.ssoLanjut = function () { Sso.lanjut(); };
Aksi.ssoGanti = function () { Sesi.hapus(); layarMasuk(); };
Aksi.ssoBatal = function () { location.hash = ''; };

/* ---------- Panduan pasang SSO per aplikasi ---------- */
function kodeSsoGas() {
  return `/* Login bersama Master Data. Tempel di BACKEND aplikasi Anda.
   Memakai Properti skrip yang sama: URL_MASTER dan KUNCI_MASTER. */
function masukDariMaster(kode) {
  var P = PropertiesService.getScriptProperties();
  var r = JSON.parse(UrlFetchApp.fetch(P.getProperty('URL_MASTER') + '?aksi=sso'
    + '&kunci=' + encodeURIComponent(P.getProperty('KUNCI_MASTER'))
    + '&kode=' + encodeURIComponent(kode)).getContentText());
  if (r.status !== 'ok') throw new Error(r.pesan);
  return r.pengguna;   // { id_pegawai, nama, email, jabatan, unit_kerja, peran }
}`;
}
function kodeSsoWeb(alamat) {
  return `/* Tempel di HALAMAN aplikasi Anda. Hubungkan tombol "Masuk dengan akun sekolah" ke masukSSO() */
var MASTER_SSO = '${alamat}';
function masukSSO() {
  var s = crypto.randomUUID();
  sessionStorage.setItem('sso_state', s);
  location.href = MASTER_SSO + s;
}
(function () {
  var q = new URLSearchParams(location.search), kode = q.get('sso_kode');
  if (!kode) return;
  var s = sessionStorage.getItem('sso_state'), cocok = s && s === q.get('sso_state');
  sessionStorage.removeItem('sso_state');
  history.replaceState(null, '', location.pathname + location.hash);
  if (!cocok) { alert('Login dibatalkan. Silakan coba lagi.'); return; }
  kirimKodeKeServer(kode);   // buat fungsi ini: kirim kode ke backend, lalu backend memanggil masukDariMaster(kode)
})();`;
}
function kodeSsoLaravel(alamat) {
  return `// .env (tanda kutip wajib):  MASTER_SSO="${alamat}"
// config/services.php → 'master' tambahkan:  'sso' => env('MASTER_SSO'),
// routes/web.php:
use App\\Models\\User;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Str;
use Illuminate\\Support\\Facades\\{Auth, Hash, Http, Route};

Route::get('/sso/masuk', function () {
    session(['sso_state' => $s = Str::random(40)]);
    return redirect()->away(config('services.master.sso') . $s);
});

Route::get('/sso/kembali', function (Request $q) {
    $s = session()->pull('sso_state');
    abort_unless($s && hash_equals($s, (string) $q->query('sso_state')), 403, 'Login dibatalkan. Silakan coba lagi.');
    $r = Http::timeout(60)->get(config('services.master.url'), [
        'aksi' => 'sso', 'kunci' => config('services.master.key'), 'kode' => $q->query('sso_kode'),
    ])->json();
    abort_unless(($r['status'] ?? '') === 'ok', 403, $r['pesan'] ?? 'Master Data tidak menjawab');

    $p = $r['pengguna'];                   // id_pegawai, nama, email, jabatan, unit_kerja, peran
    $user = User::firstOrCreate(['email' => $p['email']],
        ['name' => $p['nama'], 'password' => Hash::make(Str::random(40))]);
    Auth::login($user);
    session()->regenerate();
    return redirect('/');
});`;
}
Aksi.appSso = function (b, e, jenis) {
  var a = appCari(b.dataset.id), alamat = location.origin + location.pathname.replace(/index\.html$/, '') + '#/sso/' + a.id + '/'; jenis = jenis || 'gas';
  var S = function (n, j, isi) { return '<div><i>' + n + '</i><div><b>' + j + '</b>' + isi + '</div></div>'; }, kode = function (id, t) { return '<pre id="' + id + '">' + E(t) + '</pre><button class="tb kc" type="button" data-a="salinDari" data-dari="' + id + '">' + ik('salin') + 'Salin Kode</button>'; };
  var d = buka(kepalaDialog('Login bersama: ' + a.nama, 'Guru masuk ke aplikasi ini dengan akun Google yang sama, tanpa sandi baru.') + '<div class="di" id="ssoI"></div>', 'lebar');
  var gambar = function () {
    var isi = $('#ssU', d) ? $('#ssU', d).value : a.sso;
    $('#ssoI', d).innerHTML = '<div class="seg"><button type="button" aria-pressed="' + (jenis === 'gas') + '" data-j="gas">Google Apps Script</button><button type="button" aria-pressed="' + (jenis !== 'gas') + '" data-j="lain">Laravel</button></div><div class="lk">' +
      S(1, 'Daftarkan alamat kembali', '<p>Halaman aplikasi yang dibuka setelah guru berhasil masuk. ' + (jenis === 'gas' ? 'Isi alamat halaman masuk aplikasinya.' : 'Untuk kode di bawah, akhiri dengan <code>/sso/kembali</code>.') + '</p><form data-s="appSsoSimpan" data-id="' + E(a.id) + '" novalidate><div class="tbk"><div class="fd"><label for="ssU">Alamat kembali</label><input id="ssU" name="url" type="url" value="' + E(isi) + '" placeholder="' + (jenis === 'gas' ? 'https://scan-jawaban.vercel.app/' : 'https://weekly-guru.sch.id/sso/kembali') + '" autocomplete="off" spellcheck="false"></div><button class="tb utama" type="submit">Simpan</button></div></form><p>Kosongkan untuk mematikan login bersama.</p>') +
      (jenis === 'gas' ? S(2, 'Pasang di backend aplikasi', '<p>Tempel di proyek Apps Script aplikasi itu. Bila sinkron data belum dipasang, isi dulu Properti skrip <code>URL_MASTER</code> dan <code>KUNCI_MASTER</code> (lihat Cara menghubungkan).</p>' + kode('ssG', kodeSsoGas())) + S(3, 'Pasang di halaman aplikasi', '<p>Tambahkan tombol yang memanggil <code>masukSSO()</code>. Setelah backend menerima data guru, buatkan sesi login seperti biasa.</p>' + kode('ssW', kodeSsoWeb(alamat))) :
        S(2, 'Pasang di Laravel', '<p>Pastikan <code>MASTER_URL</code> dan <code>MASTER_KEY</code> sudah ada di <code>.env</code> (lihat Cara menghubungkan). Lalu tempel kode ini.</p>' + kode('ssL2', kodeSsoLaravel(alamat))) + S(3, 'Tambahkan tombol', '<p>Di halaman login, buat tautan ke <code>/sso/masuk</code> dengan tulisan "Masuk dengan akun sekolah".</p>')) +
      S(4, 'Coba dengan satu guru', '<p>Guru harus berstatus Aktif dan emailnya terisi di data pegawai. Akses darurat tidak bisa dipakai untuk login bersama.</p>') + '</div><p class="ket">' + ik('info') + '<span>Aplikasi tidak pernah menerima sandi Google. Yang dikirim hanya kode sekali pakai yang berlaku 2 menit. Guru yang dinonaktifkan tidak bisa login lagi, tetapi sesi yang sudah terbuka di aplikasi lain berakhir sesuai aturan aplikasi itu.</span></p>';
  };
  d.addEventListener('click', function (x) { var t = x.target.closest('[data-j]'); if (t) { jenis = t.dataset.j; gambar(); } }); gambar();
};
Aksi.appSsoSimpan = function (f, b) { var u = f.url.value.trim(); sibuk(b, API.tulis('app.sso', { id: f.dataset.id, url: u }).then(function (x) { terapkanApp(x); if (Router.kini.id === 'app') Hal.app.segar(); toast(u ? 'Login bersama aktif' : 'Login bersama dimatikan'); }).catch(gagal)); };
