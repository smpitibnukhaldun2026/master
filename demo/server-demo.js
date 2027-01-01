/* server-demo.js — DIBUAT OTOMATIS oleh uji/rakit-demo.js. Jangan diedit. Hanya untuk mode demo. */
(function () {
var catatan = '', S = window.__tiruan, console = { log: function (s) { catatan += s + '\n'; }, warn: function () { }, error: function (s) { window.console.error(s); } };
/* Api.gs — pintu masuk. doPost untuk dashboard admin, doGet untuk aplikasi konsumen (baca saja). */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.w) return json_({ ok: true, data: hangatkan_() });
  if (p.aksi || p.kunci) { try { pastikanSkema_(); } catch (x) { return json_(tolak_(503, 'Server sedang sibuk. Coba lagi.')); } return json_(konsumen_(p)); }
  return json_({ ok: true, data: { aplikasi: APP_NAMA, versi: APP_VERSION, siap: !!prop_('SPREADSHEET_ID') } });
}

function doPost(e) {
  var t0 = Date.now(), req, res;
  if (e && e.parameter && (e.parameter.aksi || e.parameter.kunci)) return json_({ status: 'error', kode: 405, pesan: 'Endpoint sinkronisasi hanya menerima metode GET.' });
  try { req = JSON.parse(e.postData.contents) || {}; }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  if (req.aksi || req.kunci) return json_({ status: 'error', kode: 405, pesan: 'Endpoint sinkronisasi hanya menerima metode GET.' });
  try { pastikanSkema_(); } catch (x) { return json_({ ok: false, error: { code: x.code || 'SERVER', message: x.code ? x.message : 'Database belum dapat disiapkan. Coba lagi.' } }); }
  if (req.action === 'batch') {
    var calls = (req.payload && req.payload.calls) || [];
    res = { ok: true, data: calls.slice(0, 15).map(function (c) { return baca_(c.action, c.payload, req.token); }) };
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
    if (!a.publik) { me = periksaToken_(token); if (!me) throw galat_('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk kembali.'); if (!(me.peran === 'admin' || me.peran === 'guru' && a.guru || me.peran === 'yayasan' && a.yys)) throw galat_('FORBIDDEN', 'Anda tidak memiliki akses ke bagian ini.'); }
    var ver = a.ver && versiKlien_(a.ver);                  // diambil sebelum membaca, supaya tidak pernah mengaku lebih baru dari isinya
    _UBAH = null;
    var res = { ok: true, data: a.fn(payload || {}, me) };
    if (ver) res.ver = ver;
    if (_UBAH) res.versi = _UBAH;
    if (me && me.segarkan) res.tokenBaru = buatSesi_(me.email, me.nama, me.darurat, me.id, me.peran);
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
/* idPegawai diisi hanya untuk guru/pegawai. peran 'yayasan' = hanya melihat. Tanpa keduanya token adalah token admin */
function buatSesi_(email, nama, darurat, idPegawai, peran) {
  var now = Date.now();
  var b = Utilities.base64EncodeWebSafe(JSON.stringify({ e: email, n: nama || '', i: now, x: now + SESI_MS, d: darurat ? 1 : 0, r: idPegawai ? 'guru' : peran === 'yayasan' ? 'yayasan' : 'admin', p: idPegawai || '' }), Utilities.Charset.UTF_8).replace(/=+$/, '');
  return b + '.' + hmac_(b);
}
function periksaToken_(t) {
  var a = String(t || '').split('.');
  if (a.length !== 2 || !samaAman_(hmac_(a[0]), a[1])) return null;
  try {
    var b = a[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (p.x < Date.now() || p.i <= +prop_('REV_' + p.e, 0)) return null;     // kedaluwarsa atau dicabut
    var y = null;
    if (p.r === 'yayasan') { y = DB.get('Akun_Yayasan', p.e); if (!y || y.Status !== 'Aktif') return null; }      // aksesnya dicabut = langsung keluar
    else if (p.r === 'guru') {                          // hak guru diperiksa ulang tiap permintaan: nonaktif atau email diganti = keluar
      var g = DB.get('Pegawai', p.p);
      if (!g || g.Status_Kerja !== 'Aktif' || g.Email.toLowerCase() !== p.e) return null;
    } else if (p.r !== 'admin') return null;
    else if (!p.d) { var a1 = DB.get('Admin', p.e); if (!a1 || a1.Status !== 'Aktif') return null; }      // admin yang dihapus, juga lewat Google Sheets, langsung keluar
    return { email: p.e, nama: p.n, darurat: !!p.d, peran: p.r || 'admin', pribadi: !y || y.Data_Pribadi === 'Ya', id: p.p || '', segarkan: Date.now() - p.i > SESI_MS / 2 };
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
  if (!adm || adm.Status !== 'Aktif') {
    var yys = DB.get('Akun_Yayasan', email);
    if (yys && yys.Status === 'Aktif') { var ny = i.name || yys.Nama || email; return { token: buatSesi_(email, ny, false, '', 'yayasan'), me: { email: email, nama: ny } }; }
    var peg = DB.all('Pegawai').filter(function (r) { return r.Email.toLowerCase() === email && r.Status_Kerja === 'Aktif'; });
    if (!peg.length) throw galat_('LOGIN', 'Akun ' + email + ' belum terdaftar. Minta admin mengisi email Anda di data pegawai.');
    if (peg.length > 1) throw galat_('LOGIN', 'Email ' + email + ' dipakai lebih dari satu pegawai. Minta admin memperbaikinya.');
    return { token: buatSesi_(email, peg[0].Nama_Lengkap, false, peg[0].ID_Pegawai), me: { email: email, nama: peg[0].Nama_Lengkap } };
  }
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
  var i = { sekolah: setelan_('NAMA_SEKOLAH'), npsn: setelan_('NPSN'), alamat: setelan_('ALAMAT_SEKOLAH'), logo: prop_('LOGO_ID'), logo_yayasan: prop_('LOGO_YAYASAN_ID') };
  if (me.peran === 'guru') return { me: { email: me.email, nama: me.nama, peran: 'guru', id: me.id }, sekolah: i.sekolah, npsn: i.npsn, alamat: i.alamat, logo: i.logo, logo_yayasan: i.logo_yayasan };
  if (me.peran === 'yayasan') return { me: { email: me.email, nama: me.nama, peran: 'yayasan', pribadi: me.pribadi }, sekolah: i.sekolah, npsn: i.npsn, alamat: i.alamat, logo: i.logo, logo_yayasan: i.logo_yayasan, tahun: setelan_('TAHUN_AJARAN'), tingkat_akhir: akhirSemua_().join(', ') };
  return {
    me: { email: me.email, nama: me.nama, darurat: me.darurat, peran: 'admin' },
    sekolah: i.sekolah, npsn: i.npsn, alamat: i.alamat, logo: i.logo, logo_yayasan: i.logo_yayasan, tahun: setelan_('TAHUN_AJARAN'), tingkat_akhir: akhirSemua_().join(', '),
    client_id: prop_('GOOGLE_CLIENT_ID'), sheet_url: 'https://docs.google.com/spreadsheets/d/' + prop_('SPREADSHEET_ID')
  };
}

/* ---------- Daftar admin ---------- */
function aksiAdminList_() { return DB.all('Admin').map(function (r) { return { email: r.Email, nama: r.Nama, status: r.Status }; }); }
function catatAkses_(me, id, apa, lama, baru) { catatLog_(me.email, 'Akses', id, [[apa, lama || '', baru || '']]); }      // perubahan hak akses selalu berjejak
function aksiAdminTambah_(p, me) {
  var email = String(p.email || '').trim().toLowerCase();
  if (!POLA_EMAIL.test(email)) throw galat_('VALIDATION', 'Format email tidak valid.');
  return kunci_(function () {
    if (DB.get('Admin', email)) throw galat_('VALIDATION', 'Email itu sudah terdaftar.');
    DB.insert('Admin', [{ Email: email, Nama: String(p.nama || ''), Status: 'Aktif', Ditambahkan_Pada: sekarang_() }]); catatAkses_(me, email, 'Admin', '', 'Ditambahkan');
    if (DB.get('Akun_Yayasan', email)) { DB.hapusIsi('Akun_Yayasan', email); catatAkses_(me, email, 'Akses yayasan', 'Hanya melihat', 'Menjadi admin'); }
    return aksiAdminList_();
  });
}
function aksiAdminHapus_(p, me) {
  var email = String(p.email || '').toLowerCase();
  if (email === me.email) throw galat_('VALIDATION', 'Anda tidak dapat menghapus akun yang sedang dipakai.');
  return kunci_(function () {
    if (!DB.get('Admin', email)) throw galat_('NOT_FOUND', 'Admin tidak ditemukan.');
    if (DB.all('Admin').length < 2) throw galat_('VALIDATION', 'Harus ada minimal satu admin.');
    DB.hapusIsi('Admin', email); catatAkses_(me, email, 'Admin', 'Aktif', 'Dihapus');
    setProp_('REV_' + email, Date.now());          // sesi yang masih aktif langsung dicabut
    return aksiAdminList_();
  });
}
/* ---------- Akun yayasan: hanya melihat ----------
   Data_Pribadi 'Ya' = juga boleh melihat NIK, No. KK, isian tambahan, dan mengunduh berkas pegawai */
function aksiYayasanList_() { return DB.all('Akun_Yayasan').map(function (r) { return { email: r.Email, nama: r.Nama, status: r.Status, pribadi: r.Data_Pribadi === 'Ya' }; }); }
function aksiYayasanSimpan_(p, me) {
  var email = String(p.email || '').trim().toLowerCase(), boleh = p.pribadi ? 'Ya' : '';
  if (!POLA_EMAIL.test(email)) throw galat_('VALIDATION', 'Format email tidak valid.');
  return kunci_(function () {
    var r = DB.get('Akun_Yayasan', email), teks = function (v) { return v === 'Ya' ? 'Hanya melihat, termasuk data pribadi' : 'Hanya melihat'; };
    if (p.baru && r) throw galat_('VALIDATION', 'Email itu sudah terdaftar.'); if (!p.baru && !r) throw galat_('NOT_FOUND', 'Akun yayasan tidak ditemukan.');
    if (DB.get('Admin', email)) throw galat_('VALIDATION', 'Email itu sudah menjadi admin. Hapus dulu dari daftar admin bila hanya boleh melihat.');
    if (r) DB.update('Akun_Yayasan', email, { Data_Pribadi: boleh }); else DB.insert('Akun_Yayasan', [{ Email: email, Nama: '', Data_Pribadi: boleh, Status: 'Aktif', Ditambahkan_Pada: sekarang_() }]);
    catatAkses_(me, email, 'Akses yayasan', p.baru ? '' : teks(boleh ? '' : 'Ya'), teks(boleh));
    return aksiYayasanList_();
  });
}
function aksiYayasanHapus_(p, me) {
  var email = String(p.email || '').toLowerCase();
  return kunci_(function () {
    if (!DB.get('Akun_Yayasan', email)) throw galat_('NOT_FOUND', 'Akun yayasan tidak ditemukan.');
    DB.hapusIsi('Akun_Yayasan', email); catatAkses_(me, email, 'Akses yayasan', 'Hanya melihat', 'Dihapus'); setProp_('REV_' + email, Date.now());
    return aksiYayasanList_();
  });
}
/* ---------- Pengaturan ---------- */
function aksiSetelanSimpan_(p, me) {
  var o = {};
  if (p.sekolah !== undefined) { o.NAMA_SEKOLAH = String(p.sekolah).trim().slice(0, 100); if (!o.NAMA_SEKOLAH) throw galat_('VALIDATION', 'Nama sekolah wajib diisi.'); }
  if (p.npsn !== undefined) { o.NPSN = String(p.npsn).trim(); if (!/^[\dA-Za-z ,\/-]{0,40}$/.test(o.NPSN)) throw galat_('VALIDATION', 'NPSN hanya boleh angka dan huruf, maksimal 40 karakter.'); }
  if (p.alamat !== undefined) o.ALAMAT_SEKOLAH = String(p.alamat).trim().replace(/\s+/g, ' ').slice(0, 200);
  if (p.tahun !== undefined) { if (!tahunSah_(p.tahun)) throw galat_('VALIDATION', 'Tahun ajaran harus berbentuk 2026/2027.'); o.TAHUN_AJARAN = p.tahun; }
  if (p.tingkat_akhir !== undefined) { var n = uraiAkhir_(p.tingkat_akhir); if (!/^[\d\s,;]+$/.test(p.tingkat_akhir) || !n.length || n.some(function (x) { return !(x >= 1 && x <= 13); })) throw galat_('VALIDATION', 'Tingkat akhir harus angka 1–13. Bila lebih dari satu, pisahkan dengan koma, contoh 6, 9.'); o.TINGKAT_AKHIR = n.join(', '); }
  return kunci_(function () { Object.keys(o).forEach(function (k) { if (DB.get('Pengaturan', k)) DB.update('Pengaturan', k, { Nilai: o[k] }); else DB.insert('Pengaturan', [{ Kunci: k, Nilai: o[k], Keterangan: PENGATURAN_AWAL.filter(function (x) { return x[0] === k; })[0][2] }]); }); return aksiBoot_({}, me); });
}
/* Logo sekolah dan logo yayasan: PNG kecil dari browser, berkasnya privat di Drive. data kosong = hapus logo */
function kunciLogo_(p) { return p.jenis === 'yayasan' ? 'LOGO_YAYASAN_ID' : 'LOGO_ID'; }
function aksiLogoSimpan_(p) {
  var kunci = kunciLogo_(p), lama = prop_(kunci), baru = '';
  if (p.data) {
    var m = /^data:image\/png;base64,([A-Za-z0-9+\/=]+)$/.exec(p.data), byte = m ? Utilities.base64Decode(m[1]) : [];
    if ((byte[0] & 255) !== 137 || byte[1] !== 80) throw galat_('VALIDATION', 'Logo harus berupa gambar.');
    if (byte.length > 500 * 1024) throw galat_('VALIDATION', 'Ukuran logo terlalu besar.');
    baru = DriveApp.getFolderById(prop_('DRIVE_ROOT_FOLDER_ID')).createFile(Utilities.newBlob(byte, 'image/png', p.jenis === 'yayasan' ? 'Logo Yayasan.png' : 'Logo Sekolah.png')).getId();
  }
  setProp_(kunci, baru);
  if (lama) try { DriveApp.getFileById(lama).setTrashed(true); } catch (e) { }
  return { logo: baru };
}
function aksiLogoAmbil_(p) {
  var id = prop_(kunciLogo_(p)); if (!id) return { logo: '', data: '' };
  var hit = CacheX.get('logo_' + id); if (hit) return hit;
  try { var o = { logo: id, data: 'data:image/png;base64,' + Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()) }; CacheX.put('logo_' + id, o, 21600); return o; } catch (e) { return { logo: id, data: '' }; }
}
function aksiClientIdSimpan_(p, me) {
  var v = String(p.client_id || '').trim();
  if (v && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) throw galat_('VALIDATION', 'Client ID harus berakhiran .apps.googleusercontent.com');
  kunci_(function () { catatAkses_(me, '-', 'Client ID Google', prop_('GOOGLE_CLIENT_ID'), v); }); setProp_('GOOGLE_CLIENT_ID', v);
  return { client_id: v };
}

/* Biodata.gs — biodata guru/pegawai dan berkas KK, KTP, ijazah.
   Guru hanya bisa membuka dan mengubah miliknya sendiri. Berkas tetap privat di Drive dan tidak pernah disimpan di cache. */
var DOKUMEN = { KK: 'File_KK', KTP: 'File_KTP', Ijazah: 'File_Ijazah' };
var PILIHAN_BIO = {
  Jenis_Kelamin: ['L', 'P'],
  Agama: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Kepercayaan'],
  Status_Perkawinan: ['Belum kawin', 'Kawin', 'Cerai hidup', 'Cerai mati'],
  Pendidikan_Terakhir: ['SMA/SMK', 'D1', 'D2', 'D3', 'D4/S1', 'S2', 'S3']
};
var BIO_WAJIB = ['NIK', 'No_KK', 'Jenis_Kelamin', 'Tempat_Lahir', 'Tanggal_Lahir', 'Agama', 'Status_Perkawinan', 'Alamat', 'Pendidikan_Terakhir', 'No_HP', 'File_KK', 'File_KTP', 'File_Ijazah'];     // bawaan bila admin belum mengubahnya
/* Isian bawaan yang bisa dijadikan wajib atau tidak oleh admin */
var BIO_BAWAAN = ['NIK', 'No_KK', 'Jenis_Kelamin', 'Tempat_Lahir', 'Tanggal_Lahir', 'Agama', 'Status_Perkawinan', 'No_HP', 'Alamat', 'Pendidikan_Terakhir', 'Jurusan', 'Perguruan_Tinggi', 'Tahun_Lulus', 'NUPTK', 'TMT_Tugas', 'File_KK', 'File_KTP', 'File_Ijazah'];
var JENIS_ISIAN = ['Teks', 'Angka', 'Tanggal', 'Pilihan', 'Berkas'], ISIAN_MAKS = 40;
var DOK_MAKS = 5 * 1024 * 1024;

function idPegawai_(p, me) { return me.peran === 'admin' || me.peran === 'yayasan' ? String(p.id || '') : me.id; }      // id kiriman guru diabaikan

/* Aturan isian yang berlaku sekarang: bawaan yang wajib + isian buatan admin yang aktif */
function aturanBio_() {
  var atur = {}, isian = [], wajib;
  DB.all('Isian_Biodata').forEach(function (r) {
    if (r.ID_Isian.indexOf('B-') !== 0) { atur[r.ID_Isian] = r.Wajib === 'Ya'; return; }
    if (r.Status === 'Aktif') isian.push({ id: r.ID_Isian, nama: r.Nama, jenis: r.Jenis, pilihan: r.Pilihan ? r.Pilihan.split(/\s*;\s*/) : [], wajib: r.Wajib === 'Ya' });
  });
  wajib = BIO_BAWAAN.filter(function (k) { return atur[k] === undefined ? BIO_WAJIB.indexOf(k) >= 0 : atur[k]; });
  return { wajib: wajib, isian: isian, total: wajib.length + isian.filter(function (x) { return x.wajib; }).length };
}
function nilaiTambahan_(id, isian) { var r = DB.get('Biodata_Tambahan', id + '|' + isian); return r ? r.Nilai : ''; }
function terisi_(at, r, b) {
  return at.wajib.filter(function (k) { return (k === 'No_HP' ? r : b)[k]; }).length + at.isian.filter(function (x) { return x.wajib && nilaiTambahan_(r.ID_Pegawai, x.id); }).length;
}

function biodata_(id) {
  var r = DB.get('Pegawai', id); if (!r) throw galat_('NOT_FOUND', 'Data pegawai tidak ditemukan.');
  var b = DB.get('Biodata_Pegawai', id) || {}, at = aturanBio_(), o = {}, rec = {}, tambahan = {};
  TABEL.Biodata_Pegawai.kolom.forEach(function (k) { if (k.indexOf('File_') !== 0) o[k] = b[k] || ''; });
  TABEL.Pegawai.kolom.forEach(function (k) { rec[k] = r[k] || ''; });
  o.dok = {}; Object.keys(DOKUMEN).forEach(function (j) { o.dok[j] = !!b[DOKUMEN[j]]; });
  at.isian.forEach(function (x) { var v = nilaiTambahan_(id, x.id); if (x.jenis === 'Berkas') o.dok[x.id] = !!v; else tambahan[x.id] = v; });
  return { rec: rec, bio: o, tambahan: tambahan, isian: at.isian, wajib: at.wajib, terisi: terisi_(at, r, b), total: at.total, jabatan: pilihanJabatan_(id) };
}
/* Akun yayasan tanpa izin data pribadi: NIK, No. KK, isian tambahan, dan berkas tidak pernah dikirim ke browsernya */
function aksiBiodataData_(p, me) {
  var d = biodata_(p.id); if (me.pribadi) return d;
  d.bio.NIK = d.bio.No_KK = ''; d.bio.dok = {}; d.isian = []; d.tambahan = {}; d.terbatas = true; return d;
}
function aksiSayaData_(p, me) { if (!me.id) throw galat_('FORBIDDEN', 'Halaman ini untuk guru dan pegawai.'); return biodata_(me.id); }
/* Untuk daftar pegawai: hanya tingkat kelengkapan, tanpa data pribadi */
function aksiBiodataList_() {
  var o = {}, at = aturanBio_(); DB.all('Pegawai').forEach(function (r) { o[r.ID_Pegawai] = terisi_(at, r, DB.get('Biodata_Pegawai', r.ID_Pegawai) || {}); });
  return { isi: o, total: at.total };
}
function validasiBio_(o) {
  var g = validasi_(o), thn = +sekarang_().slice(0, 4);
  Object.keys(o).forEach(function (k) {
    var v = o[k]; if (!v) return;
    if ((k === 'NIK' || k === 'No_KK' || k === 'NUPTK') && !/^\d{16}$/.test(v)) g[k] = 'Harus 16 digit angka.';
    if (PILIHAN_BIO[k] && PILIHAN_BIO[k].indexOf(v) < 0) g[k] = 'Pilih dari daftar.';
    if (k === 'TMT_Tugas' && !tanggalSah_(v)) g[k] = 'Tanggal tidak valid atau melebihi hari ini.';
    if (k === 'Tahun_Lulus' && !(/^\d{4}$/.test(v) && +v >= 1950 && +v <= thn)) g[k] = 'Isi tahun 1950–' + thn + '.';
    if ((k === 'Jurusan' || k === 'Perguruan_Tinggi') && v.length > 120) g[k] = 'Maksimal 120 karakter.';
  });
  return g;
}
function periksaTambahan_(x, v) {
  if (!v) return '';
  if (x.jenis === 'Teks' && v.length > 300) return 'Maksimal 300 karakter.';
  if (x.jenis === 'Angka' && !/^\d{1,30}$/.test(v)) return 'Hanya angka, maksimal 30 digit.';
  if (x.jenis === 'Tanggal' && !/^(19|20|21)\d\d-\d\d-\d\d$/.test(v)) return 'Tanggal tidak valid.';
  if (x.jenis === 'Pilihan' && x.pilihan.indexOf(v) < 0) return 'Pilih dari daftar.';
  return '';
}
function simpanTambahan_(id, isian, v) {
  var k = id + '|' + isian, w = sekarang_();
  if (DB.get('Biodata_Tambahan', k)) DB.update('Biodata_Tambahan', k, { Nilai: v, Updated_At: w }); else DB.insert('Biodata_Tambahan', [{ ID_Nilai: k, ID_Pegawai: id, ID_Isian: isian, Nilai: v, Updated_At: w }]);
}
function samar_(k, v) { return v && (k === 'NIK' || k === 'No_KK') ? '************' + v.slice(-4) : v; }     // log tidak menyimpan nomor lengkap
function ubahBio_(id, patch) {
  patch.Updated_At = sekarang_();
  if (DB.get('Biodata_Pegawai', id)) DB.update('Biodata_Pegawai', id, patch);
  else { patch.ID_Pegawai = id; DB.insert('Biodata_Pegawai', [patch]); }
}
function aksiBiodataSimpan_(p, me) {
  var id = idPegawai_(p, me), boleh = TABEL.Biodata_Pegawai.kolom.filter(function (k) { return k !== 'ID_Pegawai' && k !== 'Updated_At' && k.indexOf('File_') !== 0; }).concat('No_HP'), ubah = {}, extra = {}, def = {};
  aturanBio_().isian.forEach(function (x) { if (x.jenis !== 'Berkas') def[x.id] = x; });
  Object.keys(p.ubah || {}).forEach(function (k) { if (def.hasOwnProperty(k)) { extra[k] = sel_(p.ubah[k]).trim(); return; } if (boleh.indexOf(k) < 0) throw galat_('FORBIDDEN', 'Kolom ' + k + ' tidak dapat diubah dari sini.'); ubah[k] = sel_(p.ubah[k]).trim(); });
  var g = validasiBio_(ubah); Object.keys(extra).forEach(function (k) { var x = periksaTambahan_(def[k], extra[k]); if (x) g[k] = x; });
  if (Object.keys(g).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', g);
  return kunci_(function () {
    var r = DB.get('Pegawai', id); if (!r) throw galat_('NOT_FOUND', 'Data pegawai tidak ditemukan.');
    var b = DB.get('Biodata_Pegawai', id) || {}, patch = {}, log = [];
    if (p.dasar !== undefined && p.dasar !== (b.Updated_At || '')) throw galat_('CONFLICT', 'Biodata ini baru saja diubah di tempat lain. Muat ulang halaman, lalu ulangi.');
    Object.keys(ubah).forEach(function (k) {
      var lama = (k === 'No_HP' ? r : b)[k] || ''; if (lama === ubah[k]) return;
      log.push([k, samar_(k, lama), samar_(k, ubah[k])]);
      if (k === 'No_HP') DB.update('Pegawai', id, { No_HP: ubah[k], Updated_At: sekarang_() }); else patch[k] = ubah[k];
    });
    Object.keys(extra).forEach(function (k) {
      var lama = nilaiTambahan_(id, k); if (lama === extra[k]) return;
      simpanTambahan_(id, k, extra[k]); patch.Updated_At = '';
      log.push(['Isian: ' + def[k].nama, lama ? 'Ada' : '', extra[k] ? (lama ? 'Diubah' : 'Diisi') : 'Dikosongkan']);      // isinya tidak dicatat, bisa bersifat pribadi
    });
    if (Object.keys(patch).length) ubahBio_(id, patch);
    return hasilBio_(id, log.length ? catatLog_(me.email, 'Pegawai', id, log) : []);
  });
}
function hasilBio_(id, log) { var o = biodata_(id); o.log = logArray_(log); return o; }

/* ---------- Berkas ---------- */
/* Berkas bawaan ada di Biodata_Pegawai, berkas buatan admin di Biodata_Tambahan */
function jenisDok_(j) {
  if (DOKUMEN.hasOwnProperty(j)) return { nama: j, baca: function (id) { return (DB.get('Biodata_Pegawai', id) || {})[DOKUMEN[j]] || ''; }, tulis: function (id, v) { var o = {}; o[DOKUMEN[j]] = v; ubahBio_(id, o); } };
  var x = aturanBio_().isian.filter(function (d) { return d.id === j && d.jenis === 'Berkas'; })[0];
  if (!x) throw galat_('VALIDATION', 'Jenis berkas tidak dikenal.');
  return { nama: x.nama, baca: function (id) { return nilaiTambahan_(id, j); }, tulis: function (id, v) { simpanTambahan_(id, j, v); ubahBio_(id, {}); } };
}
function folderDokumen_() {
  var id = prop_('FOLDER_DOKUMEN'); if (id) return DriveApp.getFolderById(id);
  var f = DriveApp.getFolderById(prop_('DRIVE_ROOT_FOLDER_ID')).createFolder('Dokumen Pegawai'); setProp_('FOLDER_DOKUMEN', f.getId()); return f;
}
function aksiDokumenSimpan_(p, me) {
  var id = idPegawai_(p, me), k = jenisDok_(p.jenis), m = /^data:[\w\/.+-]*;base64,([A-Za-z0-9+\/=]+)$/.exec(p.data || '');
  if (!m) throw galat_('VALIDATION', 'Berkas harus PDF, JPG, atau PNG.');
  if (!DB.get('Pegawai', id)) throw galat_('NOT_FOUND', 'Data pegawai tidak ditemukan.');
  if (m[1].length > DOK_MAKS * 4 / 3 + 4) throw galat_('VALIDATION', 'Ukuran berkas maksimal 5 MB.');
  var b = Utilities.base64Decode(m[1]), h = b.slice(0, 4).map(function (x) { return x & 255; }).join(',');
  var t = h.indexOf('37,80,68,70') === 0 ? ['application/pdf', '.pdf'] : h.indexOf('255,216,255') === 0 ? ['image/jpeg', '.jpg'] : h === '137,80,78,71' ? ['image/png', '.png'] : null;    // jenis dilihat dari isi, bukan nama
  if (!t) throw galat_('VALIDATION', 'Berkas harus PDF, JPG, atau PNG yang sah.');
  var f = folderDokumen_().createFile(Utilities.newBlob(b, t[0], id + '_' + k.nama.replace(/[^\w-]+/g, '_') + t[1])), lama = '', hasil;
  try {
    hasil = kunci_(function () {
      lama = k.baca(id); k.tulis(id, 'https://drive.google.com/file/d/' + f.getId() + '/view');
      return hasilBio_(id, catatLog_(me.email, 'Pegawai', id, [['Berkas ' + k.nama, lama ? 'Ada' : '', lama ? 'Diganti' : 'Diunggah']]));
    });
  } catch (e) { f.setTrashed(true); throw e; }
  buangBerkas_(lama); return hasil;
}
function buangBerkas_(url) { var x = idBerkas_(url); if (x) try { DriveApp.getFileById(x).setTrashed(true); } catch (e) { } }
function aksiDokumenAmbil_(p, me) {
  if (!me.pribadi) throw galat_('FORBIDDEN', 'Akun Anda tidak diizinkan membuka berkas pegawai.');
  var id = idPegawai_(p, me), k = jenisDok_(p.jenis), r = DB.get('Pegawai', id), x = idBerkas_(k.baca(id));
  if (!r || !x) throw galat_('NOT_FOUND', 'Berkas ' + k.nama + ' belum diunggah.');
  var b; try { b = DriveApp.getFileById(x).getBlob(); } catch (e) { throw galat_('NOT_FOUND', 'Berkas ' + k.nama + ' tidak ditemukan di Drive. Unggah ulang.'); }
  return { tipe: b.getContentType(), nama: k.nama + ' - ' + r.Nama_Lengkap, data: Utilities.base64Encode(b.getBytes()) };
}
function aksiDokumenHapus_(p, me) {
  var id = idPegawai_(p, me), k = jenisDok_(p.jenis), lama = '';
  var hasil = kunci_(function () {
    lama = k.baca(id); if (!lama) throw galat_('NOT_FOUND', 'Berkas belum diunggah.');
    k.tulis(id, '');
    return hasilBio_(id, catatLog_(me.email, 'Pegawai', id, [['Berkas ' + k.nama, 'Ada', 'Dihapus']]));
  });
  buangBerkas_(lama); return hasil;
}

/* ---------- Pengaturan isian biodata (admin) ---------- */
function aksiIsianList_() {
  return { wajib: aturanBio_().wajib, isian: DB.all('Isian_Biodata').filter(function (r) { return r.ID_Isian.indexOf('B-') === 0; }).map(function (r) { return { id: r.ID_Isian, nama: r.Nama, jenis: r.Jenis, pilihan: r.Pilihan, wajib: r.Wajib === 'Ya', aktif: r.Status === 'Aktif' }; }) };
}
function isianSah_(id) { var r = String(id).indexOf('B-') === 0 && DB.get('Isian_Biodata', id); if (!r) throw galat_('NOT_FOUND', 'Isian tidak ditemukan.'); return r; }
function aksiIsianSimpan_(p) {
  var nama = sel_(p.nama).trim().replace(/\s+/g, ' '), pil = String(p.pilihan || '').split(/[;\n]/).map(function (x) { return sel_(x).trim(); }).filter(Boolean);
  if (nama.length < 2 || nama.length > 60) throw galat_('VALIDATION', 'Nama isian harus 2–60 karakter.', { nama: 'Harus 2–60 karakter.' });
  return kunci_(function () {
    var lama = p.id ? isianSah_(p.id) : null, jenis = lama ? lama.Jenis : p.jenis, semua = DB.all('Isian_Biodata');      // jenis tidak bisa diganti agar isian yang sudah masuk tetap terbaca
    if (JENIS_ISIAN.indexOf(jenis) < 0) throw galat_('VALIDATION', 'Pilih jenis isian.');
    if (jenis === 'Pilihan' && (pil.length < 2 || pil.join('; ').length > 1000)) throw galat_('VALIDATION', 'Isi minimal dua pilihan, pisahkan dengan titik koma.');
    if (semua.some(function (r) { return r !== lama && r.ID_Isian.indexOf('B-') === 0 && r.Nama.toLowerCase() === nama.toLowerCase(); })) throw galat_('VALIDATION', 'Isian dengan nama itu sudah ada.');
    if (!lama && semua.length >= ISIAN_MAKS) throw galat_('VALIDATION', 'Maksimal ' + ISIAN_MAKS + ' isian.');
    var o = { Nama: nama, Pilihan: jenis === 'Pilihan' ? pil.join('; ') : '', Wajib: p.wajib ? 'Ya' : 'Tidak' };
    if (lama) DB.update('Isian_Biodata', p.id, o); else { o.ID_Isian = DB.idBaru('Isian_Biodata'); o.Jenis = jenis; o.Status = 'Aktif'; DB.insert('Isian_Biodata', [o]); }
    return aksiIsianList_();
  });
}
/* Dinonaktifkan = tidak tampil; isian dan berkas yang sudah masuk tidak dihapus */
function aksiIsianStatus_(p) { return kunci_(function () { isianSah_(p.id); DB.update('Isian_Biodata', p.id, { Status: p.aktif ? 'Aktif' : 'Nonaktif' }); return aksiIsianList_(); }); }
function aksiIsianWajib_(p) {
  if (BIO_BAWAAN.indexOf(p.kolom) < 0) throw galat_('VALIDATION', 'Isian tidak dikenal.');
  return kunci_(function () {
    var v = { Wajib: p.wajib ? 'Ya' : 'Tidak' };
    if (DB.get('Isian_Biodata', p.kolom)) DB.update('Isian_Biodata', p.kolom, v); else { v.ID_Isian = p.kolom; v.Nama = '(bawaan)'; v.Status = 'Aktif'; DB.insert('Isian_Biodata', [v]); }
    return aksiIsianList_();
  });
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
          siswa.push({ ID_Siswa: DB.idBaru('Siswa'), NIS: String(y - tk + 7).slice(2) + ('000' + n).slice(-4), NISN: '00' + (91000000 + n * 137), Nama_Lengkap: nm, Jenis_Kelamin: pr ? 'P' : 'L', Tempat_Lahir: T[acak(6)], Tanggal_Lahir: (y - tk - 6) + '-' + dua(1 + acak(12)) + '-' + dua(1 + acak(28)), Kelas: tk + h, Alamat: J[acak(5)] + ' No. ' + (1 + acak(90)) + ', ' + T[acak(6)], No_HP_Wali: '0812' + (10000000 + n * 31337), Email: nm.toLowerCase().replace(/ /g, '.') + n + '@contoh.sch.id', Status_Aktif: acak(18) ? 'Aktif' : 'Nonaktif', Foto_URL: '', Updated_At: w });
        }
      });
    });
    [['Kepala Sekolah', 'SMPIT Kampus 1'], ['Wakil Kepala Sekolah', 'SMPIT Kampus 2'], ['Guru Matematika', 'SMPIT Kampus 1'], ['Guru Bahasa Indonesia', 'SMPIT Kampus 2'], ['Guru IPA', 'SMPIT Kampus 1'], ['Guru IPS', 'SMPIT Kampus 2'], ['Guru Bahasa Inggris', 'SMPIT Kampus 1'], ['Pembina OSIS', 'SMPIT Kampus 2'], ['Guru PJOK', 'SMPIT Kampus 1'], ['Kepala Tata Usaha', 'SMPIT Kampus 2'], ['Staf Administrasi', 'SMPIT Kampus 1'], ['Bendahara', 'Yayasan'], ['Koordinator Sarpras', 'Yayasan'], ['Pustakawan', 'SMPIT Kampus 2'], ['Guru BK', 'SMPIT Kampus 1'], ['Guru Tahfiz', 'SMPIT Kampus 2'], ['Guru Informatika', 'SMPIT Kampus 1'], ['Petugas Keamanan', 'Yayasan']].forEach(function (j, i) {
      var nm = (i % 2 ? W : L)[acak(12)] + ' ' + B[acak(15)] + (i < 9 ? ', S.Pd.' : '');
      peg.push({ ID_Pegawai: DB.idBaru('Pegawai'), NIP: String(19800101 + i * 10203) + '2010' + (100000 + i * 777), Nama_Lengkap: nm, Jabatan: j[0], Unit_Kerja: j[1], Status_Kerja: i === 11 ? 'Nonaktif' : 'Aktif', No_HP: '0857' + (10000000 + i * 424243), Email: nm.split(',')[0].toLowerCase().replace(/ /g, '.') + '@contoh.sch.id', Foto_URL: '', Updated_At: sekarang_(kini - acak(100) * 864e5) });
    });
    siswa.forEach(function (s) { log.push({ Waktu: s.Updated_At, Admin: 'contoh', Tabel: 'Siswa', ID_Data: s.ID_Siswa, Kolom_Diubah: '(Data baru)', Nilai_Lama: '', Nilai_Baru: s.Nama_Lengkap }); });
    peg.forEach(function (s) { log.push({ Waktu: s.Updated_At, Admin: 'contoh', Tabel: 'Pegawai', ID_Data: s.ID_Pegawai, Kolom_Diubah: '(Data baru)', Nilai_Lama: '', Nilai_Baru: s.Nama_Lengkap }); });
    log.sort(function (a, b) { return a.Waktu < b.Waktu ? -1 : 1; });
    DB.insert('Siswa', siswa); DB.insert('Pegawai', peg); DB.insert('Log_Perubahan', log); lengkapiKelas_();
    DB.all('Kelas').forEach(function (k) { DB.update('Kelas', k.ID_Kelas, { Unit_Kerja: /[AB]$/.test(k.Nama_Kelas) ? 'SMPIT Kampus 1' : 'SMPIT Kampus 2' }); });
    DB.insert('Biodata_Pegawai', peg.slice(0, 14).map(function (p, i) { return { ID_Pegawai: p.ID_Pegawai, Jenis_Kelamin: i % 2 ? 'P' : 'L', Updated_At: p.Updated_At }; }));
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
    if (k === 'NIS' && v && !/^[0-9A-Za-z.\/-]{1,20}$/.test(v)) g[k] = 'NIS maksimal 20 karakter, tanpa spasi.';
    if (k === 'NIP' && v && !/^\d{3,20}$/.test(v)) g[k] = 'NIP harus 3–20 digit angka.';
    if ((k === 'Jabatan' || k === 'Unit_Kerja') && v.length > 100) g[k] = 'Maksimal 100 karakter.';
    if (k === 'Angkatan' && v.length > 30) g[k] = 'Maksimal 30 karakter.';
    if (k === 'Keterangan_Keluar' && v.length > 200) g[k] = 'Maksimal 200 karakter.';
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
  periksaStatus_(ubah, g);
  if (Object.keys(g).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', g);
  return kunci_(function () {
    var r = DB.get(p.tabel, p.id); if (!r) throw galat_('NOT_FOUND', 'Data tidak ditemukan.');
    if (p.dasar && p.dasar !== r.Updated_At) throw galat_('CONFLICT', 'Data ini baru saja diubah admin lain. Data terbaru sudah dimuat, silakan ulangi perubahan Anda.');
    var kembar = function (k) { return ubah[k] && ubah[k] !== r[k] && DB.all(p.tabel).some(function (x) { return x !== r && x[k].toLowerCase() === ubah[k].toLowerCase(); }); };
    if (kembar('NIS')) throw galat_('VALIDATION', 'NIS sudah dipakai siswa lain.', { NIS: 'NIS ini sudah dipakai siswa lain.' });
    if (p.tabel === 'Pegawai' && kembar('NIP')) throw galat_('VALIDATION', 'NIP sudah dipakai pegawai lain.', { NIP: 'NIP ini sudah dipakai pegawai lain.' });
    if (p.tabel === 'Pegawai' && kembar('Email')) throw galat_('VALIDATION', 'Email sudah dipakai pegawai lain.', { Email: 'Email ini sudah dipakai pegawai lain. Email dipakai untuk login.' });
    if (p.tabel === 'Pegawai' && ubah.Jabatan !== undefined && ubah.Jabatan !== r.Jabatan && tugasJabatan_(p.id).length) throw galat_('VALIDATION', 'Jabatan pegawai ini diatur di Pegawai → Rekap JP.', { Jabatan: 'Ubah di Pegawai → Rekap JP.' });
    var beda = Object.keys(ubah).filter(function (k) { return (r[k] || '') !== ubah[k]; }), log = [];
    if (beda.length) {
      log = catatLog_(me.email, p.tabel, p.id, beda.map(function (k) { return [k, r[k] || '', ubah[k]]; }));
      var patch = { Updated_At: sekarang_() }; beda.forEach(function (k) { patch[k] = ubah[k]; });
      DB.update(p.tabel, p.id, patch);
      if (p.tabel === 'Pegawai' && patch.Jabatan) hubungkanJabatan_(p.id, patch.Jabatan);
    }
    return { rec: r, log: logArray_(log) };
  });
}

