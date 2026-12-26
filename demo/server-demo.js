/* server-demo.js — DIBUAT OTOMATIS oleh uji/rakit-demo.js. Jangan diedit. Hanya untuk mode demo. */
(function () {
var catatan = '', S = window.__tiruan, console = { log: function (s) { catatan += s + '\n'; }, warn: function () { }, error: function (s) { window.console.error(s); } };
/* Api.gs — pintu masuk. doPost untuk dashboard admin, doGet untuk aplikasi konsumen (baca saja). */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.w) return json_({ ok: true, data: hangatkan_() });
  if (p.aksi || p.kunci) return json_(konsumen_(p));
  return json_({ ok: true, data: { aplikasi: APP_NAMA, versi: APP_VERSION, siap: !!prop_('SPREADSHEET_ID') } });
}

function doPost(e) {
  var t0 = Date.now(), req, res;
  if (e && e.parameter && (e.parameter.aksi || e.parameter.kunci)) return json_({ status: 'error', kode: 405, pesan: 'Endpoint sinkronisasi hanya menerima metode GET.' });
  try { req = JSON.parse(e.postData.contents) || {}; }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  if (req.aksi || req.kunci) return json_({ status: 'error', kode: 405, pesan: 'Endpoint sinkronisasi hanya menerima metode GET.' });
  if (req.action === 'batch') {
    var calls = (req.payload && req.payload.calls) || [];
    res = { ok: true, data: calls.slice(0, 10).map(function (c) { return baca_(c.action, c.payload, req.token); }) };
  } else {
    var sesudah = req.payload && req.payload._sesudah;
    if (sesudah) delete req.payload._sesudah;
    res = jalankan_(req.action, req.payload, req.token);
    if (res.ok && sesudah) {                     // tulis + baca dalam satu perjalanan
      var tok = (res.data && res.data.token) || res.tokenBaru || req.token;
      res.sesudah = sesudah.slice(0, 6).map(function (c) { return baca_(c[0], c[1], tok); });
    }
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}
function baca_(aksi, payload, token) {
  var a = daftarAksi_()[aksi];
  if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Hanya aksi baca yang boleh digabung.' } };
  return jalankan_(aksi, payload, token);
}
function jalankan_(aksi, payload, token) {
  try {
    var semua = daftarAksi_(), a = semua.hasOwnProperty(aksi) ? semua[aksi] : null, me = null;
    if (!a) throw galat_('NOT_FOUND', 'Aksi tidak dikenal.');
    if (!a.publik) { me = periksaToken_(token); if (!me) throw galat_('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk kembali.'); }
    var ver = a.ver && versiKlien_(a.ver);                  // diambil sebelum membaca, supaya tidak pernah mengaku lebih baru dari isinya
    _UBAH = null;
    var res = { ok: true, data: a.fn(payload || {}, me) };
    if (ver) res.ver = ver;
    if (_UBAH) res.versi = _UBAH;
    if (me && me.segarkan) res.tokenBaru = buatSesi_(me.email, me.nama, me.darurat);
    return res;
  } catch (e) {
    if (!e.code) console.error(aksi + ': ' + (e.stack || e.message));    // payload tidak pernah dicatat
    return { ok: false, error: { code: e.code || 'SERVER', message: e.code ? e.message : 'Terjadi kesalahan di server. Detailnya ada di menu Eksekusi Apps Script.', fields: e.fields || null } };
  }
}

/* Auth.gs — login Google (ID token diverifikasi di server), akses darurat, sesi HMAC, daftar admin. */
var SESI_MS = 12 * 3600e3;

function hmac_(s) {
  var k = prop_('SESSION_SECRET'); if (!k) throw galat_('SETUP', 'Backend belum disiapkan. Jalankan setupAppEnvironment.');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, k)).replace(/=+$/, '');
}
function buatSesi_(email, nama, darurat) {
  var now = Date.now();
  var b = Utilities.base64EncodeWebSafe(JSON.stringify({ e: email, n: nama || '', i: now, x: now + SESI_MS, d: darurat ? 1 : 0 }), Utilities.Charset.UTF_8).replace(/=+$/, '');
  return b + '.' + hmac_(b);
}
function periksaToken_(t) {
  var a = String(t || '').split('.');
  if (a.length !== 2 || !samaAman_(hmac_(a[0]), a[1])) return null;
  try {
    var b = a[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (p.x < Date.now() || p.i <= +prop_('REV_' + p.e, 0)) return null;     // kedaluwarsa atau dicabut
    return { email: p.e, nama: p.n, darurat: !!p.d, segarkan: Date.now() - p.i > SESI_MS / 2 };
  } catch (e) { return null; }
}
function aksiAuthConfig_() { return { client_id: prop_('GOOGLE_CLIENT_ID') }; }

function aksiAuthGoogle_(p) {
  var cid = prop_('GOOGLE_CLIENT_ID');
  if (!cid) throw galat_('SETUP', 'Login Google belum diaktifkan. Masuk dengan akses darurat lalu isi Client ID di Pengaturan.');
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(String(p.credential || '')), { muteHttpExceptions: true });
  var i = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : {};
  if (i.aud !== cid || !/^(https:\/\/)?accounts\.google\.com$/.test(i.iss || '') || String(i.email_verified) !== 'true' || +i.exp * 1000 < Date.now()) throw galat_('LOGIN', 'Login Google tidak valid. Coba lagi.');
  var email = String(i.email).toLowerCase(), adm = DB.get('Admin', email);
  if (!adm || adm.Status !== 'Aktif') throw galat_('LOGIN', 'Akun ' + email + ' tidak terdaftar sebagai admin.');
  var nama = i.name || adm.Nama || email;
  return { token: buatSesi_(email, nama), me: { email: email, nama: nama } };
}
/* Akses darurat: 5x gagal → terkunci 15 menit */
function aksiAuthDarurat_(p) {
  var l = LockService.getScriptLock(); if (!l.tryLock(10000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk.');
  try {
    _PROP = null;
    if (+prop_('DARURAT_KUNCI_SAMPAI', 0) > Date.now()) throw galat_('LOGIN', 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
    var hash = prop_('EMERGENCY_PASS_HASH');
    var cocok = hash && samaAman_(hashPass_(String(p.sandi || '').slice(0, 100), prop_('EMERGENCY_SALT')), hash) && String(p.nama || '').trim().toLowerCase() === prop_('EMERGENCY_USER');
    if (!cocok) {
      var n = +prop_('DARURAT_GAGAL', 0) + 1;
      setProps_(n >= 5 ? { DARURAT_GAGAL: '0', DARURAT_KUNCI_SAMPAI: String(Date.now() + 9e5) } : { DARURAT_GAGAL: String(n) });
      throw galat_('LOGIN', 'Nama pengguna atau kata sandi salah.');
    }
    if (prop_('DARURAT_GAGAL', '0') !== '0') setProp_('DARURAT_GAGAL', '0');
  } finally { l.releaseLock(); }
  return { token: buatSesi_('darurat', 'Admin Darurat', true), me: { email: 'darurat', nama: 'Admin Darurat' } };
}
/* Jalankan dari editor bila sandi darurat hilang */
function resetAksesDarurat() {
  var s = acak_(16), salt = Utilities.getUuid();
  setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(s, salt), DARURAT_GAGAL: '0', DARURAT_KUNCI_SAMPAI: '0', REV_darurat: String(Date.now()) });
  console.log('🔐 AKSES DARURAT (catat sekarang, hanya tampil sekali)\n   Nama pengguna : darurat\n   Kata sandi    : ' + s);
}
/* Jalankan dari editor untuk mengeluarkan semua pengguna */
function rotasiSecretSesi() { setProp_('SESSION_SECRET', acak_(64)); console.log('✅ Semua sesi diakhiri.'); }

function aksiBoot_(p, me) {
  return {
    me: { email: me.email, nama: me.nama, darurat: me.darurat },
    sekolah: setelan_('NAMA_SEKOLAH'), tahun: setelan_('TAHUN_AJARAN'), tingkat_akhir: +setelan_('TINGKAT_AKHIR') || 9,
    client_id: prop_('GOOGLE_CLIENT_ID'), sheet_url: 'https://docs.google.com/spreadsheets/d/' + prop_('SPREADSHEET_ID')
  };
}

/* ---------- Daftar admin ---------- */
function aksiAdminList_() { return DB.all('Admin').map(function (r) { return { email: r.Email, nama: r.Nama, status: r.Status }; }); }
function aksiAdminTambah_(p) {
  var email = String(p.email || '').trim().toLowerCase();
  if (!POLA_EMAIL.test(email)) throw galat_('VALIDATION', 'Format email tidak valid.');
  return kunci_(function () {
    if (DB.get('Admin', email)) throw galat_('VALIDATION', 'Email itu sudah terdaftar.');
    DB.insert('Admin', [{ Email: email, Nama: String(p.nama || ''), Status: 'Aktif', Ditambahkan_Pada: sekarang_() }]);
    return aksiAdminList_();
  });
}
function aksiAdminHapus_(p, me) {
  var email = String(p.email || '').toLowerCase();
  if (email === me.email) throw galat_('VALIDATION', 'Anda tidak dapat menghapus akun yang sedang dipakai.');
  return kunci_(function () {
    if (!DB.get('Admin', email)) throw galat_('NOT_FOUND', 'Admin tidak ditemukan.');
    if (DB.all('Admin').length < 2) throw galat_('VALIDATION', 'Harus ada minimal satu admin.');
    DB.hapusIsi('Admin', email);
    setProp_('REV_' + email, Date.now());          // sesi yang masih aktif langsung dicabut
    return aksiAdminList_();
  });
}
/* ---------- Pengaturan ---------- */
function aksiSetelanSimpan_(p, me) {
  var o = {};
  if (p.sekolah !== undefined) { o.NAMA_SEKOLAH = String(p.sekolah).trim().slice(0, 100); if (!o.NAMA_SEKOLAH) throw galat_('VALIDATION', 'Nama sekolah wajib diisi.'); }
  if (p.tahun !== undefined) { if (!tahunSah_(p.tahun)) throw galat_('VALIDATION', 'Tahun ajaran harus berbentuk 2026/2027.'); o.TAHUN_AJARAN = p.tahun; }
  if (p.tingkat_akhir !== undefined) { var n = parseInt(p.tingkat_akhir, 10); if (!(n >= 1 && n <= 13)) throw galat_('VALIDATION', 'Tingkat akhir harus angka 1–13.'); o.TINGKAT_AKHIR = String(n); }
  return kunci_(function () { Object.keys(o).forEach(function (k) { DB.update('Pengaturan', k, { Nilai: o[k] }); }); return aksiBoot_({}, me); });
}
function aksiClientIdSimpan_(p) {
  var v = String(p.client_id || '').trim();
  if (v && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) throw galat_('VALIDATION', 'Client ID harus berakhiran .apps.googleusercontent.com');
  setProp_('GOOGLE_CLIENT_ID', v);
  return { client_id: v };
}

/* Contoh.gs — OPSIONAL. Jalankan isiDataContoh untuk mencoba aplikasi dengan data fiktif.
   Fungsi ini menolak berjalan bila sudah ada data siswa atau pegawai. */
function isiDataContoh() {
  kunci_(function () {
    if (DB.all('Siswa').length || DB.all('Pegawai').length) throw new Error('Sudah ada data. Data contoh hanya boleh diisi ke database kosong.');
    var L = ['Ahmad', 'Rizky', 'Fajar', 'Bagas', 'Dimas', 'Ilham', 'Yusuf', 'Hafiz', 'Arif', 'Galih', 'Naufal', 'Raka'], W = ['Siti', 'Nadia', 'Putri', 'Dewi', 'Aisyah', 'Zahra', 'Intan', 'Salma', 'Rania', 'Laila', 'Fitri', 'Hana'];
    var B = ['Pratama', 'Ramadhan', 'Wijaya', 'Kusuma', 'Lestari', 'Nugroho', 'Hidayat', 'Santoso', 'Maharani', 'Saputra', 'Azzahra', 'Permana', 'Firmansyah', 'Wulandari', 'Hakim'], T = ['Bandung', 'Jakarta', 'Bogor', 'Bekasi', 'Depok', 'Cirebon'], J = ['Jl. Melati', 'Jl. Anggrek Raya', 'Jl. Diponegoro', 'Jl. Kenanga', 'Jl. Merdeka'];
    var x = 7, acak = function (n) { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 65536) % n; }, dua = function (n) { return ('0' + n).slice(-2); };
    var y = +setelan_('TAHUN_AJARAN').slice(0, 4), siswa = [], peg = [], log = [], kini = Date.now(), n = 0;
    [7, 8, 9].forEach(function (tk) {
      ['A', 'B', 'C', 'D'].forEach(function (h) {
        for (var i = 0; i < 20; i++) {
          var pr = acak(2), nm = (pr ? W : L)[acak(12)] + ' ' + B[acak(15)] + (acak(3) ? '' : ' ' + B[acak(15)]), w = sekarang_(kini - acak(170) * 864e5 - acak(40000) * 1000); n++;
          siswa.push({ ID_Siswa: DB.idBaru('Siswa'), NISN: '00' + (91000000 + n * 137), Nama_Lengkap: nm, Jenis_Kelamin: pr ? 'P' : 'L', Tempat_Lahir: T[acak(6)], Tanggal_Lahir: (y - tk - 6) + '-' + dua(1 + acak(12)) + '-' + dua(1 + acak(28)), Kelas: tk + h, Alamat: J[acak(5)] + ' No. ' + (1 + acak(90)) + ', ' + T[acak(6)], No_HP_Wali: '0812' + (10000000 + n * 31337), Email: nm.toLowerCase().replace(/ /g, '.') + n + '@contoh.sch.id', Status_Aktif: acak(18) ? 'Aktif' : 'Nonaktif', Foto_URL: '', Updated_At: w });
        }
      });
    });
    [['Kepala Sekolah', 'Pimpinan'], ['Wakil Kepala Sekolah', 'Kurikulum'], ['Guru Matematika', 'Kurikulum'], ['Guru Bahasa Indonesia', 'Kurikulum'], ['Guru IPA', 'Kurikulum'], ['Guru IPS', 'Kurikulum'], ['Guru Bahasa Inggris', 'Kurikulum'], ['Pembina OSIS', 'Kesiswaan'], ['Guru PJOK', 'Kesiswaan'], ['Kepala Tata Usaha', 'Tata Usaha'], ['Staf Administrasi', 'Tata Usaha'], ['Bendahara', 'Tata Usaha'], ['Koordinator Sarpras', 'Sarana & Prasarana'], ['Pustakawan', 'Perpustakaan'], ['Guru BK', 'Bimbingan Konseling'], ['Guru Tahfiz', 'Kurikulum'], ['Guru Informatika', 'Kurikulum'], ['Petugas Keamanan', 'Sarana & Prasarana']].forEach(function (j, i) {
      var nm = (i % 2 ? W : L)[acak(12)] + ' ' + B[acak(15)] + (i < 9 ? ', S.Pd.' : '');
      peg.push({ ID_Pegawai: DB.idBaru('Pegawai'), NIP: String(19800101 + i * 10203) + '2010' + (100000 + i * 777), Nama_Lengkap: nm, Jabatan: j[0], Unit_Kerja: j[1], Status_Kerja: i === 11 ? 'Nonaktif' : 'Aktif', No_HP: '0857' + (10000000 + i * 424243), Email: nm.split(',')[0].toLowerCase().replace(/ /g, '.') + '@contoh.sch.id', Foto_URL: '', Updated_At: sekarang_(kini - acak(100) * 864e5) });
    });
    siswa.forEach(function (s) { log.push({ Waktu: s.Updated_At, Admin: 'contoh', Tabel: 'Siswa', ID_Data: s.ID_Siswa, Kolom_Diubah: '(Data baru)', Nilai_Lama: '', Nilai_Baru: s.Nama_Lengkap }); });
    peg.forEach(function (s) { log.push({ Waktu: s.Updated_At, Admin: 'contoh', Tabel: 'Pegawai', ID_Data: s.ID_Pegawai, Kolom_Diubah: '(Data baru)', Nilai_Lama: '', Nilai_Baru: s.Nama_Lengkap }); });
    log.sort(function (a, b) { return a.Waktu < b.Waktu ? -1 : 1; });
    DB.insert('Siswa', siswa); DB.insert('Pegawai', peg); DB.insert('Log_Perubahan', log); lengkapiKelas_();
  });
  console.log('✅ Data contoh terisi');
}