function periksaStatus_(o, g) { if (o.Status_Kerja !== undefined && o.Status_Kerja !== 'Aktif' && o.Status_Kerja !== 'Nonaktif') g.Status_Kerja = 'Pilih Aktif atau Nonaktif.'; }
/* Tambah pegawai manual */
function aksiPegawaiTambah_(p, me) {
  var o = {}; TABEL.Pegawai.edit.forEach(function (k) { o[k] = sel_((p.isi || {})[k]).trim(); });
  o.Email = o.Email.toLowerCase(); o.Status_Kerja = o.Status_Kerja || 'Aktif';
  var g = validasi_(o); periksaStatus_(o, g);
  if (Object.keys(g).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', g);
  return kunci_(function () {
    var ada = DB.all('Pegawai');
    ['NIP', 'Email'].forEach(function (k) { if (o[k] && ada.some(function (r) { return r[k].toLowerCase() === o[k]; })) { var f = {}; f[k] = k + ' ini sudah dipakai pegawai lain.'; throw galat_('VALIDATION', f[k], f); } });
    o.ID_Pegawai = DB.idBaru('Pegawai'); o.Updated_At = sekarang_();
    DB.insert('Pegawai', [o]); hubungkanJabatan_(o.ID_Pegawai, o.Jabatan);
    return { rec: o, log: logArray_(catatLog_(me.email, 'Pegawai', o.ID_Pegawai, [['(Data baru)', '', o.Nama_Lengkap]])) };
  });
}

/* ---------- Foto: berkas tetap privat di Drive, dashboard mengambilnya lewat API ---------- */
function idBerkas_(url) { var m = /\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})/.exec(url || ''); return m ? m[1] || m[2] : ''; }
function aksiFotoSimpan_(p, me) {
  tabelOrang_(p.tabel); milikSendiri_(p, me);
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
function aksiFotoAmbil_(p, me) {
  tabelOrang_(p.tabel); milikSendiri_(p, me);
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

/* Guru hanya boleh menyentuh datanya sendiri di tabel Pegawai */
function milikSendiri_(p, me) { if (me.peran !== 'admin' && me.peran !== 'yayasan' && (p.tabel !== 'Pegawai' || p.id !== me.id)) throw galat_('FORBIDDEN', 'Anda hanya dapat membuka data Anda sendiri.'); }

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
function aksiDash_(p, me) {
  var key = 'dash_' + versi_('data') + sekarang_().slice(0, 7), d = CacheX.get(key);
  if (!d) { d = hitungDash_(); CacheX.put(key, d, 3600); }
  d.sinkron = sinkronTerakhir_();
  if (me && me.peran === 'yayasan') [d].concat(d.perUnit).forEach(function (g) { g.terakhir = []; });      // jejak audit hanya untuk admin
  return d;
}
function hitungDash_() {
  var th = setelan_('TAHUN_AJARAN'), blnIni = sekarang_().slice(0, 7), unitKelas = petaUnitKelas_(), U = {}, milik = {}, jumlahUnit = {}, L = DB.all('Log_Perubahan');
  var y = +blnIni.slice(0, 4), m = +blnIni.slice(5), bulan = [];
  for (var i = 11; i >= 0; i--) { var n = y * 12 + m - 1 - i; bulan.push(Math.floor(n / 12) + '-' + ('0' + (n % 12 + 1)).slice(-2)); }
  var wadah = function () { var t = {}, h = function () { return { total: 0, aktif: 0, baru: 0, L: 0, P: 0, X: 0 }; }; bulan.forEach(function (b) { t[b] = 0; }); return { siswa: h(), pegawai: h(), alumni: 0, kelas: 0, perKelas: {}, tren: t, terakhir: [], ada: {} }; };
  var semua = wadah(), ke = function (u) { return [semua, U[u] = U[u] || wadah()]; };
  var orang = function (h, aktif, jk) { h.total++; if (aktif) { h.aktif++; h[rapikan_('Jenis_Kelamin', jk) || 'X']++; } };      // L, P, X = belum diisi; hanya yang aktif

  DB.all('Siswa').forEach(function (r) {
    var u = milik[r.ID_Siswa] = unitKelas(r.Kelas), nk = r.Kelas || '(tanpa kelas)', aktif = r.Status_Aktif === 'Aktif';
    ke(u).forEach(function (g) {
      if (r.Jenis_Keluar) { g.alumni++; return; }
      orang(g.siswa, aktif, r.Jenis_Kelamin);
      var k = g.perKelas[nk] = g.perKelas[nk] || [nk, 0, 0, tingkatDari_(nk), 0, 0], jk = rapikan_('Jenis_Kelamin', r.Jenis_Kelamin);
      if (!aktif) k[2]++; else { k[1]++; if (jk) k[jk === 'L' ? 4 : 5]++; }
    });
  });
  DB.all('Pegawai').forEach(function (r) {
    var u = milik[r.ID_Pegawai] = r.Unit_Kerja || TANPA_UNIT, b = DB.get('Biodata_Pegawai', r.ID_Pegawai) || {};
    if (r.Unit_Kerja) jumlahUnit[u] = (jumlahUnit[u] || 0) + 1;
    ke(u).forEach(function (g) { orang(g.pegawai, r.Status_Kerja === 'Aktif', b.Jenis_Kelamin); });
  });
  DB.all('Kelas').forEach(function (r) { if (r.Tahun_Ajaran === th && r.Status === 'Aktif') ke(unitKelas(r.Nama_Kelas)).forEach(function (g) { g.kelas++; }); });

  DB.all('Unit').forEach(function (u) { ke(u.Nama_Unit); });                    // unit resmi tetap tampil walau masih kosong

  var pilih = function (x) { var g = U[milik[x.ID_Data]]; return (x.Tabel === 'Siswa' || x.Tabel === 'Pegawai') && g ? [semua, g] : [semua]; };
  L.forEach(function (x) {
    var b = x.Waktu.slice(0, 7);
    pilih(x).forEach(function (g) {
      if (g.tren[b] !== undefined) g.tren[b]++;
      if (b === blnIni && x.Kolom_Diubah === '(Data baru)') { if (x.Tabel === 'Siswa') g.siswa.baru++; else if (x.Tabel === 'Pegawai') g.pegawai.baru++; }
    });
  });
  for (var j = L.length - 1; j >= Math.max(0, L.length - 3000); j--) (function (x) {      // gabungkan kolom yang diubah bersamaan
    if (x.Tabel !== 'Siswa' && x.Tabel !== 'Pegawai') return;
    var kunci = x.Waktu + x.Tabel + x.ID_Data, o = null;
    pilih(x).forEach(function (g) {
      if (g.ada[kunci]) { g.ada[kunci].kolom.push(x.Kolom_Diubah); return; }
      if (g.terakhir.length >= 5) return;
      o = o || DB.get(x.Tabel, x.ID_Data) || {};
      g.terakhir.push(g.ada[kunci] = { tabel: x.Tabel, id: x.ID_Data, nama: o.Nama_Lengkap || x.ID_Data, ket: x.Tabel === 'Siswa' ? 'Kelas ' + (o.Kelas || '-') : o.Jabatan || '', kolom: [x.Kolom_Diubah], waktu: x.Waktu });
    });
  })(L[j]);

  var rapi = function (g) {
    delete g.ada; g.tren = bulan.map(function (b) { return [b, g.tren[b]]; });
    g.perKelas = Object.keys(g.perKelas).sort().map(function (k) { return g.perKelas[k]; });
    return g;
  };
  rapi(semua); semua.unit = jumlahUnit;
  var awal = function (g) { var t = g.perKelas.map(function (k) { return k[3] || 99; }); return t.length ? Math.min.apply(null, t) : 99; };      // SD, SMP, SMA, lalu unit tanpa kelas
  semua.perUnit = Object.keys(U).map(function (u) { var g = rapi(U[u]); g.nama = u; return g; })
    .sort(function (a, b) { return (a.nama === TANPA_UNIT) - (b.nama === TANPA_UNIT) || awal(a) - awal(b) || (a.nama < b.nama ? -1 : 1); });
  return semua;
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
    Object.keys(patch).forEach(function (k) { if (d.head.indexOf(k) < 0) throw galat_('SETUP', 'Kolom ' + k + ' tidak ada di tab ' + t + '. Jalankan setupAppEnvironment.'); });
    if (i < d.n0 && p.ubah[i] === undefined) p.ubah[i] = d.rows[i][TABEL[t].pk] || '';     // kunci semula, untuk pencocokan sebelum menulis
    Object.keys(patch).forEach(function (k) { d.rows[i][k] = sel_(patch[k]); });
  },
  hapusIsi: function (t, id) { var o = {}; muat_(t).head.forEach(function (h) { o[h] = ''; }); var i = indeks_(t)[id]; DB.updateBaris(t, i, o); delete _DB[t].idx[id]; },
  /* ID berikutnya, dihitung sekali per eksekusi */
  idBaru: function (t) {
    var d = muat_(t), c = TABEL[t];
    if (!d.urut) d.urut = d.rows.reduce(function (m, r) { return Math.max(m, parseInt(String(r[c.pk]).slice(c.awalan.length), 10) || 0); }, JSON.parse(prop_('ID_MIN') || '{}')[t] || 0);      // ID_MIN: nomor yang pernah dipakai sebelum cadangan dipulihkan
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

/* Jabatan.gs — ketentuan JP tiap jabatan dan tugas tambahan, siapa pemegangnya, dan target JP.
   Jenis: '' = jabatan dengan JP tetap · Tambahan = tugas tambahan dengan JP tetap · Mengajar = JP dihitung dari JP mapel x kelas yang diajar (dihitung di layar).
   JP kosong di Tugas_Jabatan = ikut ketentuan jabatan. Unit kosong = ikut unit kerja pegawai.
   Kolom Pegawai.Jabatan ikut diperbarui, jadi aplikasi lain tetap membaca jabatan seperti biasa. */
function jp_(v, wajib) {
  var s = String(v === null || v === undefined ? '' : v).trim().replace(',', '.'); if (!s && !wajib) return '';
  if (!/^\d{1,3}(\.\d)?$/.test(s) || +s > 100) throw galat_('VALIDATION', 'JP diisi angka 0 sampai 100, boleh satu angka di belakang koma.');
  return String(+s);
}
function jabatanNama_(n) { n = rapi_(n, 60).toLowerCase(); return DB.all('Jabatan').filter(function (j) { return j.Nama_Jabatan.toLowerCase() === n; })[0]; }
function tugasJabatan_(id) { return DB.all('Tugas_Jabatan').filter(function (t) { return t.ID_Pegawai === id; }); }
function jenisJabatan_(v) { return v === 'Tambahan' || v === 'Mengajar' ? v : ''; }
function aksiJabatanList_() {
  return {
    target: +setelan_('TARGET_JP') || 24, mandiri: bolehMandiri_(),
    daftar: DB.all('Jabatan').map(function (j) { return { id: j.ID_Jabatan, nama: j.Nama_Jabatan, jp: +j.JP || 0, jenis: jenisJabatan_(j.Jenis) }; }),
    tugas: DB.all('Tugas_Jabatan').map(function (t) { return [t.ID_Tugas, t.ID_Pegawai, t.ID_Jabatan, t.Unit_Kerja, t.JP]; })
  };
}
/* Ringkasan untuk log: "Guru 24 JP, Kesiswaan 2 JP (SMPIT)" */
function ringkasJabatan_(id) {
  return tugasJabatan_(id).map(function (t) { var j = DB.get('Jabatan', t.ID_Jabatan) || {}; return (j.Nama_Jabatan || '?') + ' ' + (t.JP !== '' ? t.JP + ' JP' : j.Jenis === 'Mengajar' ? 'sesuai mengajar' : j.JP + ' JP') + (t.Unit_Kerja ? ' (' + t.Unit_Kerja + ')' : ''); }).join(', ');
}
/* Menulis perubahan lewat fn, lalu menyamakan kolom Jabatan pegawai dan mencatat lognya. ids: pegawai yang terdampak */
function ubahJabatan_(ids, me, fn) {
  var lama = {}, w = sekarang_(), log = [], peg = []; ids = ids.filter(function (x, i, a) { return a.indexOf(x) === i && DB.get('Pegawai', x); });
  ids.forEach(function (id) { lama[id] = ringkasJabatan_(id); }); fn();
  ids.forEach(function (id) {
    var r = DB.get('Pegawai', id), baru = ringkasJabatan_(id), nama = '', dua = {};
    tugasJabatan_(id).forEach(function (t) { var n = (DB.get('Jabatan', t.ID_Jabatan) || {}).Nama_Jabatan; if (n && !dua[n] && (nama + ', ' + n).length <= 100) { dua[n] = 1; nama += (nama ? ', ' : '') + n; } });
    if (baru !== lama[id]) log.push({ Waktu: w, Admin: me.email, Tabel: 'Pegawai', ID_Data: id, Kolom_Diubah: 'Jabatan dan JP', Nilai_Lama: lama[id] || r.Jabatan, Nilai_Baru: baru });
    if (r.Jabatan !== nama) { DB.update('Pegawai', id, { Jabatan: nama, Updated_At: w }); peg.push({ ID_Pegawai: id, Jabatan: nama, Updated_At: w }); }
  });
  if (log.length) DB.insert('Log_Perubahan', log);
  var h = aksiJabatanList_(); h.pegawai = peg; return h;
}
function tugasBaru_(daftar) { sisip_('Tugas_Jabatan', daftar.map(function (t) { return { ID_Tugas: DB.idBaru('Tugas_Jabatan'), ID_Pegawai: t[0], ID_Jabatan: t[1], Unit_Kerja: t[2] || '', JP: t[3] === undefined ? '' : t[3] }; })); }
function pemegang_(idJabatan) { return DB.all('Tugas_Jabatan').filter(function (t) { return t.ID_Jabatan === idJabatan; }); }
function pemilikTugas_(t) { return t.ID_Pegawai; }

function aksiJabatanTarget_(p, me) {
  var n = jp_(p.jp, true); if (+n < 1) throw galat_('VALIDATION', 'Target JP minimal 1.');
  return kunci_(function () {
    catatLog_(me.email, 'Semua', '-', [['Target JP', setelan_('TARGET_JP') || '24', n]]);
    if (DB.get('Pengaturan', 'TARGET_JP')) DB.update('Pengaturan', 'TARGET_JP', { Nilai: n }); else DB.insert('Pengaturan', [{ Kunci: 'TARGET_JP', Nilai: n, Keterangan: 'Target JP guru per minggu' }]);
    return aksiJabatanList_();
  });
}
/* Guru memilih sendiri jabatan dan tugasnya dari daftar resmi. Admin bisa menutupnya setelah semua terisi */
function bolehMandiri_() { return setelan_('JABATAN_MANDIRI') !== 'tidak'; }
function pilihanJabatan_(id) {
  var o = {}; tugasJabatan_(id).forEach(function (t) { o[t.ID_Jabatan] = 1; });
  return { boleh: bolehMandiri_(), daftar: DB.all('Jabatan').map(function (j) { return { id: j.ID_Jabatan, nama: j.Nama_Jabatan, jenis: jenisJabatan_(j.Jenis) }; }), punya: Object.keys(o) };
}
function aksiJabatanMandiri_(p, me) {
  var v = p.boleh ? 'ya' : 'tidak';
  return kunci_(function () {
    catatLog_(me.email, 'Semua', '-', [['Guru memilih jabatan sendiri', bolehMandiri_() ? 'ya' : 'tidak', v]]);
    if (DB.get('Pengaturan', 'JABATAN_MANDIRI')) DB.update('Pengaturan', 'JABATAN_MANDIRI', { Nilai: v }); else DB.insert('Pengaturan', [{ Kunci: 'JABATAN_MANDIRI', Nilai: v, Keterangan: 'Guru boleh memilih jabatannya sendiri (ya/tidak)' }]);
    return aksiJabatanList_();
  });
}
/* pilih: [ID_Jabatan]. Hanya untuk diri sendiri. Unit dan JP khusus yang sudah diatur admin tetap, dan tidak bisa diisi dari sini */
function aksiJabatanSaya_(p, me) {
  if (!me.id) throw galat_('FORBIDDEN', 'Halaman ini untuk guru dan pegawai.');
  var m = (Array.isArray(p.pilih) ? p.pilih : []).map(String).filter(function (x, i, a) { return a.indexOf(x) === i; }); if (m.length > 15) throw galat_('VALIDATION', 'Maksimal 15 jabatan dan tugas.');
  return kunci_(function () {
    if (!bolehMandiri_()) throw galat_('FORBIDDEN', 'Pengisian jabatan sudah ditutup sekolah. Hubungi admin bila ada yang salah.');
    m.forEach(function (x) { if (!DB.get('Jabatan', x)) throw galat_('CONFLICT', 'Daftar jabatan baru saja berubah. Muat ulang halaman, lalu pilih lagi.'); });
    ubahJabatan_([me.id], me, function () {
      var T = tugasJabatan_(me.id), punya = {}; T.forEach(function (t) { if (m.indexOf(t.ID_Jabatan) < 0) DB.hapusIsi('Tugas_Jabatan', t.ID_Tugas); else punya[t.ID_Jabatan] = 1; });
      tugasBaru_(m.filter(function (x) { return !punya[x]; }).map(function (x) { return [me.id, x]; }));
    });
    return hasilBio_(me.id, []);
  });
}
function teksKetentuan_(nama, jp, jenis) { return nama + (jenis === 'Mengajar' ? ', JP sesuai mengajar' : ' ' + jp + ' JP' + (jenis ? ' (tugas tambahan)' : '')); }
/* Tambah atau ubah ketentuan. Mengubah JP langsung mengubah total semua pemegang yang mengikuti ketentuan */
function aksiJabatanSimpan_(p, me) {
  var nama = rapi_(p.nama, 60), jenis = jenisJabatan_(p.jenis), jp = jenis === 'Mengajar' ? '0' : jp_(p.jp, true); if (nama.length < 2) throw galat_('VALIDATION', 'Nama jabatan minimal 2 karakter.');
  return kunci_(function () {
    var ada = jabatanNama_(nama), j = p.id ? DB.get('Jabatan', p.id) : null; if (p.id && !j) throw galat_('NOT_FOUND', 'Jabatan tidak ditemukan.');
    if (ada && ada !== j) throw galat_('VALIDATION', 'Jabatan ' + ada.Nama_Jabatan + ' sudah ada.');
    return ubahJabatan_(j ? pemegang_(j.ID_Jabatan).map(pemilikTugas_) : [], me, function () {
      catatLog_(me.email, 'Semua', '-', [['Ketentuan jabatan', j ? teksKetentuan_(j.Nama_Jabatan, j.JP, j.Jenis) : '', teksKetentuan_(nama, jp, jenis)]]);
      if (j) DB.update('Jabatan', p.id, { Nama_Jabatan: nama, JP: jp, Jenis: jenis }); else sisip_('Jabatan', [{ ID_Jabatan: DB.idBaru('Jabatan'), Nama_Jabatan: nama, JP: jp, Jenis: jenis }]);
    });
  });
}
/* Menghapus. Pemegangnya dipindah ke jabatan lain (ke), atau dilepas bila ke kosong */
function aksiJabatanHapus_(p, me) {
  return kunci_(function () {
    var j = DB.get('Jabatan', p.id); if (!j) throw galat_('NOT_FOUND', 'Jabatan tidak ditemukan.');
    if (p.ke && (p.ke === p.id || !DB.get('Jabatan', p.ke))) throw galat_('VALIDATION', 'Pilih jabatan pengganti yang lain.');
    var T = pemegang_(p.id);
    return ubahJabatan_(T.map(pemilikTugas_), me, function () {
      catatLog_(me.email, 'Semua', '-', [['Ketentuan jabatan', teksKetentuan_(j.Nama_Jabatan, j.JP, j.Jenis), '(dihapus)']]);
      T.forEach(function (t) { if (p.ke && !tugasJabatan_(t.ID_Pegawai).some(function (x) { return x.ID_Jabatan === p.ke && x.Unit_Kerja === t.Unit_Kerja; })) DB.update('Tugas_Jabatan', t.ID_Tugas, { ID_Jabatan: p.ke }); else DB.hapusIsi('Tugas_Jabatan', t.ID_Tugas); });
      DB.hapusIsi('Jabatan', p.id);
    });
  });
}
/* Seluruh jabatan satu pegawai. daftar: [{ jabatan: id, unit: '' | nama, jp: '' | angka }] */
function aksiJabatanPegawai_(p, me) {
  var d = Array.isArray(p.daftar) ? p.daftar.slice(0, 20) : [];
  return kunci_(function () {
    var g = DB.get('Pegawai', p.id), dua = {}; if (!g) throw galat_('NOT_FOUND', 'Pegawai tidak ditemukan.');
    var baru = d.map(function (x) {
      var j = DB.get('Jabatan', String(x.jabatan || '')), u = rapi_(x.unit, 100); if (!j) throw galat_('VALIDATION', 'Pilih jabatan di setiap baris.');
      var k = j.ID_Jabatan + '|' + (u || g.Unit_Kerja); if (dua[k]) throw galat_('VALIDATION', 'Jabatan ' + j.Nama_Jabatan + ' di unit yang sama tertulis dua kali.'); dua[k] = 1;
      return [g.ID_Pegawai, j.ID_Jabatan, u, jp_(x.jp)];
    });
    return ubahJabatan_([g.ID_Pegawai], me, function () { tugasJabatan_(g.ID_Pegawai).forEach(function (t) { DB.hapusIsi('Tugas_Jabatan', t.ID_Tugas); }); tugasBaru_(baru); });
  });
}
/* Banyak pegawai sekaligus untuk satu jabatan */
function aksiJabatanIsi_(p, me) {
  var m = (Array.isArray(p.masuk) ? p.masuk : []).map(String), k = (Array.isArray(p.keluar) ? p.keluar : []).map(String);
  return kunci_(function () {
    if (!DB.get('Jabatan', p.id)) throw galat_('NOT_FOUND', 'Jabatan tidak ditemukan.'); var T = pemegang_(p.id), punya = {}; T.forEach(function (t) { punya[t.ID_Pegawai] = 1; });
    return ubahJabatan_(m.concat(k), me, function () {
      T.forEach(function (t) { if (k.indexOf(t.ID_Pegawai) >= 0) DB.hapusIsi('Tugas_Jabatan', t.ID_Tugas); });
      tugasBaru_(m.filter(function (id, i) { return !punya[id] && m.indexOf(id) === i && DB.get('Pegawai', id); }).map(function (id) { return [id, p.id]; }));
    });
  });
}
/* Jabatan lama yang masih berupa tulisan bebas → jabatan resmi. Nama yang sudah ada dipakai, JP-nya tidak diubah */
function aksiJabatanDaftar_(p, me) {
  var teks = String(p.teks || ''), nama = rapi_(p.nama, 60); if (!teks) throw galat_('VALIDATION', 'Jabatan asal belum dipilih.'); if (nama.length < 2) throw galat_('VALIDATION', 'Nama jabatan minimal 2 karakter.');
  return kunci_(function () {
    var j = jabatanNama_(nama), punya = {}; DB.all('Tugas_Jabatan').forEach(function (t) { punya[t.ID_Pegawai] = 1; });
    var ids = DB.all('Pegawai').filter(function (r) { return r.Jabatan === teks && !punya[r.ID_Pegawai]; }).map(pemilikTugas_), id = j ? j.ID_Jabatan : DB.idBaru('Jabatan');
    if (!j) { var jenis = jenisJabatan_(p.jenis), jp = jenis === 'Mengajar' ? '0' : jp_(p.jp, true); catatLog_(me.email, 'Semua', '-', [['Ketentuan jabatan', '', teksKetentuan_(nama, jp, jenis)]]); sisip_('Jabatan', [{ ID_Jabatan: id, Nama_Jabatan: nama, JP: jp, Jenis: jenis }]); }
    return ubahJabatan_(ids, me, function () { tugasBaru_(ids.map(function (x) { return [x, id]; })); });
  });
}
/* Jabatan yang diketik di data pegawai dan namanya sama dengan jabatan resmi langsung terhubung */
function hubungkanJabatan_(id, teks) { var j = teks && jabatanNama_(teks); if (j && !tugasJabatan_(id).length) tugasBaru_([[id, j.ID_Jabatan]]); }

/* Kelas.gs — reposisi siswa (pindah kelas, naik kelas massal), daftar kelas, dan riwayat. */
var ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];

/* "7A" → 7, "VIII-B" → 8, "XII IPA 1" → 12, selain itu 0 */
function tingkatDari_(nama) {
  var m = /^\s*(\d{1,2})/.exec(nama || ''); if (m) return +m[1];
  m = /^\s*([IVX]+)(?![A-Za-z])/.exec(nama || ''); return m ? Math.max(0, ROMAWI.indexOf(m[1])) : 0;
}
/* Tingkat akhir bisa lebih dari satu: "6, 9" berarti SD sampai 6 dan SMP sampai 9 */
function uraiAkhir_(v) { return (String(v).match(/\d+/g) || []).map(Number).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(function (a, b) { return a - b; }); }
function akhirSemua_() { var a = uraiAkhir_(setelan_('TINGKAT_AKHIR')); return a.length ? a : [9]; }
function tahunSah_(t) { var m = /^(\d{4})\/(\d{4})$/.exec(t || ''); return !!m && +m[2] === +m[1] + 1; }
function kelasSah_(nama, tahun) { return DB.all('Kelas').filter(function (k) { return k.Nama_Kelas === nama && k.Tahun_Ajaran === tahun && k.Status === 'Aktif'; })[0]; }

/* ---------- Unit tiap kelas ----------
   Diisi admin di Daftar Kelas. Bila kosong: tingkat 1–6 = SD, 7–9 = SMP, 10 ke atas = SMA, memakai nama unit pegawai yang cocok (mis. SMPIT). */
var TANPA_UNIT = 'Belum diatur', POLA_UNIT = { SD: /\bSD|\bMI\b/i, SMP: /\bSMP|\bMTs/i, SMA: /\bSM[AK]|\bMA\b/i };
function unitOtomatis_() {
  var nama = {}, hasil = {};
  DB.all('Pegawai').forEach(function (r) { if (r.Unit_Kerja) nama[r.Unit_Kerja] = 1; });
  var resmi = DB.all('Unit');
  Object.keys(POLA_UNIT).forEach(function (j) {
    var d = resmi.filter(function (u) { return u.Jenjang === j; }); if (d.length) { hasil[j] = d.length === 1 ? d[0].Nama_Unit : j; return; }      // dua unit sejenjang: tidak ditebak
    var c = Object.keys(nama).filter(function (n) { return POLA_UNIT[j].test(n); }); hasil[j] = c.length === 1 ? c[0] : j;
  });
  return function (tk) { return hasil[tk >= 1 && tk <= 6 ? 'SD' : tk >= 7 && tk <= 9 ? 'SMP' : tk >= 10 ? 'SMA' : ''] || TANPA_UNIT; };
}
/* nama kelas → unit; daftar kelas tahun berjalan didahulukan */
function petaUnitKelas_() {
  var th = setelan_('TAHUN_AJARAN'), atur = {}, oto = unitOtomatis_();
  DB.all('Kelas').forEach(function (k) { if (k.Unit_Kerja && (k.Tahun_Ajaran === th || !atur[k.Nama_Kelas])) atur[k.Nama_Kelas] = k.Unit_Kerja; });
  DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === th && !k.Unit_Kerja) delete atur[k.Nama_Kelas]; });
  return function (nama) { return atur[nama] || oto(tingkatDari_(nama)); };
}
function aksiKelasUnit_(p) {
  var u = sel_(p.unit).trim().replace(/\s+/g, ' ');
  if (u.length > 100) throw galat_('VALIDATION', 'Nama unit maksimal 100 karakter.');
  return kunci_(function () {
    if (!DB.get('Kelas', p.id)) throw galat_('NOT_FOUND', 'Kelas tidak ditemukan.');
    var ada = unitResmi_(u); if (ada) u = ada.Nama_Unit; else if (u) DB.insert('Unit', [{ ID_Unit: DB.idBaru('Unit'), Nama_Unit: u, Jenjang: '' }]);
    DB.update('Kelas', p.id, { Unit_Kerja: u });
    return aksiKelasList_();
  });
}