/* Data.gs — validasi, simpan identitas siswa/pegawai, foto, log, dan ringkasan dashboard. */
var POLA_EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

function validasi_(o) {
  var g = {};
  Object.keys(o).forEach(function (k) {
    var v = o[k];
    if (k === 'Nama_Lengkap' && (v.length < 3 || v.length > 100)) g[k] = 'Nama wajib diisi, 3–100 karakter.';
    if (k === 'Jenis_Kelamin' && v && v !== 'L' && v !== 'P') g[k] = 'Pilih L atau P.';
    if (k === 'Tempat_Lahir' && v.length > 100) g[k] = 'Maksimal 100 karakter.';
    if (k === 'Alamat' && v.length > 500) g[k] = 'Maksimal 500 karakter.';
    if (k === 'Tanggal_Lahir' && v && !tanggalSah_(v)) g[k] = 'Tanggal tidak valid atau melebihi hari ini.';
    if ((k === 'No_HP' || k === 'No_HP_Wali') && v && !/^(?=\d{10,13}$)(08|628)/.test(v)) g[k] = 'Nomor HP harus 10–13 digit angka dan diawali 08 atau 628.';
    if (k === 'Email' && v && !POLA_EMAIL.test(v)) g[k] = 'Format email tidak valid.';
  });
  return g;
}
function tanggalSah_(s) {
  var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (!m) return false;
  var d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === s && +m[1] >= 1900 && s <= sekarang_().slice(0, 10);
}
function tabelOrang_(t) { if (t !== 'Siswa' && t !== 'Pegawai') throw galat_('VALIDATION', 'Tabel tidak dikenal.'); return TABEL[t]; }

function aksiDataSimpan_(p, me) {
  var c = tabelOrang_(p.tabel), ubah = {};
  Object.keys(p.ubah || {}).forEach(function (k) {
    if (c.edit.indexOf(k) < 0) throw galat_('FORBIDDEN', 'Kolom ' + k + ' tidak dapat diubah dari sini.');
    ubah[k] = sel_(p.ubah[k]).trim();
  });
  var g = validasi_(ubah);
  if (Object.keys(g).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', g);
  return kunci_(function () {
    var r = DB.get(p.tabel, p.id); if (!r) throw galat_('NOT_FOUND', 'Data tidak ditemukan.');
    if (p.dasar && p.dasar !== r.Updated_At) throw galat_('CONFLICT', 'Data ini baru saja diubah admin lain. Data terbaru sudah dimuat, silakan ulangi perubahan Anda.');
    var beda = Object.keys(ubah).filter(function (k) { return (r[k] || '') !== ubah[k]; }), log = [];
    if (beda.length) {
      log = catatLog_(me.email, p.tabel, p.id, beda.map(function (k) { return [k, r[k] || '', ubah[k]]; }));
      var patch = { Updated_At: sekarang_() }; beda.forEach(function (k) { patch[k] = ubah[k]; });
      DB.update(p.tabel, p.id, patch);
    }
    return { rec: r, log: logArray_(log) };
  });
}

/* ---------- Foto: berkas tetap privat di Drive, dashboard mengambilnya lewat API ---------- */
function idBerkas_(url) { var m = /\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})/.exec(url || ''); return m ? m[1] || m[2] : ''; }
function aksiFotoSimpan_(p, me) {
  tabelOrang_(p.tabel);
  if (!DB.get(p.tabel, p.id)) throw galat_('NOT_FOUND', 'Data tidak ditemukan.');
  var m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+\/=]+)$/.exec(p.data || '');
  if (!m) throw galat_('VALIDATION', 'Foto harus JPG atau PNG.');
  var byte = Utilities.base64Decode(m[2]);
  if (byte.length > 2 * 1024 * 1024) throw galat_('VALIDATION', 'Ukuran foto maksimal 2 MB.');
  var jpg = (byte[0] & 255) === 255 && (byte[1] & 255) === 216, png = (byte[0] & 255) === 137 && byte[1] === 80;
  if (!jpg && !png) throw galat_('VALIDATION', 'Berkas bukan gambar JPG/PNG yang sah.');
  // unggah di luar lock karena lambat
  var f = DriveApp.getFolderById(prop_('FOLDER_FOTO_' + p.tabel.toUpperCase())).createFile(Utilities.newBlob(byte, jpg ? 'image/jpeg' : 'image/png', p.id + (jpg ? '.jpg' : '.png')));
  var url = 'https://drive.google.com/file/d/' + f.getId() + '/view', lama = '', hasil;
  try {
    hasil = kunci_(function () {
      var r = DB.get(p.tabel, p.id); lama = r.Foto_URL;
      var log = catatLog_(me.email, p.tabel, p.id, [['Foto_URL', lama, url]]);
      DB.update(p.tabel, p.id, { Foto_URL: url, Updated_At: sekarang_() });
      return { rec: r, log: logArray_(log) };
    });
  } catch (e) { f.setTrashed(true); throw e; }
  var idLama = idBerkas_(lama);
  if (idLama) try { DriveApp.getFileById(idLama).setTrashed(true); } catch (e) { }
  return hasil;
}
function aksiFotoAmbil_(p) {
  tabelOrang_(p.tabel);
  var r = DB.get(p.tabel, p.id), id = r && idBerkas_(r.Foto_URL);
  if (!id) return { data: '' };
  var hit = CacheX.get('foto_' + id); if (hit) return hit;
  try {
    var b = DriveApp.getFileById(id).getBlob();
    if (b.getContentType().indexOf('image/') !== 0) return { data: '' };
    var o = { data: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
    CacheX.put('foto_' + id, o, 21600);
    return o;
  } catch (e) { return { data: '' }; }
}

/* ---------- Log ---------- */
var LOG_MAKS = 2000;
function aksiLogList_(p) {
  var k = TABEL.Log_Perubahan.kolom, r = DB.all('Log_Perubahan').filter(function (x) {
    var t = x.Waktu.slice(0, 10);
    return (!p.dari || t >= p.dari) && (!p.sampai || t <= p.sampai) && (!p.tabel || x.Tabel === p.tabel);
  });
  return { head: k, total: r.length, rows: logArray_(r.slice(-LOG_MAKS).reverse()) };
}

/* ---------- Ringkasan dashboard: dihitung sekali per versi data ---------- */
function aksiDash_() {
  var key = 'dash_' + versi_('data') + sekarang_().slice(0, 7), d = CacheX.get(key);
  if (!d) { d = hitungDash_(); CacheX.put(key, d, 3600); }
  d.sinkron = sinkronTerakhir_();
  return d;
}
function hitungDash_() {
  var S = DB.all('Siswa'), P = DB.all('Pegawai'), L = DB.all('Log_Perubahan'), unit = {}, kelas = {}, tren = {}, blnIni = sekarang_().slice(0, 7), baru = { Siswa: 0, Pegawai: 0 };
  var aktifS = 0, aktifP = 0;
  S.forEach(function (r) {
    var k = kelas[r.Kelas || '(tanpa kelas)'] = kelas[r.Kelas || '(tanpa kelas)'] || [0, 0];
    if (r.Status_Aktif === 'Aktif') { aktifS++; k[0]++; } else k[1]++;
  });
  P.forEach(function (r) { if (r.Status_Kerja === 'Aktif') aktifP++; if (r.Unit_Kerja) unit[r.Unit_Kerja] = (unit[r.Unit_Kerja] || 0) + 1; });
  var y = +blnIni.slice(0, 4), m = +blnIni.slice(5), bulan = [];
  for (var i = 11; i >= 0; i--) { var n = y * 12 + m - 1 - i, b = Math.floor(n / 12) + '-' + ('0' + (n % 12 + 1)).slice(-2); bulan.push(b); tren[b] = 0; }
  L.forEach(function (r) {
    var b = r.Waktu.slice(0, 7); if (tren[b] !== undefined) tren[b]++;
    if (b === blnIni && r.Kolom_Diubah === '(Data baru)') baru[r.Tabel]++;
  });
  var th = setelan_('TAHUN_AJARAN'), akhir = [], ada = {};
  for (var j = L.length - 1; j >= 0 && akhir.length < 5; j--) {      // gabungkan kolom yang diubah bersamaan
    var x = L[j], kunci = x.Waktu + x.Tabel + x.ID_Data;
    if (ada[kunci]) { ada[kunci].kolom.push(x.Kolom_Diubah); continue; }
    if (x.Tabel !== 'Siswa' && x.Tabel !== 'Pegawai') continue;
    var o = DB.get(x.Tabel, x.ID_Data) || {};
    akhir.push(ada[kunci] = { tabel: x.Tabel, id: x.ID_Data, nama: o.Nama_Lengkap || x.ID_Data, ket: x.Tabel === 'Siswa' ? 'Kelas ' + (o.Kelas || '-') : o.Jabatan || '', kolom: [x.Kolom_Diubah], waktu: x.Waktu });
  }
  return {
    siswa: { total: S.length, aktif: aktifS, baru: baru.Siswa }, pegawai: { total: P.length, aktif: aktifP, baru: baru.Pegawai },
    kelas: DB.all('Kelas').filter(function (r) { return r.Tahun_Ajaran === th && r.Status === 'Aktif'; }).length,
    unit: unit, perKelas: Object.keys(kelas).sort().map(function (k) { return [k, kelas[k][0], kelas[k][1], tingkatDari_(k)]; }),
    tren: bulan.map(function (b) { return [b, tren[b]]; }), terakhir: akhir
  };
}

/* Inti.gs — mesin server: Script Properties satu pintu, kriptografi, cache berversi,
   tabel di memori, tulis per blok, dan lock pendek (pola gas-scale-turbo2). */

/* ---------- Script Properties: dibaca sekali per eksekusi ---------- */
var _PROP = null;
function props_() { return PropertiesService.getScriptProperties(); }
function prop_(k, def) {
  if (!_PROP) _PROP = props_().getProperties();
  var v = _PROP[k];
  return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v;
}
function setProps_(o) { props_().setProperties(o); if (_PROP) Object.keys(o).forEach(function (k) { _PROP[k] = String(o[k]); }); }
function setProp_(k, v) { var o = {}; o[k] = String(v); setProps_(o); }
function delProp_(k) { props_().deleteProperty(k); if (_PROP) delete _PROP[k]; }

/* ---------- Kriptografi ---------- */
function acak_(n) {
  var h = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid())
      .forEach(function (b) { b = b & 0xff; if (s.length < n && b < 224) s += h[b % 56]; });
  }
  return s;
}
function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function sha_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)).replace(/=+$/, ''); }
function samaAman_(a, b) {
  a = String(a); b = String(b); if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/* ---------- Waktu & galat ---------- */
var ZONA = 'Asia/Jakarta';
function sekarang_(ms) { return Utilities.formatDate(new Date(ms || Date.now()), ZONA, 'yyyy-MM-dd HH:mm:ss'); }
function galat_(kode, pesan, fields) { var e = new Error(pesan); e.code = kode; e.fields = fields || null; return e; }

/* ---------- CacheX: nilai dimampatkan lalu dipecah per 90 KB ---------- */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      var s = head.slice(1);
      if (head.charAt(0) === '#') {
        var m = s.split(':'), n = +m[0], keys = [];
        for (var i = 0; i < n; i++) keys.push(key + '#' + m[1] + i);
        var bagian = c.getAll(keys); s = '';
        for (var j = 0; j < n; j++) { if (bagian[keys[j]] == null) return null; s += bagian[keys[j]]; }
      }
      return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(s), 'application/x-gzip')).getDataAsString());
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(val), 'text/plain')).getBytes()), c = this.c();
      if (s.length < this.SZ) { c.put(key, '=' + s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ), nonce = Utilities.getUuid().slice(0, 6), m = {};
      if (n > 40) return false;
      for (var i = 0; i < n; i++) m[key + '#' + nonce + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '#' + n + ':' + nonce, ttl);   // kepala ditulis terakhir
      return true;
    } catch (e) { return false; }
  }
};

/* Versi disimpan satu kunci per lingkup, supaya pembaca tidak bisa menimpa versi baru milik penulis */
var _VERS = {};
function versi_(l) {
  if (_VERS[l]) return _VERS[l];
  var c = CacheService.getScriptCache(), v = c.get('v_' + l);
  if (!v) { v = Utilities.getUuid().slice(0, 8); c.put('v_' + l, v, 21600); }
  return (_VERS[l] = v);
}
function naikkanVersi_(daftar) {
  var m = {}; daftar.forEach(function (l) { m['v_' + l] = _VERS[l] = Utilities.getUuid().slice(0, 8); });
  CacheService.getScriptCache().putAll(m, 21600);
}
function versiKlien_(k) { return VERSI_KLIEN[k].map(versi_).join(''); }
function semuaVersi_() { var o = {}; Object.keys(VERSI_KLIEN).forEach(function (k) { o[k] = versiKlien_(k); }); return o; }
/* Jalankan manual dari editor bila perlu membuang seluruh cache */
function bersihkanCache() { naikkanVersi_(Object.keys(TABEL).concat(['data'])); _DB = {}; }