/* ---------- Kelola Unit ---------- */
function unitResmi_(nama) { var n = String(nama || '').toLowerCase(); return DB.all('Unit').filter(function (u) { return u.Nama_Unit.toLowerCase() === n; })[0]; }
/* daftar: unit resmi. lain: nama yang dipakai pegawai/kelas tetapi belum didaftarkan (mis. dari impor) */
function aksiUnitList_() {
  var th = setelan_('TAHUN_AJARAN'), P = {}, K = {}, uk = petaUnitKelas_(), pakai = {}, resmi = {};
  DB.all('Pegawai').forEach(function (r) { if (r.Unit_Kerja) { P[r.Unit_Kerja] = (P[r.Unit_Kerja] || 0) + 1; pakai[r.Unit_Kerja] = 1; } });
  DB.all('Kelas').forEach(function (k) { if (k.Unit_Kerja) pakai[k.Unit_Kerja] = 1; if (k.Tahun_Ajaran === th && k.Status === 'Aktif') { var u = uk(k.Nama_Kelas); K[u] = (K[u] || 0) + 1; } });
  var o = function (n) { return { nama: n, pegawai: P[n] || 0, kelas: K[n] || 0 }; };
  var daftar = DB.all('Unit').map(function (u) { resmi[u.Nama_Unit] = 1; var x = o(u.Nama_Unit); x.id = u.ID_Unit; x.jenjang = u.Jenjang; return x; });
  return { daftar: daftar, lain: Object.keys(pakai).filter(function (n) { return !resmi[n]; }).sort().map(o) };
}
/* Mengganti nama unit di semua pegawai dan kelas yang memakainya */
function gantiUnit_(dari, ke, me) {
  var log = [], w = sekarang_();
  DB.all('Pegawai').forEach(function (r) { if (r.Unit_Kerja === dari) { log.push({ Waktu: w, Admin: me.email, Tabel: 'Pegawai', ID_Data: r.ID_Pegawai, Kolom_Diubah: 'Unit_Kerja', Nilai_Lama: dari, Nilai_Baru: ke }); DB.update('Pegawai', r.ID_Pegawai, { Unit_Kerja: ke, Updated_At: w }); } });
  DB.all('Kelas').forEach(function (k) { if (k.Unit_Kerja === dari) DB.update('Kelas', k.ID_Kelas, { Unit_Kerja: ke }); });
  DB.all('Tugas_Jabatan').forEach(function (t) { if (t.Unit_Kerja === dari) DB.update('Tugas_Jabatan', t.ID_Tugas, { Unit_Kerja: ke }); });
  DB.all('Mapel').forEach(function (m) { var l = unitMapel_(m); if (l.indexOf(dari) >= 0) DB.update('Mapel', m.ID_Mapel, { Unit: l.map(function (u) { return u === dari ? ke : u; }).filter(function (u, i, a) { return u && a.indexOf(u) === i; }).join(' | ') }); });
  if (log.length) DB.insert('Log_Perubahan', log);
}
function aksiUnitSimpan_(p, me) {
  var nama = sel_(p.nama).trim().replace(/\s+/g, ' '), j = String(p.jenjang || '');
  if (nama.length < 2 || nama.length > 100) throw galat_('VALIDATION', 'Nama unit harus 2–100 karakter.');
  if (nama === TANPA_UNIT) throw galat_('VALIDATION', 'Nama itu dipakai sistem. Pilih nama lain.');
  if (j && !POLA_UNIT.hasOwnProperty(j)) throw galat_('VALIDATION', 'Jenjang tidak dikenal.');
  return kunci_(function () {
    var ada = unitResmi_(nama), u = p.id ? DB.get('Unit', p.id) : null;
    if (p.id && !u) throw galat_('NOT_FOUND', 'Unit tidak ditemukan.');
    if (ada && ada !== u) throw galat_('VALIDATION', 'Unit ' + ada.Nama_Unit + ' sudah ada.');
    if (u) { if (u.Nama_Unit !== nama) gantiUnit_(u.Nama_Unit, nama, me); DB.update('Unit', p.id, { Nama_Unit: nama, Jenjang: j }); }
    else DB.insert('Unit', [{ ID_Unit: DB.idBaru('Unit'), Nama_Unit: nama, Jenjang: j }]);
    return aksiUnitList_();
  });
}
/* Menghapus atau menggabungkan: semua pemakai "dari" dipindah ke "ke" (kosong = belum diatur) */
function aksiUnitPindah_(p, me) {
  var dari = String(p.dari || ''), ke = String(p.ke || '');
  if (!dari || dari === ke) throw galat_('VALIDATION', 'Pilih unit tujuan yang berbeda.');
  return kunci_(function () {
    if (ke && !DB.all('Unit').some(function (u) { return u.Nama_Unit === ke; })) throw galat_('NOT_FOUND', 'Unit tujuan tidak ditemukan.');
    gantiUnit_(dari, ke, me);
    DB.all('Unit').forEach(function (u) { if (u.Nama_Unit === dari) DB.hapusIsi('Unit', u.ID_Unit); });
    return aksiUnitList_();
  });
}
function aksiUnitPegawai_(p, me) {
  return kunci_(function () {
    var u = DB.get('Unit', p.id), w = sekarang_(), log = []; if (!u) throw galat_('NOT_FOUND', 'Unit tidak ditemukan.');
    var atur = function (id, baru, hanyaDari) {
      var r = DB.get('Pegawai', id); if (!r || r.Unit_Kerja === baru || hanyaDari && r.Unit_Kerja !== hanyaDari) return;
      log.push({ Waktu: w, Admin: me.email, Tabel: 'Pegawai', ID_Data: id, Kolom_Diubah: 'Unit_Kerja', Nilai_Lama: r.Unit_Kerja, Nilai_Baru: baru }); DB.update('Pegawai', id, { Unit_Kerja: baru, Updated_At: w });
    };
    (p.masuk || []).forEach(function (id) { atur(String(id), u.Nama_Unit); }); (p.keluar || []).forEach(function (id) { atur(String(id), '', u.Nama_Unit); });
    if (log.length) DB.insert('Log_Perubahan', log);
    return aksiUnitList_();
  });
}