/* ---------- Mesin tabel ---------- */
var _SS = null, _DB = {}, _PEND = {};
function ss_() {
  if (!_SS) { var id = prop_('SPREADSHEET_ID'); if (!id) throw galat_('SETUP', 'Backend belum disiapkan. Jalankan setupAppEnvironment di editor Apps Script.'); _SS = SpreadsheetApp.openById(id); }
  return _SS;
}
function sheet_(t) { var sh = ss_().getSheetByName(t); if (!sh) throw galat_('SETUP', 'Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment.'); return sh; }
function keTeks_(v) {
  if (v instanceof Date) {
    var jam = Utilities.formatDate(v, ZONA, 'HH:mm:ss');
    return Utilities.formatDate(v, ZONA, jam === '00:00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
  }
  return v === null || v === undefined ? '' : String(v);
}
function muat_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_(t), hit = CacheX.get(key), head, mentah;
  if (hit) { head = hit.h; mentah = hit.r; }
  else {
    var sh = sheet_(t), v = sh.getDataRange().getValues();
    head = v[0].map(String); mentah = v.slice(1).map(function (r) { return r.map(keTeks_); });
    CacheX.put(key, { h: head, r: mentah }, 3600);
  }
  var rows = mentah.map(function (r) { var o = {}; for (var i = 0; i < head.length; i++) o[head[i]] = r[i]; return o; });
  return (_DB[t] = { head: head, rows: rows, n0: rows.length, idx: null });
}
function indeks_(t) {
  var d = muat_(t), pk = TABEL[t].pk;
  if (!d.idx) { d.idx = {}; d.rows.forEach(function (r, i) { if (r[pk]) d.idx[r[pk]] = i; }); }
  return d.idx;
}
/* Nilai aman untuk sel: buang pemicu rumus di awal teks */
function sel_(v) { return v === null || v === undefined ? '' : String(v).replace(/^[=+\-@\t\r\n ]+/, '').slice(0, 5000); }
var DB = {
  all: function (t) { var pk = TABEL[t].pk || 'Waktu'; return muat_(t).rows.filter(function (r) { return r[pk]; }); },
  get: function (t, id) { var i = indeks_(t)[id]; return i === undefined ? null : muat_(t).rows[i]; },
  insert: function (t, baris) {
    var d = muat_(t), p = _PEND[t] = _PEND[t] || { ubah: {}, baru: false }, pk = TABEL[t].pk;
    if (pk) indeks_(t);
    baris.forEach(function (r) {
      d.head.forEach(function (h) { r[h] = sel_(r[h]); });
      if (pk) d.idx[r[pk]] = d.rows.length;
      d.rows.push(r);
    });
    p.baru = true;
  },
  update: function (t, id, patch) {
    var i = indeks_(t)[id]; if (i === undefined) throw galat_('NOT_FOUND', 'Data ' + id + ' tidak ditemukan.');
    DB.updateBaris(t, i, patch);
  },
  updateBaris: function (t, i, patch) {
    var d = muat_(t), p = _PEND[t] = _PEND[t] || { ubah: {}, baru: false };
    if (i < d.n0 && p.ubah[i] === undefined) p.ubah[i] = d.rows[i][TABEL[t].pk] || '';     // kunci semula, untuk pencocokan sebelum menulis
    Object.keys(patch).forEach(function (k) { d.rows[i][k] = sel_(patch[k]); });
  },
  hapusIsi: function (t, id) { var o = {}; muat_(t).head.forEach(function (h) { o[h] = ''; }); var i = indeks_(t)[id]; DB.updateBaris(t, i, o); delete _DB[t].idx[id]; },
  /* ID berikutnya, dihitung sekali per eksekusi */
  idBaru: function (t) {
    var d = muat_(t), c = TABEL[t];
    if (!d.urut) d.urut = d.rows.reduce(function (m, r) { return Math.max(m, parseInt(String(r[c.pk]).slice(c.awalan.length), 10) || 0); }, 0);
    d.urut++;
    var lebar = c.awalan === 'APP-' ? 3 : 4, s = String(d.urut);
    while (s.length < lebar) s = '0' + s;
    return c.awalan + s;
  }
};
/* Pengaman: bila baris di Sheets dihapus, disisipkan, atau diurutkan manual, posisi di cache bergeser.
   Dalam hal itu tidak ada yang ditulis; cache dibuang dan klien mengulang otomatis dengan posisi yang benar. */
function cocokkan_(t) {
  var p = _PEND[t], d = _DB[t], sh = sheet_(t), akhir = sh.getLastRow(), idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; });
  var beda = akhir - 1 > d.n0;
  if (!beda && idx.length) {
    var a = idx[0], n = idx[idx.length - 1] - a + 1, v = sh.getRange(a + 2, d.head.indexOf(TABEL[t].pk) + 1, n, 1).getValues();
    beda = idx.some(function (i) { return keTeks_(v[i - a][0]) !== p.ubah[i]; });
  }
  if (beda) { bersihkanCache(); throw galat_('SERVER_BUSY', 'Google Sheets baru saja diubah. Data dimuat ulang, silakan simpan sekali lagi.'); }
}
function flush_() {
  var ubah = Object.keys(_PEND); if (!ubah.length) return;
  ubah.forEach(cocokkan_);
  ubah.forEach(function (t) {
    var p = _PEND[t], d = _DB[t], sh = sheet_(t);
    var baris = function (r) { return d.head.map(function (h) { return r[h] === undefined ? '' : r[h]; }); };
    var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }), i = 0;
    if (idx.length > 50) {                       // perubahan massal: 1 setValues untuk seluruh rentang
      sh.getRange(idx[0] + 2, 1, idx[idx.length - 1] - idx[0] + 1, d.head.length).setValues(d.rows.slice(idx[0], idx[idx.length - 1] + 1).map(baris));
    } else while (i < idx.length) {
      var a = idx[i], b = a;
      while (i + 1 < idx.length && idx[i + 1] - b === 1) b = idx[++i];
      sh.getRange(a + 2, 1, b - a + 1, d.head.length).setValues(d.rows.slice(a, b + 1).map(baris));
      i++;
    }
    var baru = d.rows.length - d.n0;
    if (baru > 0) {
      var akhir = d.rows.length + 1, maks = sh.getMaxRows();
      if (akhir > maks) sh.insertRowsAfter(maks, akhir - maks + 500);
      sh.getRange(d.n0 + 2, 1, baru, d.head.length).setNumberFormat('@').setValues(d.rows.slice(d.n0).map(baris));
      d.n0 = d.rows.length;
    }
  });
  SpreadsheetApp.flush();
  naikkanVersi_(ubah.concat(['data']));
  ubah.forEach(function (t) {                     // write-through: pembaca berikutnya tidak menyentuh Sheets
    var d = _DB[t];
    CacheX.put('t_' + t + '_' + versi_(t), { h: d.head, r: d.rows.map(function (r) { return d.head.map(function (h) { return r[h]; }); }) }, 3600);
  });
  _PEND = {};
}
var _UBAH = null;      // versi sebelum & sesudah tulis, dikirim ke klien
function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis.');
  try { _DB = {}; _VERS = {}; _PEND = {}; var a = semuaVersi_(), r = fn(); flush_(); _UBAH = { a: a, b: semuaVersi_() }; return r; }
  catch (e) { _PEND = {}; _DB = {}; throw e; }
  finally { l.releaseLock(); }
}

/* ---------- Bantuan umum ---------- */
function daftarTabel_(t) {
  var d = muat_(t), k = TABEL[t].kolom, pk = TABEL[t].pk;
  return { head: k, rows: d.rows.filter(function (r) { return r[pk]; }).map(function (r) { return k.map(function (h) { return r[h] || ''; }); }) };
}
function catatLog_(admin, tabel, id, daftar) {   // daftar: [[kolom, lama, baru], …]
  var w = sekarang_();
  var baris = daftar.map(function (x) { return { Waktu: w, Admin: admin, Tabel: tabel, ID_Data: id, Kolom_Diubah: x[0], Nilai_Lama: x[1], Nilai_Baru: x[2] }; });
  DB.insert('Log_Perubahan', baris);
  return baris;
}
function logArray_(baris) { return baris.map(function (r) { return TABEL.Log_Perubahan.kolom.map(function (k) { return r[k] || ''; }); }); }
function setelan_(k) { var r = DB.get('Pengaturan', k); return r ? r.Nilai : ''; }

/* Kelas.gs — reposisi siswa (pindah kelas, naik kelas massal), daftar kelas, dan riwayat. */
var ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];

/* "7A" → 7, "VIII-B" → 8, "XII IPA 1" → 12, selain itu 0 */
function tingkatDari_(nama) {
  var m = /^\s*(\d{1,2})/.exec(nama || ''); if (m) return +m[1];
  m = /^\s*([IVX]+)(?![A-Za-z])/.exec(nama || ''); return m ? Math.max(0, ROMAWI.indexOf(m[1])) : 0;
}
function tahunSah_(t) { var m = /^(\d{4})\/(\d{4})$/.exec(t || ''); return !!m && +m[2] === +m[1] + 1; }
function kelasSah_(nama, tahun) { return DB.all('Kelas').filter(function (k) { return k.Nama_Kelas === nama && k.Tahun_Ajaran === tahun && k.Status === 'Aktif'; })[0]; }

function aksiKelasList_() {
  var th = setelan_('TAHUN_AJARAN'), sudah = {};
  DB.all('Riwayat_Kelas').forEach(function (r) { if (r.Jenis === 'Naik Kelas' && r.Tahun_Ajaran >= th) (sudah[r.Tahun_Ajaran] = sudah[r.Tahun_Ajaran] || []).push(r.ID_Siswa); });
  return { tahun: th, tingkat_akhir: +setelan_('TINGKAT_AKHIR') || 9, kelas: DB.all('Kelas').map(function (k) { return { id: k.ID_Kelas, nama: k.Nama_Kelas, tingkat: +k.Tingkat, tahun: k.Tahun_Ajaran, status: k.Status }; }), sudah_naik: sudah };
}
function aksiRiwayatList_(p) {
  var k = TABEL.Riwayat_Kelas.kolom, r = DB.all('Riwayat_Kelas');
  if (p.id) r = r.filter(function (x) { return x.ID_Siswa === p.id; });
  return { head: k, total: r.length, rows: r.slice(-6000).reverse().map(function (x) { return k.map(function (h) { return x[h] || ''; }); }) };
}
/* Satu perpindahan: riwayat + log + kolom Kelas selalu ditulis bersama */
function pindahkan_(daftar, jenis, tahun, me, catatan) {
  var w = sekarang_(), riw = [], log = [];
  daftar.forEach(function (x) {
    riw.push({ ID_Riwayat: DB.idBaru('Riwayat_Kelas'), ID_Siswa: x.r.ID_Siswa, Jenis: jenis, Kelas_Asal: x.r.Kelas, Kelas_Tujuan: x.kelas, Tahun_Ajaran: tahun, Waktu: w, Admin: me.email, Catatan: catatan || '' });
    log.push({ Waktu: w, Admin: me.email, Tabel: 'Siswa', ID_Data: x.r.ID_Siswa, Kolom_Diubah: 'Kelas', Nilai_Lama: x.r.Kelas, Nilai_Baru: x.kelas });
    DB.update('Siswa', x.r.ID_Siswa, { Kelas: x.kelas, Updated_At: w });
  });
  if (riw.length) { DB.insert('Riwayat_Kelas', riw); DB.insert('Log_Perubahan', log); }
  var k = TABEL.Riwayat_Kelas.kolom;
  return { waktu: w, log: logArray_(log), riwayat: riw.map(function (x) { return k.map(function (h) { return x[h]; }); }) };
}
function aksiPindahKelas_(p, me) {
  return kunci_(function () {
    var r = DB.get('Siswa', p.id), th = setelan_('TAHUN_AJARAN');
    if (!r) throw galat_('NOT_FOUND', 'Siswa tidak ditemukan.');
    if (r.Status_Aktif !== 'Aktif') throw galat_('VALIDATION', 'Siswa nonaktif tidak dapat dipindahkan.');
    if (p.asal !== undefined && p.asal !== r.Kelas) throw galat_('CONFLICT', 'Kelas siswa ini baru saja berubah menjadi ' + r.Kelas + '. Periksa kembali.');
    if (p.kelas === r.Kelas) throw galat_('VALIDATION', 'Kelas tujuan sama dengan kelas asal.');
    if (!kelasSah_(p.kelas, th)) throw galat_('VALIDATION', 'Kelas ' + p.kelas + ' tidak ada atau nonaktif pada tahun ajaran ' + th + '.');
    var o = pindahkan_([{ r: r, kelas: p.kelas }], 'Pindah Kelas', th, me, String(p.catatan || '').slice(0, 200));
    o.rec = r; return o;
  });
}
/* Naik kelas massal. Klien mengirim maksimal 500 siswa per panggilan.
   Aman diulang: siswa yang sudah naik pada tahun ajaran tujuan selalu dilewati. */