function aksiKelasList_() {
  var th = setelan_('TAHUN_AJARAN'), sudah = {}, oto = unitOtomatis_();
  DB.all('Riwayat_Kelas').forEach(function (r) { if (r.Jenis === 'Naik Kelas' && r.Tahun_Ajaran >= th) (sudah[r.Tahun_Ajaran] = sudah[r.Tahun_Ajaran] || []).push(r.ID_Siswa); });
  var akhir = akhirSemua_();
  return { tahun: th, tingkat_akhir: akhir[akhir.length - 1], akhir: akhir, kelas: DB.all('Kelas').map(function (k) { return { id: k.ID_Kelas, nama: k.Nama_Kelas, tingkat: +k.Tingkat, tahun: k.Tahun_Ajaran, status: k.Status, unit: k.Unit_Kerja || '', wali: k.ID_Wali || '', oto: oto(+k.Tingkat) }; }), sudah_naik: sudah };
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
    var akhir = akhirSemua_(), lanjut = akhir.indexOf(tk) >= 0;                    // tingkat akhir yang bukan tertinggi (mis. 6) = lanjut ke jenjang berikutnya
    if (tk >= akhir[akhir.length - 1]) throw galat_('VALIDATION', 'Tingkat akhir tidak ikut naik kelas massal.');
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
    var o = pindahkan_(ok, 'Naik Kelas', p.tahun, me, lanjut ? 'Lulus kelas ' + tk + ', lanjut ke jenjang berikutnya' : '');
    o.berhasil = ok.map(function (x) { return [x.r.ID_Siswa, x.kelas]; }); o.lewati = lewati; o.gagal = gagal;
    return o;
  });
}
/* ---------- Kelulusan & siswa keluar → alumni. Barisnya tetap di tab Siswa, jadi ID, foto, dan riwayat tidak hilang ---------- */
var JENIS_KELUAR = { Lulus: 'Lulus', Pindah: 'Pindah Sekolah', Keluar: 'Keluar' };
function aksiSiswaKeluar_(p, me) {
  var daftar = p.daftar || [], jenis = JENIS_KELUAR.hasOwnProperty(p.jenis) ? JENIS_KELUAR[p.jenis] : '', angkatan = sel_(p.angkatan).trim(), ket = sel_(p.keterangan).trim().slice(0, 200), t = String(p.tanggal || '');
  if (!Array.isArray(daftar) || !daftar.length || daftar.length > 500) throw galat_('VALIDATION', 'Jumlah siswa per proses harus 1–500.');
  if (!jenis) throw galat_('VALIDATION', 'Pilih jenis keluar.');
  if (!angkatan || angkatan.length > 30) throw galat_('VALIDATION', 'Angkatan wajib diisi, maksimal 30 karakter.');
  if (!tanggalSah_(t)) throw galat_('VALIDATION', 'Tanggal keluar tidak valid atau melebihi hari ini.');
  return kunci_(function () {
    var w = sekarang_(), th = setelan_('TAHUN_AJARAN'), akhir = akhirSemua_(), ok = [], lewati = [], gagal = [], riw = [], log = [], ada = {}, baruNaik = {};
    if (jenis === 'Lulus') DB.all('Riwayat_Kelas').forEach(function (r) { if (r.Jenis === 'Naik Kelas' && r.Tahun_Ajaran > th) baruNaik[r.ID_Siswa] = r.Tahun_Ajaran; });
    daftar.forEach(function (id) {
      var r = DB.get('Siswa', id);
      if (!r) { gagal.push([id, 'Siswa tidak ditemukan']); return; }
      if (ada[id] || r.Jenis_Keluar) { lewati.push([id, 'Sudah menjadi alumni']); return; }
      if (jenis === 'Lulus' && akhir.indexOf(tingkatDari_(r.Kelas)) < 0) { gagal.push([id, 'Bukan siswa tingkat akhir (kelas ' + (r.Kelas || '-') + ')']); return; }
      if (baruNaik[id]) { gagal.push([id, 'Baru naik ke kelas ' + r.Kelas + ' untuk ' + baruNaik[id]]); return; }
      ada[id] = 1;
      riw.push({ ID_Riwayat: DB.idBaru('Riwayat_Kelas'), ID_Siswa: id, Jenis: jenis, Kelas_Asal: r.Kelas, Kelas_Tujuan: 'Alumni ' + angkatan, Tahun_Ajaran: th, Waktu: w, Admin: me.email, Catatan: ket });
      log.push({ Waktu: w, Admin: me.email, Tabel: 'Siswa', ID_Data: id, Kolom_Diubah: 'Jenis_Keluar', Nilai_Lama: r.Status_Aktif, Nilai_Baru: jenis + ', angkatan ' + angkatan });
      DB.update('Siswa', id, { Status_Aktif: 'Nonaktif', Jenis_Keluar: jenis, Angkatan: angkatan, Tanggal_Keluar: t, Keterangan_Keluar: ket, Updated_At: w });
      ok.push(id);
    });
    return hasilKeluar_(ok, lewati, gagal, riw, log);
  });
}
function hasilKeluar_(ok, lewati, gagal, riw, log) {
  if (riw.length) { DB.insert('Riwayat_Kelas', riw); DB.insert('Log_Perubahan', log); }
  return { rec: ok.map(function (id) { return DB.get('Siswa', id); }), lewati: lewati, gagal: gagal, log: logArray_(log), riwayat: riw.map(function (x) { return TABEL.Riwayat_Kelas.kolom.map(function (h) { return x[h]; }); }) };
}
/* Salah proses, atau siswa masuk lagi */
function aksiSiswaKembali_(p, me) {
  return kunci_(function () {
    var r = DB.get('Siswa', p.id), w = sekarang_();
    if (!r) throw galat_('NOT_FOUND', 'Siswa tidak ditemukan.');
    if (!r.Jenis_Keluar) throw galat_('VALIDATION', 'Siswa ini bukan alumni.');
    var riw = [{ ID_Riwayat: DB.idBaru('Riwayat_Kelas'), ID_Siswa: p.id, Jenis: 'Aktif Kembali', Kelas_Asal: 'Alumni ' + r.Angkatan, Kelas_Tujuan: r.Kelas, Tahun_Ajaran: setelan_('TAHUN_AJARAN'), Waktu: w, Admin: me.email, Catatan: '' }];
    var log = [{ Waktu: w, Admin: me.email, Tabel: 'Siswa', ID_Data: p.id, Kolom_Diubah: 'Jenis_Keluar', Nilai_Lama: r.Jenis_Keluar + ', angkatan ' + r.Angkatan, Nilai_Baru: 'Aktif' }];
    DB.update('Siswa', p.id, { Status_Aktif: 'Aktif', Jenis_Keluar: '', Angkatan: '', Tanggal_Keluar: '', Keterangan_Keluar: '', Updated_At: w });
    return hasilKeluar_([p.id], [], [], riw, log);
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
    if (baru.length) DB.insert('Kelas', baru.map(function (k) { return { ID_Kelas: DB.idBaru('Kelas'), Nama_Kelas: k.Nama_Kelas, Tingkat: k.Tingkat, Tahun_Ajaran: p.ke, Status: 'Aktif', Unit_Kerja: k.Unit_Kerja || '' }; }));
    return aksiKelasList_();
  });
}
/* Kelas yang dipakai siswa tetapi belum terdaftar dibuat otomatis pada tahun berjalan */
function lengkapiKelas_() {
  var th = setelan_('TAHUN_AJARAN'), ada = {}, baru = [];
  DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === th) ada[k.Nama_Kelas] = 1; });
  DB.all('Siswa').forEach(function (s) { var t = tingkatDari_(s.Kelas); if (s.Kelas && t && !s.Jenis_Keluar && !ada[s.Kelas]) { ada[s.Kelas] = 1; baru.push({ n: s.Kelas, t: t }); } });
  baru.sort(function (a, b) { return a.t - b.t || (a.n < b.n ? -1 : 1); });
  if (baru.length) DB.insert('Kelas', baru.map(function (x) { return { ID_Kelas: DB.idBaru('Kelas'), Nama_Kelas: x.n, Tingkat: x.t, Tahun_Ajaran: th, Status: 'Aktif' }; }));
  return baru.length;
}