function aksiNaikKelas_(p, me) {
  var daftar = p.daftar || [], tk = +p.tingkat;
  if (!daftar.length || daftar.length > 500) throw galat_('VALIDATION', 'Jumlah siswa per proses harus 1–500.');
  if (!tahunSah_(p.tahun)) throw galat_('VALIDATION', 'Tahun ajaran tujuan tidak valid.');
  return kunci_(function () {
    if (p.tahun < setelan_('TAHUN_AJARAN')) throw galat_('VALIDATION', 'Tahun ajaran tujuan sudah lewat.');
    if (tk >= (+setelan_('TINGKAT_AKHIR') || 9)) throw galat_('VALIDATION', 'Tingkat akhir tidak ikut naik kelas massal.');
    var sah = {}, sudah = {}, ok = [], lewati = [], gagal = [];
    DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === p.tahun && k.Status === 'Aktif' && +k.Tingkat === tk + 1) sah[k.Nama_Kelas] = 1; });
    DB.all('Riwayat_Kelas').forEach(function (r) { if (r.Jenis === 'Naik Kelas' && r.Tahun_Ajaran === p.tahun) sudah[r.ID_Siswa] = 1; });
    daftar.forEach(function (x) {
      var id = x[0], kelas = x[1], r = DB.get('Siswa', id);
      if (!r) gagal.push([id, 'Siswa tidak ditemukan']);
      else if (sudah[id] || r.Kelas === kelas) lewati.push([id, 'Sudah berada di kelas tujuan']);
      else if (r.Status_Aktif !== 'Aktif') gagal.push([id, 'Siswa nonaktif']);
      else if (tingkatDari_(r.Kelas) !== tk) gagal.push([id, 'Kelas asal sudah berubah menjadi ' + r.Kelas]);
      else if (!sah[kelas]) gagal.push([id, 'Kelas ' + kelas + ' tidak tersedia']);
      else { sudah[id] = 1; ok.push({ r: r, kelas: kelas }); }
    });
    var o = pindahkan_(ok, 'Naik Kelas', p.tahun, me);
    o.berhasil = ok.map(function (x) { return [x.r.ID_Siswa, x.kelas]; }); o.lewati = lewati; o.gagal = gagal;
    return o;
  });
}
/* ---------- Daftar kelas ---------- */
function aksiKelasTambah_(p) {
  var nama = sel_(p.nama).trim().replace(/\s+/g, ' ').slice(0, 30), tk = parseInt(p.tingkat, 10) || tingkatDari_(nama);
  if (!nama) throw galat_('VALIDATION', 'Nama kelas wajib diisi.');
  if (!(tk >= 1 && tk <= 13)) throw galat_('VALIDATION', 'Tingkat harus angka 1–13.');
  if (!tahunSah_(p.tahun)) throw galat_('VALIDATION', 'Tahun ajaran harus berbentuk 2026/2027.');
  if (tingkatDari_(nama) !== tk) throw galat_('VALIDATION', 'Awali nama kelas dengan tingkatnya, contoh ' + tk + 'A atau ' + ROMAWI[tk] + ' A.');
  return kunci_(function () {
    if (DB.all('Kelas').some(function (k) { return k.Nama_Kelas.toLowerCase() === nama.toLowerCase() && k.Tahun_Ajaran === p.tahun; })) throw galat_('VALIDATION', 'Kelas ' + nama + ' sudah ada di ' + p.tahun + '.');
    DB.insert('Kelas', [{ ID_Kelas: DB.idBaru('Kelas'), Nama_Kelas: nama, Tingkat: tk, Tahun_Ajaran: p.tahun, Status: 'Aktif' }]);
    return aksiKelasList_();
  });
}
function aksiKelasStatus_(p) {
  return kunci_(function () {
    var k = DB.get('Kelas', p.id); if (!k) throw galat_('NOT_FOUND', 'Kelas tidak ditemukan.');
    if (!p.aktif && k.Tahun_Ajaran === setelan_('TAHUN_AJARAN')) {
      var n = DB.all('Siswa').filter(function (s) { return s.Kelas === k.Nama_Kelas && s.Status_Aktif === 'Aktif'; }).length;
      if (n) throw galat_('VALIDATION', 'Masih ada ' + n + ' siswa aktif di kelas ' + k.Nama_Kelas + '. Pindahkan dulu.');
    }
    DB.update('Kelas', p.id, { Status: p.aktif ? 'Aktif' : 'Nonaktif' });
    return aksiKelasList_();
  });
}
function aksiKelasSalin_(p) {
  if (!tahunSah_(p.dari) || !tahunSah_(p.ke) || p.dari === p.ke) throw galat_('VALIDATION', 'Tahun ajaran tidak valid.');
  return kunci_(function () {
    var ada = {}, baru = [];
    DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === p.ke) ada[k.Nama_Kelas] = 1; });
    DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === p.dari && k.Status === 'Aktif' && !ada[k.Nama_Kelas]) baru.push(k); });
    if (baru.length) DB.insert('Kelas', baru.map(function (k) { return { ID_Kelas: DB.idBaru('Kelas'), Nama_Kelas: k.Nama_Kelas, Tingkat: k.Tingkat, Tahun_Ajaran: p.ke, Status: 'Aktif' }; }));
    return aksiKelasList_();
  });
}
/* Kelas yang dipakai siswa tetapi belum terdaftar dibuat otomatis pada tahun berjalan */
function lengkapiKelas_() {
  var th = setelan_('TAHUN_AJARAN'), ada = {}, baru = [];
  DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === th) ada[k.Nama_Kelas] = 1; });
  DB.all('Siswa').forEach(function (s) { var t = tingkatDari_(s.Kelas); if (s.Kelas && t && !ada[s.Kelas]) { ada[s.Kelas] = 1; baru.push({ n: s.Kelas, t: t }); } });
  baru.sort(function (a, b) { return a.t - b.t || (a.n < b.n ? -1 : 1); });
  if (baru.length) DB.insert('Kelas', baru.map(function (x) { return { ID_Kelas: DB.idBaru('Kelas'), Nama_Kelas: x.n, Tingkat: x.t, Tahun_Ajaran: th, Status: 'Aktif' }; }));
  return baru.length;
}

/* Konfigurasi.gs — struktur tabel, kolom yang boleh diubah, dan daftar aksi API.
   Tidak ada rahasia di berkas ini. Semua rahasia ada di Script Properties. */
var APP_VERSION = '1.2.0';
var APP_NAMA = 'Master Data Sekolah';

var TABEL = {
  Siswa: {
    pk: 'ID_Siswa', awalan: 'S-', kunciAlami: 'NISN', status: 'Status_Aktif',
    kolom: ['ID_Siswa', 'NISN', 'Nama_Lengkap', 'Jenis_Kelamin', 'Tempat_Lahir', 'Tanggal_Lahir', 'Kelas', 'Alamat', 'No_HP_Wali', 'Email', 'Status_Aktif', 'Foto_URL', 'Updated_At'],
    edit: ['Nama_Lengkap', 'Jenis_Kelamin', 'Tempat_Lahir', 'Tanggal_Lahir', 'Alamat', 'No_HP_Wali', 'Email']
  },
  Pegawai: {
    pk: 'ID_Pegawai', awalan: 'P-', kunciAlami: 'NIP', status: 'Status_Kerja',
    kolom: ['ID_Pegawai', 'NIP', 'Nama_Lengkap', 'Jabatan', 'Unit_Kerja', 'Status_Kerja', 'No_HP', 'Email', 'Foto_URL', 'Updated_At'],
    edit: ['Nama_Lengkap', 'No_HP', 'Email']
  },
  Kelas: { pk: 'ID_Kelas', awalan: 'K-', kolom: ['ID_Kelas', 'Nama_Kelas', 'Tingkat', 'Tahun_Ajaran', 'Status'] },
  Riwayat_Kelas: { pk: 'ID_Riwayat', awalan: 'R-', kolom: ['ID_Riwayat', 'ID_Siswa', 'Jenis', 'Kelas_Asal', 'Kelas_Tujuan', 'Tahun_Ajaran', 'Waktu', 'Admin', 'Catatan'] },
  Log_Perubahan: { pk: '', kolom: ['Waktu', 'Admin', 'Tabel', 'ID_Data', 'Kolom_Diubah', 'Nilai_Lama', 'Nilai_Baru'] },
  Aplikasi_Konsumen: { pk: 'ID_Aplikasi', awalan: 'APP-', kolom: ['ID_Aplikasi', 'Nama_Aplikasi', 'Kolom_Diizinkan', 'Status', 'Dibuat_Pada'] },
  Admin: { pk: 'Email', kolom: ['Email', 'Nama', 'Status', 'Ditambahkan_Pada'] },
  Pengaturan: { pk: 'Kunci', kolom: ['Kunci', 'Nilai', 'Keterangan'] }
};

/* Pengaturan biasa (bukan rahasia) yang boleh diubah dari dashboard */
var PENGATURAN_AWAL = [
  ['NAMA_SEKOLAH', 'Sekolah Saya', 'Nama sekolah yang tampil di aplikasi dan laporan'],
  ['TAHUN_AJARAN', '', 'Tahun ajaran berjalan, contoh 2026/2027'],
  ['TINGKAT_AKHIR', '9', 'Tingkat terakhir. Tingkat ini tidak ikut naik kelas massal']
];