/* Konfigurasi.gs — struktur tabel, kolom yang boleh diubah, dan daftar aksi API.
   Tidak ada rahasia di berkas ini. Semua rahasia ada di Script Properties. */
var APP_VERSION = '1.18.0';
var APP_NAMA = 'Master Data Sekolah';

/* Naikkan bila menambah tabel/kolom: database yang sudah ada dilengkapi otomatis, isinya tidak disentuh */
var SKEMA = '11';

var TABEL = {
  Siswa: {
    pk: 'ID_Siswa', awalan: 'S-', kunciAlami: 'NISN', status: 'Status_Aktif',
    kolom: ['ID_Siswa', 'NISN', 'Nama_Lengkap', 'Jenis_Kelamin', 'Tempat_Lahir', 'Tanggal_Lahir', 'Kelas', 'Alamat', 'No_HP_Wali', 'Email', 'Status_Aktif', 'Foto_URL', 'Updated_At', 'NIS', 'Angkatan', 'Jenis_Keluar', 'Tanggal_Keluar', 'Keterangan_Keluar'],
    edit: ['Nama_Lengkap', 'Jenis_Kelamin', 'Tempat_Lahir', 'Tanggal_Lahir', 'Alamat', 'No_HP_Wali', 'Email', 'NIS', 'Angkatan', 'Keterangan_Keluar']
  },
  Pegawai: {
    pk: 'ID_Pegawai', awalan: 'P-', kunciAlami: 'NIP', status: 'Status_Kerja',
    kolom: ['ID_Pegawai', 'NIP', 'Nama_Lengkap', 'Jabatan', 'Unit_Kerja', 'Status_Kerja', 'No_HP', 'Email', 'Foto_URL', 'Updated_At'],
    edit: ['Nama_Lengkap', 'No_HP', 'Email', 'NIP', 'Jabatan', 'Unit_Kerja', 'Status_Kerja']
  },
  /* Data pribadi pegawai sengaja dipisah: tidak pernah ikut endpoint sinkronisasi maupun daftar pegawai */
  Biodata_Pegawai: { pk: 'ID_Pegawai', kolom: ['ID_Pegawai', 'NIK', 'No_KK', 'NUPTK', 'Jenis_Kelamin', 'Tempat_Lahir', 'Tanggal_Lahir', 'Agama', 'Status_Perkawinan', 'Alamat', 'Pendidikan_Terakhir', 'Jurusan', 'Perguruan_Tinggi', 'Tahun_Lulus', 'TMT_Tugas', 'File_KK', 'File_KTP', 'File_Ijazah', 'Updated_At'] },
  /* Isian biodata buatan admin (teks, tanggal, berkas, dst.) dan nilainya per pegawai */
  Isian_Biodata: { pk: 'ID_Isian', awalan: 'B-', kolom: ['ID_Isian', 'Nama', 'Jenis', 'Pilihan', 'Wajib', 'Status'] },
  Biodata_Tambahan: { pk: 'ID_Nilai', kolom: ['ID_Nilai', 'ID_Pegawai', 'ID_Isian', 'Nilai', 'Updated_At'] },
  Kelas: { pk: 'ID_Kelas', awalan: 'K-', kolom: ['ID_Kelas', 'Nama_Kelas', 'Tingkat', 'Tahun_Ajaran', 'Status', 'Unit_Kerja', 'ID_Wali'] },
  /* Mata pelajaran, siapa mengajar apa di kelas mana, dan jadwalnya. Tugas dan jadwal berlaku per tahun ajaran */
  Mapel: { pk: 'ID_Mapel', awalan: 'M-', kolom: ['ID_Mapel', 'Nama_Mapel', 'Kode', 'JP', 'JP_Tingkat', 'Unit'] },
  Mengajar: { pk: 'ID_Mengajar', awalan: 'T-', kolom: ['ID_Mengajar', 'ID_Pegawai', 'ID_Mapel', 'Kelas', 'Tahun_Ajaran'] },
  Jadwal: { pk: 'ID_Jadwal', awalan: 'J-', kolom: ['ID_Jadwal', 'Hari', 'Mulai', 'Selesai', 'Kelas', 'ID_Mapel', 'ID_Pegawai', 'Ruang', 'Tahun_Ajaran'] },
  /* Daftar unit resmi. Jenjang (SD/SMP/SMA) menentukan unit kelas yang dibiarkan Otomatis */
  Unit: { pk: 'ID_Unit', awalan: 'U-', kolom: ['ID_Unit', 'Nama_Unit', 'Jenjang'] },
  /* Ketentuan JP tiap jabatan, dan jabatan yang dipegang tiap pegawai (boleh lebih dari satu) */
  Jabatan: { pk: 'ID_Jabatan', awalan: 'JB-', kolom: ['ID_Jabatan', 'Nama_Jabatan', 'JP', 'Jenis'] },
  Tugas_Jabatan: { pk: 'ID_Tugas', awalan: 'TJ-', kolom: ['ID_Tugas', 'ID_Pegawai', 'ID_Jabatan', 'Unit_Kerja', 'JP'] },
  Riwayat_Kelas: { pk: 'ID_Riwayat', awalan: 'R-', kolom: ['ID_Riwayat', 'ID_Siswa', 'Jenis', 'Kelas_Asal', 'Kelas_Tujuan', 'Tahun_Ajaran', 'Waktu', 'Admin', 'Catatan'] },
  Log_Perubahan: { pk: '', kolom: ['Waktu', 'Admin', 'Tabel', 'ID_Data', 'Kolom_Diubah', 'Nilai_Lama', 'Nilai_Baru'] },
  Aplikasi_Konsumen: { pk: 'ID_Aplikasi', awalan: 'APP-', kolom: ['ID_Aplikasi', 'Nama_Aplikasi', 'Kolom_Diizinkan', 'Status', 'Dibuat_Pada', 'SSO_URL'] },
  Admin: { pk: 'Email', kolom: ['Email', 'Nama', 'Status', 'Ditambahkan_Pada'] },
  /* Akun yayasan: hanya melihat. Sengaja terpisah dari tab Admin, supaya tidak pernah terbaca sebagai admin */
  Akun_Yayasan: { pk: 'Email', kolom: ['Email', 'Nama', 'Data_Pribadi', 'Status', 'Ditambahkan_Pada'] },
  Pengaturan: { pk: 'Kunci', kolom: ['Kunci', 'Nilai', 'Keterangan'] }
};

/* Pengaturan biasa (bukan rahasia) yang boleh diubah dari dashboard */
var PENGATURAN_AWAL = [
  ['NAMA_SEKOLAH', 'Sekolah Saya', 'Nama sekolah yang tampil di aplikasi dan laporan'],
  ['NPSN', '', 'NPSN, tampil di header'],
  ['ALAMAT_SEKOLAH', '', 'Alamat sekolah, tampil di header'],
  ['TAHUN_AJARAN', '', 'Tahun ajaran berjalan, contoh 2026/2027'],
  ['TINGKAT_AKHIR', '9', 'Tingkat terakhir tiap jenjang, contoh 6, 9. Tingkat ini diproses lewat Kelulusan, bukan naik kelas massal']
];

/* Registry aksi. Bawaan: HANYA admin. guru: juga boleh dipakai pegawai, untuk datanya sendiri. yys: juga boleh dipakai akun yayasan, yang hanya melihat. tulis: butuh lock & tidak boleh di-batch. publik: tanpa login. */
function daftarAksi_() {
  return {
    'auth.config':    { publik: true, fn: aksiAuthConfig_ },
    'auth.google':    { publik: true, tulis: true, fn: aksiAuthGoogle_ },
    'auth.darurat':   { publik: true, tulis: true, fn: aksiAuthDarurat_ },
    'auth.boot':      { yys: true, guru: true, fn: aksiBoot_ },
    'data.versi':     { yys: true, guru: true, fn: semuaVersi_ },
    'dash.data':      { yys: true, ver: 'dash', fn: aksiDash_ },
    'siswa.list':     { yys: true, ver: 'siswa', fn: function () { return daftarTabel_('Siswa'); } },
    'pegawai.list':   { yys: true, ver: 'pegawai', fn: function () { return daftarTabel_('Pegawai'); } },
    'kelas.list':     { yys: true, ver: 'kelas', fn: aksiKelasList_ },
    'riwayat.list':   { yys: true, ver: 'riwayat', fn: aksiRiwayatList_ },
    'log.list':       { ver: 'log', fn: aksiLogList_ },
    'app.list':       { ver: 'app', fn: aksiAppList_ },
    'admin.list':     { ver: 'admin', fn: aksiAdminList_ },
    'foto.ambil':     { yys: true, guru: true, fn: aksiFotoAmbil_ },
    'data.simpan':    { tulis: true, fn: aksiDataSimpan_ },
    'foto.simpan':    { guru: true, tulis: true, fn: aksiFotoSimpan_ },
    'saya.data':      { guru: true, ver: 'saya', fn: aksiSayaData_ },
    'biodata.list':   { yys: true, ver: 'biodata', fn: aksiBiodataList_ },
    'biodata.data':   { yys: true, fn: aksiBiodataData_ },
    'isian.list':     { ver: 'isian', fn: aksiIsianList_ },
    'isian.simpan':   { tulis: true, fn: aksiIsianSimpan_ },
    'isian.status':   { tulis: true, fn: aksiIsianStatus_ },
    'isian.wajib':    { tulis: true, fn: aksiIsianWajib_ },
    'pegawai.tambah': { tulis: true, fn: aksiPegawaiTambah_ },
    'biodata.simpan': { guru: true, tulis: true, fn: aksiBiodataSimpan_ },
    'dokumen.ambil':  { yys: true, guru: true, fn: aksiDokumenAmbil_ },
    'dokumen.simpan': { guru: true, tulis: true, fn: aksiDokumenSimpan_ },
    'dokumen.hapus':  { guru: true, tulis: true, fn: aksiDokumenHapus_ },
    'siswa.keluar':   { tulis: true, fn: aksiSiswaKeluar_ },
    'siswa.kembali':  { tulis: true, fn: aksiSiswaKembali_ },
    'kelas.pindah':   { tulis: true, fn: aksiPindahKelas_ },
    'kelas.naik':     { tulis: true, fn: aksiNaikKelas_ },
    'kelas.tambah':   { tulis: true, fn: aksiKelasTambah_ },
    'kelas.status':   { tulis: true, fn: aksiKelasStatus_ },
    'kelas.unit':     { tulis: true, fn: aksiKelasUnit_ },
    'kelas.salin':    { tulis: true, fn: aksiKelasSalin_ },
    'app.tambah':     { tulis: true, fn: aksiAppTambah_ },
    'app.kolom':      { tulis: true, fn: aksiAppKolom_ },
    'app.status':     { tulis: true, fn: aksiAppStatus_ },
    'app.sso':        { tulis: true, fn: aksiAppSso_ },
    'sso.info':       { publik: true, fn: aksiSsoInfo_ },
    'sso.izin':       { yys: true, guru: true, tulis: true, fn: aksiSsoIzin_ },
    'unit.list':      { yys: true, ver: 'unit', fn: aksiUnitList_ },
    'unit.simpan':    { tulis: true, fn: aksiUnitSimpan_ },
    'unit.pindah':    { tulis: true, fn: aksiUnitPindah_ },
    'unit.pegawai':   { tulis: true, fn: aksiUnitPegawai_ },
    'jabatan.list':   { yys: true, ver: 'jabatan', fn: aksiJabatanList_ },
    'jabatan.simpan': { tulis: true, fn: aksiJabatanSimpan_ },
    'jabatan.target': { tulis: true, fn: aksiJabatanTarget_ },
    'jabatan.mandiri':{ tulis: true, fn: aksiJabatanMandiri_ },
    'jabatan.saya':   { guru: true, tulis: true, fn: aksiJabatanSaya_ },
    'mapel.unit':     { tulis: true, fn: aksiMapelUnit_ },
    'mapel.jp':       { tulis: true, fn: aksiMapelJp_ },
    'jabatan.hapus':  { tulis: true, fn: aksiJabatanHapus_ },
    'jabatan.pegawai':{ tulis: true, fn: aksiJabatanPegawai_ },
    'jabatan.isi':    { tulis: true, fn: aksiJabatanIsi_ },
    'jabatan.daftar': { tulis: true, fn: aksiJabatanDaftar_ },
    'ajar.list':      { yys: true, ver: 'ajar', fn: aksiAjarList_ },
    'jadwalku.list':  { guru: true, ver: 'jadwalku', fn: aksiJadwalku_ },
    'mapel.simpan':   { tulis: true, fn: aksiMapelSimpan_ },
    'mapel.hapus':    { tulis: true, fn: aksiMapelHapus_ },
    'ajar.guru':      { tulis: true, fn: aksiAjarGuru_ },
    'ajar.salin':     { tulis: true, fn: aksiAjarSalin_ },
    'ajar.impor':     { tulis: true, fn: aksiAjarImpor_ },
    'jadwal.simpan':  { tulis: true, fn: aksiJadwalSimpan_ },
    'jadwal.hapus':   { tulis: true, fn: aksiJadwalHapus_ },
    'kelas.wali':     { tulis: true, fn: aksiKelasWali_ },
    'app.rotasi':     { tulis: true, fn: aksiAppRotasi_ },
    'admin.tambah':   { tulis: true, fn: aksiAdminTambah_ },
    'admin.hapus':    { tulis: true, fn: aksiAdminHapus_ },
    'yayasan.list':   { ver: 'yayasan', fn: aksiYayasanList_ },
    'yayasan.simpan': { tulis: true, fn: aksiYayasanSimpan_ },
    'yayasan.hapus':  { tulis: true, fn: aksiYayasanHapus_ },
    'setelan.simpan': { tulis: true, fn: aksiSetelanSimpan_ },
    'logo.ambil':     { yys: true, guru: true, fn: aksiLogoAmbil_ },
    'logo.simpan':    { tulis: true, fn: aksiLogoSimpan_ },
    'clientid.simpan':{ tulis: true, fn: aksiClientIdSimpan_ },
    'impor.jalankan': { tulis: true, fn: aksiImpor_ },
    'siswa.impor':    { tulis: true, fn: aksiImporBerkas_ },
    'cadangan.list':  { ver: 'cadangan', fn: aksiCadanganList_ },
    'cadangan.buat':  { tulis: true, fn: aksiCadanganBuat_ },
    'cadangan.pulihkan': { tulis: true, fn: aksiCadanganPulihkan_ },
    'sistem.keamanan': { fn: aksiKeamanan_ },
    'sistem.sinkron': { tulis: true, fn: aksiSinkron_ }
  };
}

/* Nama data di klien → tab yang memengaruhinya. Klien membandingkan versi ini, lalu hanya mengunduh yang berubah. */
var VERSI_KLIEN = { dash: ['data'], jabatan: ['Jabatan', 'Tugas_Jabatan', 'Pengaturan'], ajar: ['Mapel', 'Mengajar', 'Jadwal', 'Pengaturan'], jadwalku: ['Mapel', 'Mengajar', 'Jadwal', 'Kelas', 'Siswa', 'Pengaturan'], siswa: ['Siswa'], pegawai: ['Pegawai'], kelas: ['Kelas', 'Riwayat_Kelas', 'Pengaturan', 'Pegawai', 'Unit'], unit: ['Unit', 'Pegawai', 'Kelas', 'Pengaturan'], riwayat: ['Riwayat_Kelas'], log: ['Log_Perubahan'], app: ['Aplikasi_Konsumen'], admin: ['Admin'], yayasan: ['Akun_Yayasan'], cadangan: ['Cadangan'], isian: ['Isian_Biodata'], biodata: ['Pegawai', 'Biodata_Pegawai', 'Isian_Biodata', 'Biodata_Tambahan'], saya: ['Pegawai', 'Biodata_Pegawai', 'Isian_Biodata', 'Biodata_Tambahan', 'Jabatan', 'Tugas_Jabatan', 'Pengaturan'] };

/* Konsumen.gs — aplikasi konsumen: kunci API (hanya hash yang disimpan) dan endpoint sinkronisasi GET.
   Berkas ini tidak memiliki satu pun jalur tulis ke data siswa atau pegawai. */
var TABEL_SINKRON = { siswa: 'Siswa', pegawai: 'Pegawai', riwayat_kelas: 'Riwayat_Kelas', kelas: 'Kelas', mapel: 'Mapel', mengajar: 'Mengajar', jadwal: 'Jadwal' };
/* Kolom yang bisa dipilih admin. Nama mapel, guru, wali, dan unit digabungkan di server supaya aplikasi konsumen tidak perlu mencocokkan ID */
var KOLOM_SINKRON = {
  Kelas: ['ID_Kelas', 'Nama_Kelas', 'Tingkat', 'Tahun_Ajaran', 'Status', 'Unit', 'ID_Wali', 'Nama_Wali', 'Email_Wali'],
  Mapel: ['ID_Mapel', 'Nama_Mapel', 'Kode'],
  Mengajar: ['ID_Mengajar', 'ID_Pegawai', 'Nama_Guru', 'Email_Guru', 'ID_Mapel', 'Nama_Mapel', 'Kelas', 'Tahun_Ajaran'],
  Jadwal: ['ID_Jadwal', 'Hari', 'Mulai', 'Selesai', 'Kelas', 'ID_Mapel', 'Nama_Mapel', 'ID_Pegawai', 'Nama_Guru', 'Email_Guru', 'Ruang', 'Tahun_Ajaran']
};
function kolomSinkron_(t) { return KOLOM_SINKRON[t] || ((TABEL[t] || {}).kolom || []).concat(t === 'Siswa' ? ['Unit'] : []); }