/* Registry aksi. tulis: butuh lock & tidak boleh di-batch. publik: tanpa login. */
function daftarAksi_() {
  return {
    'auth.config':    { publik: true, fn: aksiAuthConfig_ },
    'auth.google':    { publik: true, tulis: true, fn: aksiAuthGoogle_ },
    'auth.darurat':   { publik: true, tulis: true, fn: aksiAuthDarurat_ },
    'auth.boot':      { fn: aksiBoot_ },
    'data.versi':     { fn: semuaVersi_ },
    'dash.data':      { ver: 'dash', fn: aksiDash_ },
    'siswa.list':     { ver: 'siswa', fn: function () { return daftarTabel_('Siswa'); } },
    'pegawai.list':   { ver: 'pegawai', fn: function () { return daftarTabel_('Pegawai'); } },
    'kelas.list':     { ver: 'kelas', fn: aksiKelasList_ },
    'riwayat.list':   { ver: 'riwayat', fn: aksiRiwayatList_ },
    'log.list':       { ver: 'log', fn: aksiLogList_ },
    'app.list':       { ver: 'app', fn: aksiAppList_ },
    'admin.list':     { ver: 'admin', fn: aksiAdminList_ },
    'foto.ambil':     { fn: aksiFotoAmbil_ },
    'data.simpan':    { tulis: true, fn: aksiDataSimpan_ },
    'foto.simpan':    { tulis: true, fn: aksiFotoSimpan_ },
    'kelas.pindah':   { tulis: true, fn: aksiPindahKelas_ },
    'kelas.naik':     { tulis: true, fn: aksiNaikKelas_ },
    'kelas.tambah':   { tulis: true, fn: aksiKelasTambah_ },
    'kelas.status':   { tulis: true, fn: aksiKelasStatus_ },
    'kelas.salin':    { tulis: true, fn: aksiKelasSalin_ },
    'app.tambah':     { tulis: true, fn: aksiAppTambah_ },
    'app.kolom':      { tulis: true, fn: aksiAppKolom_ },
    'app.status':     { tulis: true, fn: aksiAppStatus_ },
    'app.rotasi':     { tulis: true, fn: aksiAppRotasi_ },
    'admin.tambah':   { tulis: true, fn: aksiAdminTambah_ },
    'admin.hapus':    { tulis: true, fn: aksiAdminHapus_ },
    'setelan.simpan': { tulis: true, fn: aksiSetelanSimpan_ },
    'clientid.simpan':{ tulis: true, fn: aksiClientIdSimpan_ },
    'impor.jalankan': { tulis: true, fn: aksiImpor_ },
    'siswa.impor':    { tulis: true, fn: aksiImporBerkas_ },
    'sistem.sinkron': { tulis: true, fn: aksiSinkron_ }
  };
}

/* Nama data di klien → tab yang memengaruhinya. Klien membandingkan versi ini, lalu hanya mengunduh yang berubah. */
var VERSI_KLIEN = { dash: ['data'], siswa: ['Siswa'], pegawai: ['Pegawai'], kelas: ['Kelas', 'Riwayat_Kelas', 'Pengaturan'], riwayat: ['Riwayat_Kelas'], log: ['Log_Perubahan'], app: ['Aplikasi_Konsumen'], admin: ['Admin'] };

/* Konsumen.gs — aplikasi konsumen: kunci API (hanya hash yang disimpan) dan endpoint sinkronisasi GET.
   Berkas ini tidak memiliki satu pun jalur tulis ke data siswa atau pegawai. */
var TABEL_SINKRON = { siswa: 'Siswa', pegawai: 'Pegawai', riwayat_kelas: 'Riwayat_Kelas' };

function konsumen_(p) {
  try {
    var mulai = Date.now(), t = TABEL_SINKRON.hasOwnProperty(p.aksi) ? TABEL_SINKRON[p.aksi] : null, m = /^mds_(APP-\d+)_\w+$/.exec(p.kunci || '');
    var app = m && samaAman_(sha_(p.kunci), prop_('KUNCI_' + m[1])) ? DB.get('Aplikasi_Konsumen', m[1]) : null;
    if (!app) return tolak_(401, 'Kunci API tidak valid.');
    if (app.Status !== 'Aktif') return tolak_(403, 'Aplikasi ini sedang dinonaktifkan.');
    if (!t) return tolak_(400, 'Parameter aksi harus siswa, pegawai, atau riwayat_kelas.');
    var kolom = kolomIzin_(app)[t] || [];
    if (!kolom.length) return tolak_(403, 'Aplikasi ini tidak diizinkan membaca tabel ' + t + '.');
    var sejak = p.updated_since ? waktuMasuk_(p.updated_since) : '';
    if (p.updated_since && !sejak) return tolak_(400, 'updated_since tidak valid. Contoh: 2026-12-26T08:00:00');
    var hal = Math.max(1, parseInt(p.halaman, 10) || 1), per = Math.min(500, Math.max(1, parseInt(p.per_halaman, 10) || 500));
    var kw = t === 'Riwayat_Kelas' ? 'Waktu' : 'Updated_At', pk = TABEL[t].pk;
    var r = DB.all(t).filter(function (x) { return !sejak || (x[kw] || '') >= sejak; });
    r.sort(function (a, b) { return a[pk] < b[pk] ? -1 : a[pk] > b[pk] ? 1 : 0; });   // urut ID: halaman stabil, tidak ada baris terlewat
    var n = Math.max(1, Math.ceil(r.length / per));
    if (hal >= n) catatSinkron_(app.ID_Aplikasi, r.length);
    return {
      status: 'ok',
      server_time: sekarang_(mulai - 120000).replace(' ', 'T'),    // mundur 2 menit agar perubahan yang sedang ditulis tidak terlewat
      jumlah: r.length, halaman: hal, total_halaman: n,
      data: r.slice((hal - 1) * per, hal * per).map(function (x) { var o = {}; kolom.forEach(function (k) { o[k] = x[k] || ''; }); return o; })
    };
  } catch (e) { console.error('konsumen: ' + (e.stack || e.message)); return tolak_(500, 'Server sedang bermasalah. Coba lagi nanti.'); }
}
function tolak_(kode, pesan) { return { status: 'error', kode: kode, pesan: pesan }; }
function waktuMasuk_(s) {
  s = String(s).replace(/ (\d\d:?\d\d)$/, '+$1');                    // tanda + di URL terbaca sebagai spasi
  if (/(Z|[+-]\d\d:?\d\d)$/.test(s) && s.length > 16) { var d = new Date(s); return isNaN(d) ? '' : sekarang_(d.getTime()); }
  var m = /^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d)(:\d\d)?(?:\.\d+)?)?$/.exec(s);
  return m ? m[1] + ' ' + (m[2] || '00:00') + (m[3] || ':00') : '';
}
/* Catatan sinkronisasi ditulis paling sering 1x per 5 menit per aplikasi */
function catatSinkron_(id, n) {
  var c = CacheService.getScriptCache(); if (c.get('sk_' + id)) return;
  c.put('sk_' + id, '1', 300); setProp_('SINKRON_' + id, JSON.stringify({ w: sekarang_(), n: n }));
}
function sinkronTerakhir_() {
  var b = null;
  DB.all('Aplikasi_Konsumen').forEach(function (a) { var s = prop_('SINKRON_' + a.ID_Aplikasi); if (!s) return; s = JSON.parse(s); if (!b || s.w > b.waktu) b = { waktu: s.w, app: a.Nama_Aplikasi }; });
  return b;
}
/* Kolom_Diizinkan disimpan sebagai "Siswa.ID_Siswa, Siswa.Kelas, Pegawai.NIP" */
function kolomIzin_(app) {
  var o = {};
  String(app.Kolom_Diizinkan).split(/\s*,\s*/).forEach(function (x) { var a = x.split('.'); if (TABEL[a[0]] && TABEL[a[0]].kolom.indexOf(a[1]) >= 0) (o[a[0]] = o[a[0]] || []).push(a[1]); });
  return o;
}
function periksaKolom_(daftar) {
  var tabel = Object.keys(TABEL_SINKRON).map(function (k) { return TABEL_SINKRON[k]; }), pilih = {};
  (daftar || []).forEach(function (x) { var a = String(x).split('.'); if (tabel.indexOf(a[0]) >= 0 && TABEL[a[0]].kolom.indexOf(a[1]) >= 0) { pilih[x] = 1; pilih[a[0] + '.' + TABEL[a[0]].pk] = 1; } });
  var hasil = [];
  tabel.forEach(function (t) { TABEL[t].kolom.forEach(function (k) { if (pilih[t + '.' + k]) hasil.push(t + '.' + k); }); });
  if (!hasil.length) throw galat_('VALIDATION', 'Pilih minimal satu kolom.');
  return hasil.join(', ');
}
function aksiAppList_() {
  return DB.all('Aplikasi_Konsumen').map(function (a) {
    var s = prop_('SINKRON_' + a.ID_Aplikasi);
    return { id: a.ID_Aplikasi, nama: a.Nama_Aplikasi, kolom: a.Kolom_Diizinkan.split(/\s*,\s*/), status: a.Status, dibuat: a.Dibuat_Pada, sinkron: s ? JSON.parse(s).w : '' };
  });
}
function kunciBaru_(id) { var k = 'mds_' + id + '_' + acak_(40); setProp_('KUNCI_' + id, sha_(k)); return k; }
function aksiAppTambah_(p) {
  var nama = sel_(p.nama).trim().slice(0, 80), kolom = periksaKolom_(p.kolom);
  if (nama.length < 3) throw galat_('VALIDATION', 'Nama aplikasi minimal 3 karakter.');
  return kunci_(function () {
    if (DB.all('Aplikasi_Konsumen').some(function (a) { return a.Nama_Aplikasi.toLowerCase() === nama.toLowerCase(); })) throw galat_('VALIDATION', 'Nama aplikasi sudah dipakai.');
    var id = DB.idBaru('Aplikasi_Konsumen');
    DB.insert('Aplikasi_Konsumen', [{ ID_Aplikasi: id, Nama_Aplikasi: nama, Kolom_Diizinkan: kolom, Status: 'Aktif', Dibuat_Pada: sekarang_() }]);
    var k = kunciBaru_(id);
    return { kunci: k, daftar: aksiAppList_() };
  });
}
function wajibApp_(id) { var a = DB.get('Aplikasi_Konsumen', id); if (!a) throw galat_('NOT_FOUND', 'Aplikasi tidak ditemukan.'); return a; }
function aksiAppKolom_(p) { var k = periksaKolom_(p.kolom); return kunci_(function () { wajibApp_(p.id); DB.update('Aplikasi_Konsumen', p.id, { Kolom_Diizinkan: k }); return { daftar: aksiAppList_() }; }); }
function aksiAppStatus_(p) { return kunci_(function () { wajibApp_(p.id); DB.update('Aplikasi_Konsumen', p.id, { Status: p.aktif ? 'Aktif' : 'Nonaktif' }); return { daftar: aksiAppList_() }; }); }
function aksiAppRotasi_(p) { return kunci_(function () { wajibApp_(p.id); return { kunci: kunciBaru_(p.id), daftar: aksiAppList_() }; }); }