function konsumen_(p) {
  try {
    var mulai = Date.now(), t = TABEL_SINKRON.hasOwnProperty(p.aksi) ? TABEL_SINKRON[p.aksi] : null, m = /^mds_(APP-\d+)_\w+$/.exec(p.kunci || '');
    var app = m && samaAman_(sha_(p.kunci), prop_('KUNCI_' + m[1])) ? DB.get('Aplikasi_Konsumen', m[1]) : null;
    if (!app) return tolak_(401, 'Kunci API tidak valid.');
    if (app.Status !== 'Aktif') return tolak_(403, 'Aplikasi ini sedang dinonaktifkan.');
    if (p.aksi === 'sso') return tukarKode_(app, p.kode);
    if (!t) return tolak_(400, 'Parameter aksi harus siswa, pegawai, kelas, mapel, mengajar, jadwal, riwayat_kelas, atau sso.');
    var kolom = kolomIzin_(app)[t] || [];
    if (!kolom.length) return tolak_(403, 'Aplikasi ini tidak diizinkan membaca tabel ' + t + '.');
    var sejak = p.updated_since ? waktuMasuk_(p.updated_since) : '';
    if (p.updated_since && !sejak) return tolak_(400, 'updated_since tidak valid. Contoh: 2026-12-26T08:00:00');
    var hal = Math.max(1, parseInt(p.halaman, 10) || 1), per = Math.min(500, Math.max(1, parseInt(p.per_halaman, 10) || 500));
    var kw = t === 'Riwayat_Kelas' ? 'Waktu' : 'Updated_At', pk = TABEL[t].pk;
    if (KOLOM_SINKRON[t]) sejak = '';                // data kecil: selalu dikirim utuh, jadi yang dihapus ikut terlihat
    var r = (KOLOM_SINKRON[t] || t === 'Siswa' ? barisTurunan_(t, p.tahun) : DB.all(t)).filter(function (x) { return !sejak || (x[kw] || '') >= sejak; });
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
  String(app.Kolom_Diizinkan).split(/\s*,\s*/).forEach(function (x) { var a = x.split('.'); if (kolomSinkron_(a[0]).indexOf(a[1]) >= 0) (o[a[0]] = o[a[0]] || []).push(a[1]); });
  return o;
}
function periksaKolom_(daftar) {
  var tabel = Object.keys(TABEL_SINKRON).map(function (k) { return TABEL_SINKRON[k]; }), pilih = {};
  (daftar || []).forEach(function (x) { var a = String(x).split('.'); if (tabel.indexOf(a[0]) >= 0 && kolomSinkron_(a[0]).indexOf(a[1]) >= 0) { pilih[x] = 1; pilih[a[0] + '.' + TABEL[a[0]].pk] = 1; } });
  var hasil = [];
  tabel.forEach(function (t) { kolomSinkron_(t).forEach(function (k) { if (pilih[t + '.' + k]) hasil.push(t + '.' + k); }); });
  if (!hasil.length) throw galat_('VALIDATION', 'Pilih minimal satu kolom.');
  return hasil.join(', ');
}
function aksiAppList_() {
  return DB.all('Aplikasi_Konsumen').map(function (a) {
    var s = prop_('SINKRON_' + a.ID_Aplikasi);
    return { id: a.ID_Aplikasi, nama: a.Nama_Aplikasi, kolom: a.Kolom_Diizinkan.split(/\s*,\s*/), status: a.Status, dibuat: a.Dibuat_Pada, sso: a.SSO_URL || '', sinkron: s ? JSON.parse(s).w : '' };
  });
}
function kunciBaru_(id) { var k = 'mds_' + id + '_' + acak_(40); setProp_('KUNCI_' + id, sha_(k)); return k; }
function aksiAppTambah_(p, me) {
  var nama = sel_(p.nama).trim().slice(0, 80), kolom = periksaKolom_(p.kolom);
  if (nama.length < 3) throw galat_('VALIDATION', 'Nama aplikasi minimal 3 karakter.');
  return kunci_(function () {
    if (DB.all('Aplikasi_Konsumen').some(function (a) { return a.Nama_Aplikasi.toLowerCase() === nama.toLowerCase(); })) throw galat_('VALIDATION', 'Nama aplikasi sudah dipakai.');
    var id = DB.idBaru('Aplikasi_Konsumen');
    DB.insert('Aplikasi_Konsumen', [{ ID_Aplikasi: id, Nama_Aplikasi: nama, Kolom_Diizinkan: kolom, Status: 'Aktif', Dibuat_Pada: sekarang_() }]);
    var k = kunciBaru_(id); catatAkses_(me, id, 'Aplikasi ditambahkan', '', nama + ': ' + kolom);
    return { kunci: k, daftar: aksiAppList_() };
  });
}
function wajibApp_(id) { var a = DB.get('Aplikasi_Konsumen', id); if (!a) throw galat_('NOT_FOUND', 'Aplikasi tidak ditemukan.'); return a; }
function aksiAppKolom_(p, me) { var k = periksaKolom_(p.kolom); return kunci_(function () { catatAkses_(me, p.id, 'Kolom izin', wajibApp_(p.id).Kolom_Diizinkan, k); DB.update('Aplikasi_Konsumen', p.id, { Kolom_Diizinkan: k }); return { daftar: aksiAppList_() }; }); }
function aksiAppStatus_(p, me) { return kunci_(function () { catatAkses_(me, p.id, 'Status aplikasi', wajibApp_(p.id).Status, p.aktif ? 'Aktif' : 'Nonaktif'); DB.update('Aplikasi_Konsumen', p.id, { Status: p.aktif ? 'Aktif' : 'Nonaktif' }); return { daftar: aksiAppList_() }; }); }
function aksiAppRotasi_(p, me) { return kunci_(function () { wajibApp_(p.id); catatAkses_(me, p.id, 'Kunci API', '', 'Diganti'); return { kunci: kunciBaru_(p.id), daftar: aksiAppList_() }; }); }

/* ---------- Login bersama (SSO) ----------
   Aplikasi konsumen mengarahkan guru ke Master Data → guru masuk dengan Google → kembali membawa kode sekali pakai (2 menit)
   → SERVER aplikasi menukar kode itu dengan identitas guru memakai kunci API-nya. Alamat kembali hanya yang didaftarkan admin. */
function aksiAppSso_(p, me) {
  var u = String(p.url || '').trim();
  if (u && (u.length > 500 || !/^(https:\/\/[\w.-]+(:\d+)?|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)(\/[^\s#"'<>\\]*)?(\?[^\s#"'<>\\]*)?$/.test(u))) throw galat_('VALIDATION', 'Alamat harus diawali https:// dan tanpa tanda #. Untuk uji coba di komputer sendiri boleh http://localhost.');
  return kunci_(function () { catatAkses_(me, p.id, 'Alamat SSO', wajibApp_(p.id).SSO_URL, u); DB.update('Aplikasi_Konsumen', p.id, { SSO_URL: u }); return { daftar: aksiAppList_() }; });
}
function appSso_(id) { var a = DB.get('Aplikasi_Konsumen', String(id || '')); if (!a || a.Status !== 'Aktif' || !a.SSO_URL) throw galat_('NOT_FOUND', 'Aplikasi ini belum mengaktifkan login bersama. Hubungi admin sekolah.'); return a; }
function aksiSsoInfo_(p) { return { nama: appSso_(p.app).Nama_Aplikasi }; }
function aksiSsoIzin_(p, me) {
  var a = appSso_(p.app), st = String(p.state || '');
  if (me.darurat) throw galat_('FORBIDDEN', 'Akses darurat tidak bisa dipakai untuk masuk ke aplikasi lain. Gunakan akun Google.');
  if (me.peran === 'yayasan') {                    // akun yayasan yang juga guru tetap bisa masuk ke aplikasi lain sebagai guru
    var pg = DB.all('Pegawai').filter(function (r) { return r.Status_Kerja === 'Aktif' && r.Email.toLowerCase() === me.email; });
    if (pg.length !== 1) throw galat_('FORBIDDEN', 'Akun yayasan hanya untuk melihat Master Data, tidak bisa dipakai masuk ke aplikasi lain.');
    me = { email: me.email, nama: me.nama, peran: 'guru', id: pg[0].ID_Pegawai };
  }
  if (!/^[\w.~-]{8,200}$/.test(st)) throw galat_('VALIDATION', 'Permintaan login tidak lengkap. Ulangi dari aplikasi ' + a.Nama_Aplikasi + '.');
  var kode = acak_(48);
  CacheService.getScriptCache().put('sso_' + sha_(kode), JSON.stringify({ a: a.ID_Aplikasi, e: me.email, n: me.nama, r: me.peran, p: me.id }), 120);
  return { url: a.SSO_URL + (a.SSO_URL.indexOf('?') < 0 ? '?' : '&') + 'sso_kode=' + kode + '&sso_state=' + encodeURIComponent(st) };
}
function tukarKode_(app, kode) {
  var c = CacheService.getScriptCache(), k = 'sso_' + sha_(String(kode || '')), l = LockService.getScriptLock(), v;
  if (!l.tryLock(10000)) return tolak_(503, 'Server sedang sibuk. Coba lagi.');
  try { v = c.get(k); c.remove(k); } finally { l.releaseLock(); }                          // sekali pakai
  v = v && JSON.parse(v);
  if (!v || v.a !== app.ID_Aplikasi || !app.SSO_URL) return tolak_(400, 'Kode login tidak valid atau kedaluwarsa. Silakan masuk lagi.');
  var g = DB.all('Pegawai').filter(function (r) { return r.Status_Kerja === 'Aktif' && r.Email.toLowerCase() === v.e && (!v.p || r.ID_Pegawai === v.p); })[0], adm = DB.get('Admin', v.e);
  if (v.r === 'guru' ? !g : !adm || adm.Status !== 'Aktif') return tolak_(403, 'Akun ini tidak aktif.');
  g = g || {}; var o = {}, mp = {}, izin = kolomIzin_(app).Mengajar; if (izin) tahunIni_('Mengajar', setelan_('TAHUN_AJARAN')).forEach(function (r) { if (r.ID_Pegawai === g.ID_Pegawai) mp[(DB.get('Mapel', r.ID_Mapel) || {}).Nama_Mapel] = 1; });
  o = { id_pegawai: g.ID_Pegawai || '', nama: g.Nama_Lengkap || v.n, email: v.e, jabatan: g.Jabatan || '', unit_kerja: g.Unit_Kerja || '', peran: v.r }; if (izin) o.mapel = Object.keys(mp);
  return { status: 'ok', pengguna: o };
}

/* Mengajar.gs — mata pelajaran, tugas mengajar guru, wali kelas, dan jadwal pelajaran per tahun ajaran. */
var HARI_AJAR = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

function rapi_(v, n) { return sel_(v).trim().replace(/\s+/g, ' ').slice(0, n || 100); }
/* Baris bekas hapus dipakai lagi, supaya tab tidak memanjang setiap kali jadwal diganti */
function sisip_(t, rows) {
  if (!rows.length) return; var d = muat_(t), pk = TABEL[t].pk, idx = indeks_(t), i = 0, sisa = [];
  rows.forEach(function (r) { while (i < d.n0 && d.rows[i][pk]) i++; if (i >= d.n0) return sisa.push(r); var o = {}; TABEL[t].kolom.forEach(function (k) { o[k] = r[k] === undefined ? '' : r[k]; }); DB.updateBaris(t, i, o); idx[r[pk]] = i; });
  if (sisa.length) DB.insert(t, sisa);
}
function hari_(v) { var s = String(v || '').toLowerCase().replace(/[^a-z]/g, ''); if (s === 'ahad') s = 'minggu'; return HARI_AJAR.filter(function (h) { return h.toLowerCase() === s; })[0] || ''; }
/* "7:30", "07.30", atau pecahan hari dari Excel (0,3125) → "07:30" */
function jam_(v) {
  var s = String(v === null || v === undefined ? '' : v).trim(), m = /^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?$/.exec(s);
  if (/^0?[.,]\d{3,}$/.test(s) || /^0[.,]\d{1,2}$/.test(s) && +s.replace(',', '.') < 1 && !/^0[.,][0-5]\d$/.test(s)) { var x = Math.round(+s.replace(',', '.') * 1440); m = [0, Math.floor(x / 60), ('0' + x % 60).slice(-2)]; }
  return m && +m[1] < 24 && +m[2] < 60 ? ('0' + (+m[1])).slice(-2) + ':' + m[2] : '';
}
function mapelNama_(n) { n = String(n || '').toLowerCase(); return DB.all('Mapel').filter(function (m) { return m.Nama_Mapel.toLowerCase() === n; })[0]; }
function mapelPasti_(nama) {                                         // cari, atau buat bila belum ada
  nama = rapi_(nama, 80); if (nama.length < 2) throw galat_('VALIDATION', 'Nama mata pelajaran minimal 2 karakter.');
  var m = mapelNama_(nama); if (m) return m;
  m = { ID_Mapel: DB.idBaru('Mapel'), Nama_Mapel: nama, Kode: '' }; sisip_('Mapel', [m]); return DB.get('Mapel', m.ID_Mapel);
}
function tahunIni_(t, th) { return DB.all(t).filter(function (r) { return r.Tahun_Ajaran === th; }); }

function aksiAjarList_() {
  var th = setelan_('TAHUN_AJARAN'), tugas = tahunIni_('Mengajar', th), lalu = {};
  if (!tugas.length) DB.all('Mengajar').forEach(function (r) { lalu[r.Tahun_Ajaran] = (lalu[r.Tahun_Ajaran] || 0) + 1; });
  var tl = Object.keys(lalu).filter(function (x) { return x < th; }).sort().pop();
  return {
    tahun: th, lalu: tl ? { tahun: tl, n: lalu[tl] } : null,
    mapel: DB.all('Mapel').map(function (m) { return { id: m.ID_Mapel, nama: m.Nama_Mapel, kode: m.Kode, jp: m.JP || '', tk: uraiJpTingkat_(m.JP_Tingkat), unit: unitMapel_(m) }; }),
    tugas: tugas.map(function (r) { return [r.ID_Mengajar, r.ID_Pegawai, r.ID_Mapel, r.Kelas]; }),
    jadwal: tahunIni_('Jadwal', th).map(function (r) { return [r.ID_Jadwal, r.Hari, r.Mulai, r.Selesai, r.Kelas, r.ID_Mapel, r.ID_Pegawai, r.Ruang]; })
  };
}
function aksiMapelSimpan_(p) {
  var nama = rapi_(p.nama, 80), kode = rapi_(p.kode, 12); if (nama.length < 2) throw galat_('VALIDATION', 'Nama mata pelajaran minimal 2 karakter.');
  return kunci_(function () {
    var ada = mapelNama_(nama), m = p.id ? DB.get('Mapel', p.id) : null; if (p.id && !m) throw galat_('NOT_FOUND', 'Mata pelajaran tidak ditemukan.');
    if (ada && ada !== m) throw galat_('VALIDATION', ada.Nama_Mapel + ' sudah ada.');
    if (m) DB.update('Mapel', p.id, { Nama_Mapel: nama, Kode: kode }); else sisip_('Mapel', [{ ID_Mapel: DB.idBaru('Mapel'), Nama_Mapel: nama, Kode: kode }]);
    return aksiAjarList_();
  });
}
/* Unit yang memakai mapel, boleh lebih dari satu: "SMPIT | SDIT". Kosong = belum ditandai */
function unitMapel_(m) { return m.Unit ? String(m.Unit).split(' | ') : []; }
/* masuk dan keluar: ID mapel yang ditandai atau dilepas dari satu unit */
function aksiMapelUnit_(p, me) {
  var u = rapi_(p.unit, 100), m = (Array.isArray(p.masuk) ? p.masuk : []).map(String), k = (Array.isArray(p.keluar) ? p.keluar : []).map(String); if (!u) throw galat_('VALIDATION', 'Unit belum dipilih.');
  return kunci_(function () {
    var n = [0, 0]; DB.all('Mapel').forEach(function (x) {
      var l = unitMapel_(x), ada = l.indexOf(u) >= 0;
      if (!ada && m.indexOf(x.ID_Mapel) >= 0) { n[0]++; DB.update('Mapel', x.ID_Mapel, { Unit: l.concat(u).sort().join(' | ') }); }
      else if (ada && k.indexOf(x.ID_Mapel) >= 0) { n[1]++; DB.update('Mapel', x.ID_Mapel, { Unit: l.filter(function (y) { return y !== u; }).join(' | ') }); }
    });
    if (n[0] || n[1]) catatLog_(me.email, 'Semua', '-', [['Mapel ' + u, '', n[0] + ' ditambahkan, ' + n[1] + ' dilepas']]); return aksiAjarList_();
  });
}
/* JP per minggu untuk satu kelas. JP_Tingkat menyimpan pengecualian, contoh "1=4, 9=6" */
function uraiJpTingkat_(s) { var o = {}; String(s || '').split(',').forEach(function (x) { var m = /^\s*(\d{1,2})=(\d{1,3}(?:\.\d)?)\s*$/.exec(x); if (m) o[m[1]] = +m[2]; }); return o; }
/* jp dan tingkat boleh dikirim salah satu saja; yang tidak dikirim tidak berubah */
function aksiMapelJp_(p, me) {
  var ubah = {}; if (p.jp !== undefined) ubah.JP = jp_(p.jp);
  if (p.tingkat !== undefined) ubah.JP_Tingkat = Object.keys(p.tingkat || {}).map(Number).filter(function (t) { return t >= 1 && t <= 13 && jp_(p.tingkat[t]) !== ''; }).sort(function (a, b) { return a - b; }).map(function (t) { return t + '=' + jp_(p.tingkat[t]); }).join(', ');
  return kunci_(function () {
    var m = DB.get('Mapel', p.id); if (!m) throw galat_('NOT_FOUND', 'Mata pelajaran tidak ditemukan.');
    var teks = function () { return m.Nama_Mapel + ' ' + (m.JP || '-') + ' JP' + (m.JP_Tingkat ? ', tingkat ' + m.JP_Tingkat : ''); }, lama = teks(); DB.update('Mapel', p.id, ubah);
    if (teks() !== lama) catatLog_(me.email, 'Semua', '-', [['JP mapel', lama, teks()]]); return aksiAjarList_();
  });
}
/* Menghapus, atau menggabungkan ke mapel lain (misalnya "MTK" ke "Matematika") */
function aksiMapelHapus_(p) {
  return kunci_(function () {
    if (!DB.get('Mapel', p.id)) throw galat_('NOT_FOUND', 'Mata pelajaran tidak ditemukan.');
    if (p.ke && (p.ke === p.id || !DB.get('Mapel', p.ke))) throw galat_('VALIDATION', 'Pilih mata pelajaran tujuan yang lain.');
    var pakai = function (r) { return r.ID_Mapel === p.id; }, T = DB.all('Mengajar').filter(pakai), J = DB.all('Jadwal').filter(pakai), ada = {};
    if ((T.length || J.length) && !p.ke) throw galat_('VALIDATION', 'Masih dipakai ' + T.length + ' tugas mengajar dan ' + J.length + ' jadwal. Gabungkan ke mata pelajaran lain.');
    DB.all('Mengajar').forEach(function (r) { if (r.ID_Mapel === p.ke) ada[[r.ID_Pegawai, r.Kelas, r.Tahun_Ajaran]] = 1; });
    T.forEach(function (r) { if (ada[[r.ID_Pegawai, r.Kelas, r.Tahun_Ajaran]]) DB.hapusIsi('Mengajar', r.ID_Mengajar); else DB.update('Mengajar', r.ID_Mengajar, { ID_Mapel: p.ke }); });
    J.forEach(function (r) { DB.update('Jadwal', r.ID_Jadwal, { ID_Mapel: p.ke }); });
    DB.hapusIsi('Mapel', p.id); return aksiAjarList_();
  });
}
function petaKelas_(th) { var o = {}; DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === th && k.Status === 'Aktif') o[k.Nama_Kelas.toLowerCase().replace(/\s+/g, ' ')] = k.Nama_Kelas; }); return o; }
/* Seluruh tugas satu guru pada tahun berjalan. daftar: [{ mapel: nama, kelas: [nama, …] }]; tanpa kelas = kelasnya belum ditentukan */
function aksiAjarGuru_(p) {
  var daftar = Array.isArray(p.daftar) ? p.daftar.slice(0, 30) : [];
  return kunci_(function () {
    var g = DB.get('Pegawai', p.id), th = setelan_('TAHUN_AJARAN'), kls = petaKelas_(th), mau = {}, punya = {};
    if (!g) throw galat_('NOT_FOUND', 'Pegawai tidak ditemukan.'); if (g.Status_Kerja !== 'Aktif') throw galat_('VALIDATION', 'Pegawai ini nonaktif.');
    daftar.forEach(function (d) {
      var m = mapelPasti_(d.mapel), k = (Array.isArray(d.kelas) ? d.kelas : []).map(function (x) { var n = kls[String(x).toLowerCase()]; if (!n) throw galat_('VALIDATION', 'Kelas ' + sel_(x) + ' tidak ada di tahun ajaran ' + th + '.'); return n; });
      (k.length ? k : ['']).forEach(function (x) { mau[m.ID_Mapel + '|' + x] = { ID_Pegawai: g.ID_Pegawai, ID_Mapel: m.ID_Mapel, Kelas: x, Tahun_Ajaran: th }; });
    });
    var jd = tahunIni_('Jadwal', th).filter(function (j) { return j.ID_Pegawai === g.ID_Pegawai && !mau[j.ID_Mapel + '|' + j.Kelas]; })[0];
    if (jd) throw galat_('VALIDATION', 'Masih ada jadwal ' + DB.get('Mapel', jd.ID_Mapel).Nama_Mapel + ' kelas ' + jd.Kelas + ' (' + jd.Hari + '). Hapus jadwalnya dulu di tab Jadwal.');
    tahunIni_('Mengajar', th).forEach(function (r) { if (r.ID_Pegawai !== g.ID_Pegawai) return; var k = r.ID_Mapel + '|' + r.Kelas; if (mau[k] && !punya[k]) punya[k] = 1; else DB.hapusIsi('Mengajar', r.ID_Mengajar); });
    sisip_('Mengajar', Object.keys(mau).filter(function (k) { return !punya[k]; }).map(function (k) { mau[k].ID_Mengajar = DB.idBaru('Mengajar'); return mau[k]; }));
    return aksiAjarList_();
  });
}
/* Jadwal selalu punya pasangan tugas mengajar. Tugas yang kelasnya masih kosong ikut dilengkapi */
function pastikanTugas_(daftar, th) {
  var ada = {}, kosong = {}, baru = []; tahunIni_('Mengajar', th).forEach(function (r) { ada[[r.ID_Pegawai, r.ID_Mapel, r.Kelas]] = 1; if (!r.Kelas) kosong[[r.ID_Pegawai, r.ID_Mapel]] = r.ID_Mengajar; });
  daftar.forEach(function (j) {
    var k = [j.ID_Pegawai, j.ID_Mapel, j.Kelas], q = kosong[[j.ID_Pegawai, j.ID_Mapel]]; if (ada[k]) return; ada[k] = 1;
    if (j.Kelas && q) { DB.update('Mengajar', q, { Kelas: j.Kelas }); delete kosong[[j.ID_Pegawai, j.ID_Mapel]]; return; }
    baru.push({ ID_Mengajar: DB.idBaru('Mengajar'), ID_Pegawai: j.ID_Pegawai, ID_Mapel: j.ID_Mapel, Kelas: j.Kelas, Tahun_Ajaran: th });
  });
  sisip_('Mengajar', baru); return baru.length;
}
function aksiJadwalSimpan_(p) {
  return kunci_(function () {
    var th = setelan_('TAHUN_AJARAN'), o = { Hari: hari_(p.hari), Mulai: jam_(p.mulai), Selesai: jam_(p.selesai), Kelas: petaKelas_(th)[String(p.kelas || '').toLowerCase()], Ruang: rapi_(p.ruang, 40), Tahun_Ajaran: th }, g = DB.get('Pegawai', p.pegawai), lama = p.id ? DB.get('Jadwal', p.id) : null;
    if (p.id && !lama) throw galat_('NOT_FOUND', 'Jadwal tidak ditemukan. Mungkin sudah dihapus.');
    if (!o.Hari) throw galat_('VALIDATION', 'Pilih hari.'); if (!o.Mulai || !o.Selesai || o.Mulai >= o.Selesai) throw galat_('VALIDATION', 'Jam selesai harus setelah jam mulai.');
    if (!o.Kelas) throw galat_('VALIDATION', 'Pilih kelas.'); if (!g || g.Status_Kerja !== 'Aktif') throw galat_('VALIDATION', 'Pilih guru yang masih aktif.');
    o.ID_Mapel = mapelPasti_(p.mapel).ID_Mapel; o.ID_Pegawai = g.ID_Pegawai;
    if (lama) DB.update('Jadwal', p.id, o); else { o.ID_Jadwal = DB.idBaru('Jadwal'); sisip_('Jadwal', [o]); }
    pastikanTugas_([o], th); return aksiAjarList_();
  });
}
function aksiJadwalHapus_(p) { return kunci_(function () { if (DB.get('Jadwal', p.id)) DB.hapusIsi('Jadwal', p.id); return aksiAjarList_(); }); }
function aksiKelasWali_(p) {
  return kunci_(function () {
    if (!DB.get('Kelas', p.id)) throw galat_('NOT_FOUND', 'Kelas tidak ditemukan.'); var g = p.pegawai ? DB.get('Pegawai', p.pegawai) : null;
    if (p.pegawai && (!g || g.Status_Kerja !== 'Aktif')) throw galat_('VALIDATION', 'Pilih pegawai yang masih aktif.');
    DB.update('Kelas', p.id, { ID_Wali: p.pegawai || '' }); return aksiKelasList_();
  });
}
/* Awal tahun ajaran: tugas mengajar disalin untuk kelas yang namanya masih ada. Jadwal dan wali kelas tidak disalin. */
function aksiAjarSalin_() {
  return kunci_(function () {
    var th = setelan_('TAHUN_AJARAN'), l = aksiAjarList_().lalu, kls = petaKelas_(th); if (!l) throw galat_('VALIDATION', 'Tidak ada tugas mengajar tahun lalu yang bisa disalin.');
    sisip_('Mengajar', tahunIni_('Mengajar', l.tahun).filter(function (r) { var g = DB.get('Pegawai', r.ID_Pegawai); return g && g.Status_Kerja === 'Aktif' && DB.get('Mapel', r.ID_Mapel) && (!r.Kelas || kls[r.Kelas.toLowerCase()]); }).map(function (r) { return { ID_Mengajar: DB.idBaru('Mengajar'), ID_Pegawai: r.ID_Pegawai, ID_Mapel: r.ID_Mapel, Kelas: r.Kelas, Tahun_Ajaran: th }; }));
    return aksiAjarList_();
  });
}

/* ---------- Impor dari Excel: satu berkas untuk tugas mengajar, jadwal, dan wali kelas ----------
   Kolom: Guru | Mata Pelajaran | Kelas | Hari | Mulai | Selesai | Ruang | Wali Kelas. Hari kosong = hanya tugas mengajar. */
var KOLOM_AJAR = { guru: ['guru', 'namaguru', 'nama', 'nip', 'namalengkap'], mapel: ['matapelajaran', 'mapel', 'pelajaran'], kelas: ['kelas', 'rombel'], hari: ['hari'], mulai: ['mulai', 'jammulai'], selesai: ['selesai', 'jamselesai'], ruang: ['ruang', 'ruangan'], wali: ['walikelas', 'wali'] };
function kunciNama_(n) { return String(n || '').toLowerCase().split(',')[0].replace(/\b(drs?|dra|hj?|ust(a?dz?ah?)?|ir|prof|bapak|ibu|pak|bu)\b\.?/g, ' ').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
function pencariGuru_() {
  var tepat = {}, nama = {}; DB.all('Pegawai').forEach(function (r) { if (r.Status_Kerja !== 'Aktif') return; [r.NIP, r.Email.toLowerCase(), r.ID_Pegawai].forEach(function (k) { if (k) tepat[k] = r; }); var n = kunciNama_(r.Nama_Lengkap); (nama[n] = nama[n] || []).push(r); });
  return function (v) {
    var s = String(v).trim(), t = tepat[s] || tepat[s.toLowerCase()] || tepat[s.toUpperCase()]; if (t) return t; var l = nama[kunciNama_(s)] || [];
    if (l.length > 1) { var p = l.filter(function (r) { return r.Nama_Lengkap.toLowerCase() === s.toLowerCase(); }); if (p.length === 1) return p[0]; return 'Ada ' + l.length + ' guru bernama ' + s + '. Isi NIP atau emailnya.'; }
    return l[0] || 'Guru ' + s + ' tidak ditemukan atau nonaktif.';
  };
}
function aksiAjarImpor_(p) {
  var v = p.nilai; if (!Array.isArray(v) || v.length < 2 || v.length > 3010) throw galat_('VALIDATION', 'Berkas harus berisi 1 sampai 3.000 baris.');
  var pos = {}, kep = v[0].map(function (x) { return String(x).toLowerCase().replace(/[^a-z]/g, ''); }); Object.keys(KOLOM_AJAR).forEach(function (k) { KOLOM_AJAR[k].some(function (a) { pos[k] = kep.indexOf(a); return pos[k] >= 0; }); });
  var kurang = [['guru', 'Guru'], ['mapel', 'Mata Pelajaran'], ['kelas', 'Kelas']].filter(function (x) { return pos[x[0]] < 0; }); if (kurang.length) throw galat_('VALIDATION', 'Kolom ' + kurang.map(function (x) { return x[1]; }).join(', ') + ' tidak ada di baris pertama. Gunakan template.');
  var kerja = function () {
    var th = setelan_('TAHUN_AJARAN'), kls = petaKelas_(th), cari = pencariGuru_(), tolak = [], mapelBaru = {}, T = {}, J = {}, W = {}, idK = {}, adaT = {}, adaJ = {}, ingat = {};
    DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === th) idK[k.Nama_Kelas] = k; });
    v.slice(1).forEach(function (r, i) {
      var c = {}, no = i + 2, x = function (s) { tolak.push([no, String(c.guru || '').slice(0, 60), s]); }; Object.keys(pos).forEach(function (k) { c[k] = pos[k] < 0 || r[pos[k]] === undefined || r[pos[k]] === null ? '' : String(r[pos[k]]).trim(); });
      if (!r.join('').trim()) return; if (!c.guru) return x('Guru belum diisi.');
      var g = ingat[c.guru] = ingat[c.guru] || cari(c.guru); if (typeof g === 'string') return x(g);
      var wl = /^(ya|y|1|v|x|true|wali)$/i.test(c.wali), daftar = c.kelas.split(/\s*[,;\/]\s*(?!\d{4})/).filter(Boolean).map(function (k) { return [k, kls[k.toLowerCase().replace(/\s+/g, ' ')]]; }), asing = daftar.filter(function (k) { return !k[1]; });
      if (asing.length) return x('Kelas ' + asing.map(function (k) { return k[0]; }).join(', ') + ' tidak ada di ' + th + '.');
      if (wl) { if (!daftar.length) return x('Wali kelas harus punya kelas.'); daftar.forEach(function (k) { W[k[1]] = g; }); if (!c.mapel) return; }
      var mp = rapi_(c.mapel, 80), hr = hari_(c.hari), a = jam_(c.mulai), b = jam_(c.selesai); if (mp.length < 2) return x('Mata pelajaran belum diisi.');
      if (c.hari || c.mulai || c.selesai) { if (!hr) return x('Hari "' + c.hari + '" tidak dikenal.'); if (!a || !b || a >= b) return x('Jam mulai atau selesai tidak benar.'); if (!daftar.length) return x('Kelas belum diisi.'); }
      var m = mapelNama_(mp), km = mp.toLowerCase(); if (!m && !mapelBaru[km]) mapelBaru[km] = mp;
      (daftar.length ? daftar : [['', '']]).forEach(function (k) {
        T[[g.ID_Pegawai, km, k[1]]] = { g: g.ID_Pegawai, m: mp, k: k[1] };
        if (hr) J[[g.ID_Pegawai, km, k[1], hr, a]] = { g: g.ID_Pegawai, m: mp, k: k[1], Hari: hr, Mulai: a, Selesai: b, Ruang: rapi_(c.ruang, 40) };
      });
    });
    var idM = function (n) { var m = mapelNama_(n); return m ? m.ID_Mapel : '+' + n.toLowerCase(); }, tk = Object.keys(T), jk = Object.keys(J), wk = Object.keys(W), hapusJ = p.ganti && jk.length ? tahunIni_('Jadwal', th) : [];
    tahunIni_('Mengajar', th).forEach(function (r) { adaT[[r.ID_Pegawai, r.ID_Mapel, r.Kelas]] = 1; });
    if (!hapusJ.length) tahunIni_('Jadwal', th).forEach(function (r) { adaJ[[r.ID_Pegawai, r.ID_Mapel, r.Kelas, r.Hari, r.Mulai]] = r; });
    if (!p.pindai) Object.keys(mapelBaru).forEach(function (k) { mapelPasti_(mapelBaru[k]); });
    var Tb = tk.map(function (k) { return T[k]; }).filter(function (t) { return !adaT[[t.g, idM(t.m), t.k]]; }), Jb = jk.map(function (k) { return J[k]; }).filter(function (j) { return !adaJ[[j.g, idM(j.m), j.k, j.Hari, j.Mulai]]; }), Wb = wk.filter(function (k) { return (idK[k].ID_Wali || '') !== W[k].ID_Pegawai; });
    var h = { tugas: Tb.length, jadwal: Jb.length, wali: Wb.length, sama: tk.length - Tb.length + jk.length - Jb.length, hapus: hapusJ.length, ada_jadwal: tahunIni_('Jadwal', th).length, mapel_baru: Object.keys(mapelBaru).map(function (k) { return mapelBaru[k]; }).sort(), jumlah_tolak: tolak.length, tolak: tolak.slice(0, 100), tahun: th };
    if (p.pindai) return h;
    hapusJ.forEach(function (r) { DB.hapusIsi('Jadwal', r.ID_Jadwal); });
    pastikanTugas_(Tb.map(function (t) { return { ID_Pegawai: t.g, ID_Mapel: idM(t.m), Kelas: t.k }; }), th);
    sisip_('Jadwal', Jb.map(function (j) { return { ID_Jadwal: DB.idBaru('Jadwal'), Hari: j.Hari, Mulai: j.Mulai, Selesai: j.Selesai, Kelas: j.k, ID_Mapel: idM(j.m), ID_Pegawai: j.g, Ruang: j.Ruang, Tahun_Ajaran: th }; }));
    Wb.forEach(function (k) { DB.update('Kelas', idK[k].ID_Kelas, { ID_Wali: W[k].ID_Pegawai }); });
    return h;
  };
  return p.pindai ? kerja() : kunci_(kerja);
}