/* Migrasi.gs — impor data dari spreadsheet lama atau dari template Excel yang diunggah. Sumber HANYA dibaca.
   Pindai dulu (dry-run), lalu terapkan. Aman diulang: pencocokan memakai NISN / NIP. */
var ALIAS = {
  ID_Siswa: ['idsiswa'], ID_Pegawai: ['idpegawai'],
  NISN: ['nisn', 'nomorinduksiswanasional'], NIP: ['nip', 'niy', 'nuptk', 'nippegawai', 'nomorindukpegawai'],
  Nama_Lengkap: ['namalengkap', 'nama', 'namasiswa', 'namapegawai', 'namaguru'],
  Jenis_Kelamin: ['jeniskelamin', 'jk', 'lp', 'gender'], Tempat_Lahir: ['tempatlahir', 'tmplahir'],
  Tanggal_Lahir: ['tanggallahir', 'tgllahir', 'lahir'], Kelas: ['kelas', 'rombel', 'rombelsaatini', 'namakelas'],
  Alamat: ['alamat', 'alamatlengkap', 'alamatrumah'], No_HP_Wali: ['nohpwali', 'hpwali', 'nohporangtua', 'nohportu', 'nowawali', 'nohp', 'hp', 'nowa', 'telepon'],
  No_HP: ['nohp', 'hp', 'nowa', 'telepon', 'nomorhp', 'nowhatsapp'], Email: ['email', 'surel', 'alamatemail'],
  Status_Aktif: ['statusaktif', 'status', 'statussiswa'], Status_Kerja: ['statuskerja', 'status', 'statusaktif'],
  Jabatan: ['jabatan', 'posisi', 'tugas'], Unit_Kerja: ['unitkerja', 'unit', 'bagian', 'bidang'], Foto_URL: ['fotourl', 'foto', 'linkfoto']
};
/* Kolom milik sistem lain: selalu mengikuti sumber. Kolom identitas: hanya mengisi yang masih kosong. Kelas: hanya saat data baru. */
var IKUT_SUMBER = { Siswa: ['Status_Aktif'], Pegawai: ['Jabatan', 'Unit_Kerja', 'Status_Kerja'] };

function rapikan_(k, v) {
  if (typeof v === 'number' && v > 9007199254740991) return '';      // NIP 18 digit yang tersimpan sebagai angka sudah kehilangan digit di sumbernya
  v = sel_(keTeks_(v)).trim().replace(/\s+/g, ' ');
  if (!v) return '';
  if (k === 'NISN') { v = v.replace(/\D/g, ''); while (v.length >= 8 && v.length < 10) v = '0' + v; }      // Excel membuang 0 di depan; lebih pendek dari 8 digit berarti salah ketik
  if (k === 'NIP') v = v.replace(/\D/g, '');
  if (k === 'No_HP' || k === 'No_HP_Wali') { v = v.split(/[\/,;]/)[0].replace(/\D/g, ''); if (/^8/.test(v)) v = '0' + v; }
  if (k === 'Email') v = v.toLowerCase();
  if (k === 'Jenis_Kelamin') v = /^(l|pria)/i.test(v) ? 'L' : /^(p|wanita)/i.test(v) ? 'P' : '';
  if (k === 'Status_Aktif' || k === 'Status_Kerja') v = /^(non|tidak|keluar|lulus|pindah|mutasi|resign|pensiun|0|false)/i.test(v) ? 'Nonaktif' : 'Aktif';
  if (k === 'Tanggal_Lahir') { var m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(v); if (m) v = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); v = v.slice(0, 10); }
  return v;
}
function aksiImpor_(p, me) {
  var c = tabelOrang_(p.tabel), m = /\/d\/([\w-]{20,})/.exec(p.sumber || ''), id = m ? m[1] : String(p.sumber || '').trim();
  if (!/^[\w-]{20,}$/.test(id)) throw galat_('VALIDATION', 'Tempel tautan Google Sheets yang lengkap.');
  if (id === prop_('SPREADSHEET_ID')) throw galat_('VALIDATION', 'Itu spreadsheet aplikasi ini sendiri. Masukkan spreadsheet sumber.');
  var ss; try { ss = SpreadsheetApp.openById(id); } catch (e) { throw galat_('VALIDATION', 'Spreadsheet tidak dapat dibuka. Pastikan akun Google pemilik backend punya akses ke spreadsheet itu.'); }
  var daftar = ss.getSheets().map(function (s) { return s.getName(); });
  var sh = p.sheet ? ss.getSheetByName(p.sheet) : ss.getSheetByName(p.tabel) || ss.getSheets()[0];
  if (!sh) throw galat_('VALIDATION', 'Tab "' + p.sheet + '" tidak ada di spreadsheet itu.');
  return prosesImpor_(sh.getDataRange().getValues(), sh.getName(), p, me, 'Tab yang tersedia: ' + daftar.join(', '));
}
/* Impor siswa dari template: browser membaca berkasnya, server memeriksa dan menulis */
var IMPOR_MAKS = 3000;
function aksiImporBerkas_(p, me) {
  var v = p.nilai;
  if (!Array.isArray(v) || v.length < 2) throw galat_('VALIDATION', 'Berkas belum berisi data siswa.');
  if (v.length > IMPOR_MAKS + 10) throw galat_('VALIDATION', 'Maksimal ' + IMPOR_MAKS + ' siswa per berkas. Bagi menjadi beberapa berkas.');
  v = v.map(function (r) { r = Array.isArray(r) ? r.slice(0, 40) : []; while (r.length < 40) r.push(''); return r.map(function (x) { return x === null || typeof x === 'object' ? '' : String(x).slice(0, 500); }); });
  return prosesImpor_(v, 'Siswa', { tabel: 'Siswa', pindai: !!p.pindai, timpa: !!p.timpa, ketat: true }, me, 'Gunakan template yang disediakan.');
}
function prosesImpor_(v, tab, p, me, saran) {
  var c = TABEL[p.tabel];
  // baris judul dicari pada 10 baris pertama lewat kolom kunci
  var norm = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ''); }, b = -1, peta = {};
  for (var i = 0; i < Math.min(10, v.length) && b < 0; i++) if (v[i].some(function (x) { return ALIAS[c.kunciAlami].indexOf(norm(x)) >= 0; })) b = i;
  if (b < 0) throw galat_('VALIDATION', 'Kolom ' + c.kunciAlami + ' tidak ditemukan di tab "' + tab + '". ' + saran);
  var h = v[b].map(norm);
  c.kolom.forEach(function (k) { if (k === c.pk || k === 'Updated_At') return; (ALIAS[k] || []).some(function (a) { var x = h.indexOf(a); if (x >= 0) { peta[k] = x; return true; } }); });
  if (peta.Nama_Lengkap === undefined) throw galat_('VALIDATION', 'Kolom nama tidak ditemukan di tab "' + tab + '".');
  var sumber = v.slice(b + 1).map(function (r, i) { var o = { __b: b + 2 + i }; Object.keys(peta).forEach(function (k) { o[k] = rapikan_(k, r[peta[k]]); }); return o; });

  var kerja = function () {
    var res = { baru: 0, ubah: 0, sama: 0, tolak: [], catat: [], peringatan: 0, beda_kelas: 0, daftar_kelas_baru: [], tab: tab, kolom: Object.keys(peta), tanpa: c.kolom.filter(function (k) { return k !== c.pk && k !== 'Updated_At' && peta[k] === undefined; }) };
    var ada = {}, lihat = {}, masuk = [], log = [], w = sekarang_();
    var kls = {}, klsBaru = {}, rapat = function (s) { return String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }, th = setelan_('TAHUN_AJARAN');
    if (p.tabel === 'Siswa') DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === th) kls[rapat(k.Nama_Kelas)] = k; });
    DB.all(p.tabel).forEach(function (r) { if (r[c.kunciAlami]) ada[r[c.kunciAlami]] = r; });
    sumber.forEach(function (s) {
      var k = s[c.kunciAlami], nomor = s.__b; delete s.__b;
      if (!k && !s.Nama_Lengkap) return;
      if (!k || (p.tabel === 'Siswa' && k.length !== 10)) { res.tolak.push([nomor, s.Nama_Lengkap, c.kunciAlami + ' kosong atau tidak valid']); return; }
      if (lihat[k]) { res.tolak.push([nomor, s.Nama_Lengkap, c.kunciAlami + ' ganda: ' + k]); return; }
      lihat[k] = 1;
      var g = validasi_(s);
      if (g.Nama_Lengkap) { res.tolak.push([nomor, s.Nama_Lengkap, g.Nama_Lengkap]); return; }
      var r = ada[k];
      if (s.Kelas) {                                   // "7a" atau "7 A" disamakan dengan kelas "7A" yang sudah terdaftar
        var kk = kls[rapat(s.Kelas)]; if (kk) s.Kelas = kk.Nama_Kelas; else s.Kelas = s.Kelas.slice(0, 30);
        if (p.ketat && !r && !tingkatDari_(s.Kelas)) { res.tolak.push([nomor, s.Nama_Lengkap, 'Kelas "' + s.Kelas + '" harus diawali tingkat, contoh 7A']); return; }
        if (p.ketat && !r && kk && kk.Status !== 'Aktif') { res.tolak.push([nomor, s.Nama_Lengkap, 'Kelas ' + s.Kelas + ' sedang nonaktif']); return; }
        if (!r && !kk && tingkatDari_(s.Kelas)) { var kb = rapat(s.Kelas); if (klsBaru[kb]) s.Kelas = klsBaru[kb]; else { klsBaru[kb] = s.Kelas; res.daftar_kelas_baru.push(s.Kelas); } }
        if (r && r.Kelas && r.Kelas !== s.Kelas) { res.beda_kelas++; res.catat.push([nomor, s.Nama_Lengkap, 'Kelas tetap ' + r.Kelas + ' (di berkas ' + s.Kelas + ')']); }
      }
      Object.keys(g).forEach(function (x) { res.catat.push([nomor, s.Nama_Lengkap, x.replace(/_/g, ' ') + ' "' + s[x].slice(0, 40) + '" dikosongkan. ' + g[x]]); s[x] = ''; res.peringatan++; });   // isian tak valid dikosongkan, orangnya tetap masuk
      if (!r) {
        res.baru++;
        if (!p.pindai) { s[c.pk] = DB.idBaru(p.tabel); s[c.status] = s[c.status] || 'Aktif'; s.Updated_At = w; masuk.push(s); log.push({ Waktu: w, Admin: me.email, Tabel: p.tabel, ID_Data: s[c.pk], Kolom_Diubah: '(Data baru)', Nilai_Lama: '', Nilai_Baru: s.Nama_Lengkap }); }
        return;
      }
      var beda = Object.keys(s).filter(function (x) { return s[x] && s[x] !== r[x] && x !== 'Kelas' && (p.timpa || IKUT_SUMBER[p.tabel].indexOf(x) >= 0 || !r[x]); });
      if (!beda.length) { res.sama++; return; }
      res.ubah++;
      if (p.pindai) return;
      var patch = { Updated_At: w };
      beda.forEach(function (x) { patch[x] = s[x]; log.push({ Waktu: w, Admin: me.email, Tabel: p.tabel, ID_Data: r[c.pk], Kolom_Diubah: x, Nilai_Lama: r[x] || '', Nilai_Baru: s[x] }); });
      DB.update(p.tabel, r[c.pk], patch);
    });
    res.jumlah_tolak = res.tolak.length; res.tolak = res.tolak.slice(0, 200); res.jumlah_catat = res.catat.length; res.catat = res.catat.slice(0, 200);
    if (!p.pindai) { if (masuk.length) DB.insert(p.tabel, masuk); if (log.length) DB.insert('Log_Perubahan', log); if (p.tabel === 'Siswa') res.kelas_baru = lengkapiKelas_(); }
    return res;
  };
  return p.pindai ? kerja() : kunci_(kerja);
}