/* ---------- Halaman guru: jadwal, kelas yang diajar, dan siswa perwalian ---------- */
function aksiJadwalku_(p, me) {
  if (!me.id) throw galat_('FORBIDDEN', 'Halaman ini untuk guru dan pegawai.');
  var th = setelan_('TAHUN_AJARAN'), M = {}, wali = DB.all('Kelas').filter(function (k) { return k.Tahun_Ajaran === th && k.Status === 'Aktif' && k.ID_Wali === me.id; }).map(function (k) { return k.Nama_Kelas; }), saya = function (r) { return r.ID_Pegawai === me.id; }, jml = {};
  DB.all('Mapel').forEach(function (m) { M[m.ID_Mapel] = m.Nama_Mapel; });
  var tugas = tahunIni_('Mengajar', th).filter(saya), sis = DB.all('Siswa').filter(function (s) { return s.Status_Aktif === 'Aktif'; }); sis.forEach(function (s) { jml[s.Kelas] = (jml[s.Kelas] || 0) + 1; });
  return {
    tahun: th, tugas: tugas.map(function (r) { return { mapel: M[r.ID_Mapel] || '', kelas: r.Kelas, siswa: jml[r.Kelas] || 0 }; }),
    jadwal: tahunIni_('Jadwal', th).filter(saya).map(function (r) { return { hari: r.Hari, mulai: r.Mulai, selesai: r.Selesai, kelas: r.Kelas, mapel: M[r.ID_Mapel] || '', ruang: r.Ruang }; }),
    wali: wali.map(function (k) { return { kelas: k, siswa: sis.filter(function (s) { return s.Kelas === k; }).map(function (s) { return [s.Nama_Lengkap, s.NIS, s.Jenis_Kelamin]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }) }; })
  };
}

/* ---------- Untuk aplikasi konsumen: nama mapel, guru, dan email sudah digabungkan ---------- */
function barisTurunan_(t, tahun) {
  var th = setelan_('TAHUN_AJARAN'), pas = function (r) { return tahun === 'semua' || r.Tahun_Ajaran === (tahun || th); };
  if (t === 'Mapel') return DB.all('Mapel');
  if (t === 'Siswa') { var u = petaUnitKelas_(); return DB.all('Siswa').map(function (r) { return Object.assign({ Unit: r.Kelas ? u(r.Kelas) : '' }, r); }); }
  var guru = function (id, a, b) { var g = DB.get('Pegawai', id) || {}, o = {}; o[a] = g.Nama_Lengkap || ''; o[b] = (g.Email || '').toLowerCase(); return o; };
  if (t === 'Kelas') { var uk = petaUnitKelas_(); return DB.all('Kelas').filter(pas).map(function (r) { return Object.assign({ Unit: r.Unit_Kerja || uk(r.Nama_Kelas) }, r, guru(r.ID_Wali, 'Nama_Wali', 'Email_Wali')); }); }
  return DB.all(t).filter(pas).map(function (r) { return Object.assign({ Nama_Mapel: (DB.get('Mapel', r.ID_Mapel) || {}).Nama_Mapel || '' }, r, guru(r.ID_Pegawai, 'Nama_Guru', 'Email_Guru')); });
}

/* Migrasi.gs — impor data dari spreadsheet lama atau dari template Excel yang diunggah. Sumber HANYA dibaca.
   Pindai dulu (dry-run), lalu terapkan. Aman diulang: pencocokan memakai NISN / NIP. */
var ALIAS = {
  ID_Siswa: ['idsiswa'], ID_Pegawai: ['idpegawai'],
  NIS: ['nis', 'nomorinduk', 'noinduk', 'nipd', 'nomorinduksiswa'],
  NISN: ['nisn', 'nomorinduksiswanasional'], NIP: ['nip', 'niy', 'nuptk', 'nippegawai', 'nomorindukpegawai'],
  Nama_Lengkap: ['namalengkap', 'nama', 'namasiswa', 'namapegawai', 'namaguru'],
  Jenis_Kelamin: ['jeniskelamin', 'jk', 'lp', 'gender'], Tempat_Lahir: ['tempatlahir', 'tmplahir'],
  Tanggal_Lahir: ['tanggallahir', 'tgllahir', 'lahir'], Kelas: ['kelas', 'rombel', 'rombelsaatini', 'namakelas'],
  Alamat: ['alamat', 'alamatlengkap', 'alamatrumah'], No_HP_Wali: ['nohpwali', 'hpwali', 'nohporangtua', 'nohportu', 'nowawali', 'nohp', 'hp', 'nowa', 'telepon'],
  No_HP: ['nohp', 'hp', 'nowa', 'telepon', 'nomorhp', 'nowhatsapp'], Email: ['email', 'surel', 'alamatemail'],
  Status_Aktif: ['statusaktif', 'status', 'statussiswa'], Status_Kerja: ['statuskerja', 'status', 'statusaktif'],
  Jabatan: ['jabatan', 'posisi', 'tugas'], Unit_Kerja: ['unitkerja', 'unit', 'bagian', 'bidang'], Foto_URL: ['fotourl', 'foto', 'linkfoto']
};
/* Status siswa mengikuti sumber. Kolom lain, termasuk jabatan & status pegawai yang kini diubah di aplikasi, hanya mengisi yang masih kosong. */
var IKUT_SUMBER = { Siswa: ['Status_Aktif'], Pegawai: [] };

function rapikan_(k, v) {
  if (typeof v === 'number' && v > 9007199254740991) return '';      // NIP 18 digit yang tersimpan sebagai angka sudah kehilangan digit di sumbernya
  v = sel_(keTeks_(v)).trim().replace(/\s+/g, ' ');
  if (!v) return '';
  if (k === 'NISN') { v = v.replace(/\D/g, ''); while (v.length >= 8 && v.length < 10) v = '0' + v; }      // Excel membuang 0 di depan; lebih pendek dari 8 digit berarti salah ketik
  if (k === 'NIP') v = v.replace(/\D/g, '');
  if (k === 'No_HP' || k === 'No_HP_Wali') { v = v.split(/[\/,;]/)[0].replace(/\D/g, ''); if (/^8/.test(v)) v = '0' + v; }
  if (k === 'Email') v = v.toLowerCase();
  if (k === 'NIS') v = v.replace(/\s/g, '');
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
    var res = { baru: 0, ubah: 0, sama: 0, tolak: [], catat: [], peringatan: 0, beda_kelas: 0, daftar_kelas_baru: [], tab: tab, kolom: Object.keys(peta), tanpa: c.kolom.filter(function (k) { return k !== c.pk && ALIAS[k] && peta[k] === undefined; }) };
    var ada = {}, lihat = {}, masuk = [], log = [], w = sekarang_();
    var kls = {}, klsBaru = {}, rapat = function (s) { return String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }, th = setelan_('TAHUN_AJARAN');
    if (p.tabel === 'Siswa') DB.all('Kelas').forEach(function (k) { if (k.Tahun_Ajaran === th) kls[rapat(k.Nama_Kelas)] = k; });
    DB.all(p.tabel).forEach(function (r) { if (r[c.kunciAlami]) ada[r[c.kunciAlami]] = r; });
    var nis = {}; DB.all(p.tabel).forEach(function (r) { if (r.NIS) nis[r.NIS.toLowerCase()] = r[c.kunciAlami]; });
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
      if (s.NIS && !g.NIS) { var ns = s.NIS.toLowerCase(); if (nis[ns] !== undefined && nis[ns] !== k) g.NIS = 'Sudah dipakai siswa lain.'; else nis[ns] = k; }
      Object.keys(g).forEach(function (x) { res.catat.push([nomor, s.Nama_Lengkap, x.replace(/_/g, ' ') + ' "' + s[x].slice(0, 40) + '" dikosongkan. ' + g[x]]); s[x] = ''; res.peringatan++; });   // isian tak valid dikosongkan, orangnya tetap masuk
      if (!r) {
        res.baru++;
        if (!p.pindai) { s[c.pk] = DB.idBaru(p.tabel); s[c.status] = s[c.status] || 'Aktif'; s.Updated_At = w; masuk.push(s); log.push({ Waktu: w, Admin: me.email, Tabel: p.tabel, ID_Data: s[c.pk], Kolom_Diubah: '(Data baru)', Nilai_Lama: '', Nilai_Baru: s.Nama_Lengkap }); }
        return;
      }
      var beda = Object.keys(s).filter(function (x) { return s[x] && s[x] !== r[x] && x !== 'Kelas' && !(x === 'Status_Aktif' && r.Jenis_Keluar) && (p.timpa || IKUT_SUMBER[p.tabel].indexOf(x) >= 0 || !r[x]); });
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
  lengkapiSkema_();
  if (kosong) ss.deleteSheet(kosong);
  setProp_('SKEMA_DB', SKEMA);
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
/* Membuat tab dan kolom yang belum ada. Isi yang sudah ada tidak pernah diubah atau dipindah. */
function lengkapiSkema_() {
  var ss = ss_();
  Object.keys(TABEL).forEach(function (t) {
    var k = TABEL[t].kolom, sh = ss.getSheetByName(t);
    if (!sh) {
      sh = ss.insertSheet(t);
      sh.getRange(1, 1, sh.getMaxRows(), k.length).setNumberFormat('@');           // teks: angka 0 di depan NISN/HP tidak hilang
      sh.getRange(1, 1, 1, k.length).setValues([k]).setFontWeight('bold').setBackground('#1E3A8A').setFontColor('#FFFFFF');
      sh.setFrozenRows(1);
    } else {
      var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String), kurang = k.filter(function (x) { return head.indexOf(x) < 0; });
      if (kurang.length) {
        sh.getRange(1, head.length + 1, sh.getMaxRows(), kurang.length).setNumberFormat('@');
        sh.getRange(1, head.length + 1, 1, kurang.length).setValues([kurang]).setFontWeight('bold').setBackground('#1E3A8A').setFontColor('#FFFFFF');
      }
    }
  });
}
/* Setelah kode diperbarui, database dilengkapi otomatis pada permintaan pertama (tanpa menjalankan setup lagi) */
/* SKEMA_DB, bukan SKEMA seperti sebelum 1.13: deployment lama yang masih aktif menulis SKEMA miliknya sendiri, jadi keduanya tidak saling menimpa */
function pastikanSkema_() {
  if (prop_('SKEMA_DB') === SKEMA || !prop_('SPREADSHEET_ID')) return;
  var l = LockService.getScriptLock(); if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Database sedang diperbarui. Mencoba ulang otomatis.');
  try { _PROP = null; if (prop_('SKEMA_DB') === SKEMA) return; lengkapiSkema_(); SpreadsheetApp.flush(); bersihkanCache(); setProp_('SKEMA_DB', SKEMA); }
  finally { l.releaseLock(); }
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
  c.put('hangat', '1', 60); pastikanSkema_();
  ['Siswa', 'Pegawai', 'Kelas', 'Log_Perubahan', 'Riwayat_Kelas', 'Pengaturan', 'Admin', 'Akun_Yayasan', 'Aplikasi_Konsumen', 'Biodata_Pegawai', 'Isian_Biodata', 'Biodata_Tambahan', 'Unit', 'Mapel', 'Mengajar', 'Jadwal'].forEach(muat_);
  aksiDash_();
  return 'ok';
}
function pemicuBerkala() { try { hangatkan_(); } finally { cadanganOtomatis_(); } }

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