/* Sistem.gs — setup sekali jalan, pemicu otomatis, dan sinkronisasi dengan perubahan langsung di Sheets. */

/* JALANKAN SEKALI dari editor. Aman diulang: data dan rahasia yang sudah ada tidak ditimpa. */
function setupAppEnvironment() {
  var id = prop_('DRIVE_ROOT_FOLDER_ID'), root = id ? DriveApp.getFolderById(id) : DriveApp.createFolder(APP_NAMA);
  if (!id) setProp_('DRIVE_ROOT_FOLDER_ID', root.getId());
  if (!prop_('FOLDER_FOTO_SISWA')) {
    var foto = root.createFolder('Foto');
    setProps_({ FOLDER_FOTO_SISWA: foto.createFolder('Siswa').getId(), FOLDER_FOTO_PEGAWAI: foto.createFolder('Pegawai').getId() });
  }
  if (!prop_('SPREADSHEET_ID')) {
    var baru = SpreadsheetApp.create('Database ' + APP_NAMA);
    DriveApp.getFileById(baru.getId()).moveTo(root);
    setProp_('SPREADSHEET_ID', baru.getId());
  }
  var ss = ss_(), kosong = ss.getSheets().length === 1 && !ss.getSheetByName('Siswa') ? ss.getSheets()[0] : null;
  Object.keys(TABEL).forEach(function (t) {
    var k = TABEL[t].kolom, sh = ss.getSheetByName(t);
    if (!sh) {
      sh = ss.insertSheet(t);
      sh.getRange(1, 1, sh.getMaxRows(), k.length).setNumberFormat('@');           // teks: angka 0 di depan NISN/HP tidak hilang
      sh.getRange(1, 1, 1, k.length).setValues([k]).setFontWeight('bold').setBackground('#1E3A8A').setFontColor('#FFFFFF');
      sh.setFrozenRows(1);
    } else {
      var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String), kurang = k.filter(function (x) { return head.indexOf(x) < 0; });
      if (kurang.length) sh.getRange(1, head.length + 1, 1, kurang.length).setValues([kurang]);
    }
  });
  if (kosong) ss.deleteSheet(kosong);
  bersihkanCache();
  kunci_(function () {
    PENGATURAN_AWAL.forEach(function (x) {
      if (DB.get('Pengaturan', x[0])) return;
      var n = sekarang_(), y = +n.slice(0, 4) - (+n.slice(5, 7) < 7 ? 1 : 0);
      DB.insert('Pengaturan', [{ Kunci: x[0], Nilai: x[0] === 'TAHUN_AJARAN' ? y + '/' + (y + 1) : x[1], Keterangan: x[2] }]);
    });
    var email = (Session.getEffectiveUser().getEmail() || '').toLowerCase();
    if (email && !DB.all('Admin').length) DB.insert('Admin', [{ Email: email, Nama: '', Status: 'Aktif', Ditambahkan_Pada: sekarang_() }]);
  });
  if (!prop_('SESSION_SECRET')) setProp_('SESSION_SECRET', acak_(64));
  pasangPemicu_();
  if (!prop_('EMERGENCY_PASS_HASH')) resetAksesDarurat();
  console.log('📄 Spreadsheet: ' + ss.getUrl());
  console.log('✅ Setup selesai');
}
function pasangPemicu_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (['pemicuBerkala', 'saatSheetDiedit', 'saatStrukturBerubah'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('pemicuBerkala').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('saatSheetDiedit').forSpreadsheet(prop_('SPREADSHEET_ID')).onEdit().create();
  ScriptApp.newTrigger('saatStrukturBerubah').forSpreadsheet(prop_('SPREADSHEET_ID')).onChange().create();
}
/* Menjaga cache tetap terisi supaya permintaan pertama tidak menunggu Sheets */
function hangatkan_() {
  var c = CacheService.getScriptCache(); if (c.get('hangat') || !prop_('SPREADSHEET_ID')) return 'lewati';
  c.put('hangat', '1', 60);
  ['Siswa', 'Pegawai', 'Kelas', 'Log_Perubahan', 'Riwayat_Kelas', 'Pengaturan', 'Admin', 'Aplikasi_Konsumen'].forEach(muat_);
  aksiDash_();
  return 'ok';
}
function pemicuBerkala() { hangatkan_(); }

/* Admin mengedit langsung di Google Sheets → cap waktu & log ikut diperbarui agar sinkronisasi delta tetap benar */
function saatSheetDiedit(e) {
  var sh = e.range.getSheet(), t = sh.getName(); if (!TABEL[t]) return;
  var awal = e.range.getRow(), akhir = e.range.getLastRow(), kol = e.range.getColumn(), satu = awal === akhir && kol === e.range.getLastColumn();
  if (akhir < 2) return;
  naikkanVersi_([t, 'data']);
  if (t !== 'Siswa' && t !== 'Pegawai') return;
  kunci_(function () {
    var d = muat_(t), w = sekarang_(), pk = TABEL[t].pk, oleh = (e.user && e.user.getEmail && e.user.getEmail()) || 'Edit di Sheets', log = [];
    lengkapiBaris_(t);
    for (var i = Math.max(awal, 2) - 2; i <= akhir - 2 && i < d.rows.length; i++) {
      var r = d.rows[i]; if (!r[pk]) continue;
      DB.updateBaris(t, i, { Updated_At: w });
      log.push({ Waktu: w, Admin: oleh, Tabel: t, ID_Data: r[pk], Kolom_Diubah: satu ? d.head[kol - 1] : '(beberapa kolom di Sheets)', Nilai_Lama: satu ? e.oldValue || '' : '', Nilai_Baru: satu ? r[d.head[kol - 1]] || '' : '' });
    }
    if (log.length) DB.insert('Log_Perubahan', log);
  });
}
/* Baris dihapus, disisipkan, atau diurutkan → buang cache */
function saatStrukturBerubah(e) { if (e.changeType !== 'EDIT' && e.changeType !== 'FORMAT') bersihkanCache(); }
/* Baris yang ditempel manual tanpa ID / Updated_At / status dilengkapi */
function lengkapiBaris_(t) {
  var c = TABEL[t], d = muat_(t), n = 0, w = sekarang_();
  d.rows.forEach(function (r, i) {
    if (!r.Nama_Lengkap || (r[c.pk] && r.Updated_At && r[c.status])) return;
    var p = { Updated_At: w }; if (!r[c.pk]) p[c.pk] = DB.idBaru(t); if (!r[c.status]) p[c.status] = 'Aktif';
    if (t === 'Siswa' && r.NISN) p.NISN = rapikan_('NISN', r.NISN);
    DB.updateBaris(t, i, p); d.idx = null; n++;
  });
  return n;
}
/* Tombol "Sinkronisasi Sekarang": baca ulang Sheets, lengkapi baris baru, daftarkan kelas baru */
function aksiSinkron_() {
  bersihkanCache();
  return kunci_(function () { return { dilengkapi: lengkapiBaris_('Siswa') + lengkapiBaris_('Pegawai'), kelas: lengkapiKelas_(), waktu: sekarang_() }; });
}

function reset() { _PROP = null; _VERS = {}; _SS = null; _DB = {}; _PEND = {}; _UBAH = null; }
var simpan = null; S.simpan = function () { clearTimeout(simpan); simpan = setTimeout(function () { try { sessionStorage.setItem('mdsdemo', JSON.stringify([S.props, S.buku, window.AkunDemo])); } catch (e) { } }, 300); };
var lama = null; try { lama = JSON.parse(sessionStorage.getItem('mdsdemo')); } catch (e) { }
if (lama) { S.props = lama[0]; S.buku = lama[1]; window.AkunDemo = lama[2]; }
else { reset(); setupAppEnvironment(); reset(); isiDataContoh(); window.AkunDemo = { nama: 'darurat', sandi: /Kata sandi    : (\w+)/.exec(catatan)[1] }; }
window.ServerDemo = function (isi) { reset(); return doPost({ parameter: {}, postData: { contents: isi } }).getContent(); };
})();