/* ---------- Cadangan ----------
   Salinan spreadsheet di folder Drive "Cadangan", dibuat otomatis tiap hari lewat pukul 01.00 bila ada perubahan. Foto dan berkas pegawai tidak ikut disalin. */
var CADANGAN_MAKS = 5;                             // jumlah seluruhnya: harian, manual, dan sebelum pemulihan
function daftarCadangan_() { return JSON.parse(prop_('CADANGAN') || '[]'); }
function folderCadangan_() {
  var id = prop_('FOLDER_CADANGAN'); if (id) try { return DriveApp.getFolderById(id); } catch (e) { }
  var f = DriveApp.getFolderById(prop_('DRIVE_ROOT_FOLDER_ID')).createFolder('Cadangan'); setProp_('FOLDER_CADANGAN', f.getId()); return f;
}
/* jenis: Harian | Manual | Sebelum pemulihan. Bila melebihi batas, yang terlama dibuang ke Sampah Drive. lindungi: cadangan yang sedang dipulihkan, tidak ikut dibuang. */
function buatCadangan_(jenis, lindungi) {
  var w = sekarang_(), f = DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy('Cadangan ' + w.slice(0, 16).replace(':', '.') + ' (' + jenis + ')', folderCadangan_()), buang = [], l = LockService.getScriptLock();
  if (!l.tryLock(20000)) { f.setTrashed(true); throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis.'); }
  try {
    _PROP = null;
    var d = [{ id: f.getId(), w: w, j: jenis }].concat(daftarCadangan_());                 // terbaru di depan
    for (var i = d.length - 1; i > 0 && d.length > CADANGAN_MAKS; i--) if (d[i].id !== lindungi) buang.push(d.splice(i, 1)[0].id);
    setProp_('CADANGAN', JSON.stringify(d));
  } finally { l.releaseLock(); }
  buang.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { } });
  naikkanVersi_(['Cadangan']);
}
/* Dipanggil pemicuBerkala tiap 5 menit; bekerja sekali sehari. Bila gagal, dicoba lagi satu jam kemudian. */
function cadanganOtomatis_() {
  var w = sekarang_(), hari = w.slice(0, 10); if (!prop_('SPREADSHEET_ID') || prop_('CADANGAN_HARI') === hari || (prop_('CADANGAN_HARI') && +w.slice(11, 13) < 1)) return;
  var l = LockService.getScriptLock(); if (!l.tryLock(5000)) return;
  try { _PROP = null; if (prop_('CADANGAN_HARI') === hari || prop_('CADANGAN_COBA') > sekarang_(Date.now() - 36e5)) return; setProp_('CADANGAN_COBA', w); } finally { l.releaseLock(); }
  try {
    var akhir = daftarCadangan_()[0];
    if (!akhir || sekarang_(DriveApp.getFileById(prop_('SPREADSHEET_ID')).getLastUpdated().getTime()) > akhir.w) buatCadangan_('Harian');      // tanpa perubahan: cadangan lama tidak tergeser
    setProps_({ CADANGAN_HARI: hari, CADANGAN_GALAT: '' });
  } catch (e) { setProp_('CADANGAN_GALAT', w); console.error('Cadangan otomatis gagal: ' + e.message); }
  naikkanVersi_(['Cadangan']);
}
function aksiCadanganList_() { return { daftar: daftarCadangan_(), hari: prop_('CADANGAN_HARI'), galat: prop_('CADANGAN_GALAT'), maks: CADANGAN_MAKS }; }
function aksiCadanganBuat_() { buatCadangan_('Manual'); return aksiCadanganList_(); }

/* Mengembalikan isi cadangan ke spreadsheet yang sama. Daftar admin, aplikasi konsumen, dan log tidak ikut mundur,
   supaya akses yang sudah dicabut tidak hidup lagi dan jejak perubahan tetap utuh. */
var TAB_PULIH = ['Siswa', 'Pegawai', 'Biodata_Pegawai', 'Isian_Biodata', 'Biodata_Tambahan', 'Unit', 'Kelas', 'Mapel', 'Mengajar', 'Jadwal', 'Jabatan', 'Tugas_Jabatan', 'Riwayat_Kelas', 'Pengaturan'];
function aksiCadanganPulihkan_(p, me) {
  var x = daftarCadangan_().filter(function (c) { return c.id === p.id; })[0], ss, isi = {}; if (!x) throw galat_('NOT_FOUND', 'Cadangan tidak ditemukan.');
  try { ss = SpreadsheetApp.openById(x.id); } catch (e) { throw galat_('NOT_FOUND', 'Berkas cadangan sudah tidak ada di Drive.'); }
  TAB_PULIH.forEach(function (t) {                 // baca semuanya dulu; bila ada yang rusak, tidak ada yang ditulis
    var sh = ss.getSheetByName(t), v = sh ? sh.getDataRange().getValues() : []; if (!sh) return;
    var h = v[0].map(String); if (h.indexOf(TABEL[t].pk) < 0) throw galat_('VALIDATION', 'Tab ' + t + ' di cadangan ini rusak. Tidak ada data yang diubah.');
    isi[t] = v.slice(1).map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = sel_(keTeks_(r[i])); }); return o; }).filter(function (o) { return o[TABEL[t].pk]; });
  });
  if (!isi.Siswa || !isi.Pegawai || !isi.Pengaturan) throw galat_('VALIDATION', 'Cadangan ini tidak lengkap. Tidak ada data yang diubah.');
  buatCadangan_('Sebelum pemulihan', x.id);
  return kunci_(function () {
    var w = sekarang_(), min = JSON.parse(prop_('ID_MIN') || '{}');
    Object.keys(isi).forEach(function (t) {
      var d = muat_(t), c = TABEL[t];
      if (c.awalan) min[t] = Math.max(min[t] || 0, d.rows.reduce(function (m, r) { return Math.max(m, parseInt(String(r[c.pk]).slice(c.awalan.length), 10) || 0); }, 0));      // nomor ID tidak dipakai ulang untuk orang lain
      if (c.kolom.indexOf('Updated_At') >= 0) isi[t].forEach(function (o) {                 // yang berubah diberi waktu baru agar aplikasi konsumen ikut memperbarui
        var r = DB.get(t, o[c.pk]); if (!r || c.kolom.some(function (k) { return k !== 'Updated_At' && (r[k] || '') !== (o[k] || ''); })) o.Updated_At = w;
      });
    });
    setProp_('ID_MIN', JSON.stringify(min));
    Object.keys(isi).forEach(function (t) {
      var sh = sheet_(t), h = muat_(t).head, v = isi[t].map(function (o) { return h.map(function (k) { return o[k] || ''; }); }), n = v.length, maks = sh.getMaxRows(), akhir = sh.getLastRow();
      if (n + 1 > maks) sh.insertRowsAfter(maks, n + 1 - maks + 500);
      if (n) sh.getRange(2, 1, n, h.length).setNumberFormat('@').setValues(v);
      if (akhir > n + 1) sh.getRange(n + 2, 1, akhir - n - 1, h.length).clearContent();
      delete _DB[t];
    });
    SpreadsheetApp.flush(); naikkanVersi_(Object.keys(isi).concat(['data']));
    catatLog_(me.email, 'Semua', '-', [['(Dipulihkan dari cadangan)', '', x.w]]);
    return { boot: aksiBoot_({}, me), cadangan: aksiCadanganList_(), siswa: isi.Siswa.length, pegawai: isi.Pegawai.length };
  });
}

/* ---------- Pemeriksaan keamanan: hanya membaca, tidak mengubah apa pun ---------- */
function aksesDrive_(nama, f) {
  try {
    var x = f(), publik = String(x.getSharingAccess()) !== 'PRIVATE', o = x.getEditors().concat(x.getViewers()).map(function (u) { return u.getEmail(); }).filter(function (e, i, a) { return e && a.indexOf(e) === i; });
    return publik ? ['awas', nama + ' bisa dibuka lewat tautan', 'Buka di Google Drive → Bagikan → ubah Akses umum menjadi Dibatasi.'] : o.length ? ['info', nama + ' dibagikan ke ' + o.length + ' akun', o.slice(0, 10).join(', ') + '. Hapus yang tidak perlu.'] : ['ok', nama + ' hanya bisa dibuka pemilik', ''];
  } catch (e) { return ['awas', nama + ' tidak dapat diperiksa', 'Berkas atau folder mungkin sudah dihapus atau dipindah.']; }
}
function aksiKeamanan_() {
  var ada = function (k, n) { return prop_(k) ? [aksesDrive_(n, function () { return DriveApp.getFolderById(prop_(k)); })] : []; }, h = [aksesDrive_('Spreadsheet database', function () { return DriveApp.getFileById(prop_('SPREADSHEET_ID')); })];
  h = h.concat(ada('DRIVE_ROOT_FOLDER_ID', 'Folder aplikasi'), ada('FOLDER_DOKUMEN', 'Folder KK, KTP, dan ijazah'), ada('FOLDER_FOTO_SISWA', 'Folder foto siswa'), ada('FOLDER_FOTO_PEGAWAI', 'Folder foto pegawai'), ada('FOLDER_CADANGAN', 'Folder cadangan'));
  var hari = prop_('CADANGAN_HARI'), baru = hari && hari >= sekarang_(Date.now() - 2 * 864e5).slice(0, 10), adm = DB.all('Admin').filter(function (a) { return a.Status === 'Aktif'; });
  h.push(baru && !prop_('CADANGAN_GALAT') ? ['ok', 'Cadangan otomatis berjalan', 'Pemeriksaan terakhir ' + hari + '.'] : ['awas', 'Cadangan otomatis belum berjalan', 'Tunggu satu hari. Bila tetap begini, jalankan setupAppEnvironment sekali di editor Apps Script.']);
  h.push([adm.length > 3 ? 'info' : 'ok', adm.length + ' admin aktif', adm.map(function (a) { return a.Email; }).slice(0, 10).join(', ') + (adm.length > 3 ? '. Admin melihat semua data, jadi sisakan yang perlu saja.' : '')]);
  var yy = DB.all('Akun_Yayasan').filter(function (a) { return a.Status === 'Aktif'; }), yp = yy.filter(function (a) { return a.Data_Pribadi === 'Ya'; });
  if (yy.length) h.push([yp.length ? 'info' : 'ok', yy.length + ' akun yayasan (hanya melihat)', yy.map(function (a) { return a.Email; }).slice(0, 10).join(', ') + (yp.length ? '. Bisa membuka NIK dan berkas: ' + yp.map(function (a) { return a.Email; }).slice(0, 10).join(', ') + '.' : '')]);
  DB.all('Aplikasi_Konsumen').forEach(function (a) {
    if (a.Status !== 'Aktif') return; var pr = a.Kolom_Diizinkan.split(/\s*,\s*/).filter(function (k) { return /\.(Alamat|No_HP|No_HP_Wali|Tanggal_Lahir|Tempat_Lahir)$/.test(k); });
    if (/^http:/.test(a.SSO_URL)) h.push(['awas', a.Nama_Aplikasi + ': alamat SSO masih uji coba', 'Ganti ke alamat https:// di Aplikasi Konsumen → SSO.']);
    h.push(pr.length ? ['info', a.Nama_Aplikasi + ' membaca data pribadi', pr.join(', ') + '. Hilangkan centangnya bila tidak dipakai.'] : ['ok', a.Nama_Aplikasi + ' tidak membaca data kontak atau alamat', '']);
  });
  return { waktu: sekarang_(), hasil: h };
}

/* Hanya untuk demo dan uji browser: menambah jenjang SD ke data contoh. Tidak ikut dipasang di Apps Script. */
function tambahContohSD() {
  kunci_(function () {
    var L = ['Azka', 'Rafif', 'Zidan', 'Fatih'], W = ['Naura', 'Kayla', 'Alya', 'Syifa'], B = ['Ramadhan', 'Hidayat', 'Maulana', 'Safitri', 'Putra', 'Rahman'], w = sekarang_(), y = +setelan_('TAHUN_AJARAN').slice(0, 4), s = [], n = 0;
    ['5A', '6A', '6B'].forEach(function (k) { for (var i = 0; i < 10; i++) { n++; s.push({ ID_Siswa: DB.idBaru('Siswa'), NIS: 'SD' + (1000 + n), NISN: '01' + (51000000 + n * 131), Nama_Lengkap: (i % 2 ? W : L)[n % 4] + ' ' + B[n % 6], Jenis_Kelamin: i % 2 ? 'P' : 'L', Tanggal_Lahir: (y - 12) + '-03-' + (10 + i), Kelas: k, Status_Aktif: 'Aktif', Updated_At: w }); } });
    DB.insert('Siswa', s); lengkapiKelas_();
    DB.all('Kelas').forEach(function (k) { if (+k.Tingkat < 7) DB.update('Kelas', k.ID_Kelas, { Unit_Kerja: 'SDIT' }); });
    DB.update('Pengaturan', 'NAMA_SEKOLAH', { Nilai: 'Sekolah Islam Terpadu Contoh' }); DB.update('Pengaturan', 'NPSN', { Nilai: '20299999' }); DB.update('Pengaturan', 'ALAMAT_SEKOLAH', { Nilai: 'Jl. Pendidikan No. 1, Bogor, Jawa Barat' });
    DB.insert('Unit', [['SDIT', 'SD'], ['SMPIT Kampus 1', 'SMP'], ['SMPIT Kampus 2', 'SMP'], ['Yayasan', '']].filter(function (u) { return !unitResmi_(u[0]); }).map(function (u) { return { ID_Unit: DB.idBaru('Unit'), Nama_Unit: u[0], Jenjang: u[1] }; }));
    DB.update('Pengaturan', 'TINGKAT_AKHIR', { Nilai: '6, 9' });
  });
  var P = DB.all('Pegawai'), v = [['Nama Guru', 'Mata Pelajaran', 'Kelas', 'Hari', 'Mulai', 'Selesai', 'Ruang', 'Wali Kelas']], G = P.filter(function (r) { return /^Guru/.test(r.Jabatan); }), H = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'], J = [['07:00', '08:20'], ['08:20', '09:40'], ['10:00', '11:20']];
  G.forEach(function (g, i) { var m = g.Jabatan.replace('Guru ', ''); [['7A', '7B'], ['8A', '8B'], ['9A', '9B']].forEach(function (k, x) { if (i > 4 && x) return; v.push([g.NIP, m, k[0], H[(i + x) % 5], J[(i + x) % 3][0], J[(i + x) % 3][1], '', '']); v.push([g.NIP, m, k[1], H[(i + x + 2) % 5], J[i % 3][0], J[i % 3][1], '', '']); }); });
  ['7A', '7B', '8A', '8B', '9A', '9B'].forEach(function (k, i) { v.push([G[i % G.length].NIP, '', k, '', '', '', '', 'Ya']); });
  aksiAjarImpor_({ nilai: v });
  var me = { email: 'contoh@contoh.sch.id' }; [['Guru', '', 'Mengajar'], ['Kepala Sekolah', 24], ['Wakil Kepala Sekolah', 12], ['Kesiswaan', 2, 'Tambahan'], ['Wali Kelas', 2, 'Tambahan']].forEach(function (x) { aksiJabatanSimpan_({ nama: x[0], jp: x[1], jenis: x[2] }, me); });
  aksiAjarList_().mapel.forEach(function (m, i) { if (!/PJOK/.test(m.nama)) aksiMapelJp_({ id: m.id, jp: [5, 6, 5, 4, 4][i] || 3, tingkat: i ? {} : { 9: 6 } }, me); });
  var J = {}; aksiJabatanList_().daftar.forEach(function (j) { J[j.nama] = j.id; });
  G.forEach(function (g, i) { var d = [{ jabatan: J.Guru, unit: '', jp: '' }]; if (i === 1) d.push({ jabatan: J.Kesiswaan, unit: '', jp: '' }); if (i === 2) d.push({ jabatan: J.Guru, unit: 'SDIT', jp: '4' }); if (i < 6) d.push({ jabatan: J['Wali Kelas'], unit: '', jp: '' }); aksiJabatanPegawai_({ id: g.ID_Pegawai, daftar: d }, me); });
}

function reset() { _PROP = null; _VERS = {}; _SS = null; _DB = {}; _PEND = {}; _UBAH = null; }
var simpan = null; S.simpan = function () { clearTimeout(simpan); simpan = setTimeout(function () { try { sessionStorage.setItem('mdsdemo', JSON.stringify([S.props, S.buku, window.AkunDemo])); } catch (e) { } }, 300); };
var lama = null; try { lama = JSON.parse(sessionStorage.getItem('mdsdemo')); } catch (e) { }
if (lama) { S.props = lama[0]; S.buku = lama[1]; window.AkunDemo = lama[2]; }
else { reset(); setupAppEnvironment(); reset(); isiDataContoh(); reset(); tambahContohSD(); reset(); cadanganOtomatis_(); window.AkunDemo = { nama: 'darurat', sandi: /Kata sandi    : (\w+)/.exec(catatan)[1] }; }
S.props.GOOGLE_CLIENT_ID = 'demo.apps.googleusercontent.com';
reset(); pastikanSkema_(); reset(); if (!DB.get('Akun_Yayasan', 'yayasan@contoh.sch.id')) kunci_(function () { DB.insert('Akun_Yayasan', [{ Email: 'yayasan@contoh.sch.id', Nama: 'Pengurus Yayasan', Data_Pribadi: '', Status: 'Aktif', Ditambahkan_Pada: sekarang_() }]); });
S.fetch = function (u) { var t = S.buku[S.props.SPREADSHEET_ID].tab.Pegawai.isi; return { getResponseCode: function () { return 200; }, getContentText: function () { return JSON.stringify({ aud: 'demo.apps.googleusercontent.com', iss: 'accounts.google.com', email: /demo-yayasan/.test(u) ? 'yayasan@contoh.sch.id' : t[3][t[0].indexOf('Email')], email_verified: 'true', exp: Date.now() / 1000 + 999 }); } }; };
window.ServerDemo = function (isi) { reset(); return doPost({ parameter: {}, postData: { contents: isi } }).getContent(); };
})();
