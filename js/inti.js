/* inti.js — klien API, penyimpanan data di browser, dan sesi.
   Prinsip: data lengkap diunduh sekali, lalu semua klik menu, cari, filter, dan buka detail bekerja dari memori. */
var VERSI = '1.18.1', GAS = (window.APP_CONFIG && window.APP_CONFIG.GAS_URL || '').trim(), DEMO = !GAS;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function E(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function tunda(fn, ms) { var t; return function () { var a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
var Simpan = {
  ambil: function (k) { try { return JSON.parse(sessionStorage.getItem('mds_' + k)); } catch (e) { return null; } },
  taruh: function (k, v) { try { sessionStorage.setItem('mds_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  buang: function () { try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf('mds_') === 0) sessionStorage.removeItem(k); }); } catch (e) { } }
};
function Galat(kode, pesan, fields) { this.code = kode || 'SERVER'; this.message = pesan || 'Terjadi kesalahan.'; this.fields = fields || null; }
Galat.prototype = Object.create(Error.prototype);

/* ---------- Bilah progres tipis di atas layar ---------- */
var nMuat = 0;
function muat(d) { nMuat = Math.max(0, nMuat + d); $('#muat').hidden = !nMuat; }

/* ---------- Klien API ---------- */
var BACA = /^(batch|auth\.(config|boot)|sso\.info|data\.versi|foto\.ambil|logo\.ambil|dokumen\.ambil|\w+\.(list|data))$/;
var API = {
  token: '', antreanTulis: Promise.resolve(),
  panggil: function (aksi, payload, o) {
    o = o || {};
    var self = this, req = { action: aksi, token: this.token, payload: Object.assign({}, payload) }, tokenKirim = this.token;
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) muat(1);
    return this._kirim(req, 0, o.batasMs).then(function (r) {
      if (!o.diam) muat(-1);
      if (tokenKirim === self.token && r.tokenBaru) Sesi.gantiToken(r.tokenBaru);
      if (!r.ok) {
        var g = r.error || {};
        if (g.code === 'AUTH_REQUIRED' && tokenKirim === self.token) Sesi.berakhir(g.message);
        throw new Galat(g.code, g.message, g.fields);
      }
      return r;
    }, function (e) { if (!o.diam) muat(-1); throw e; });
  },
  _kirim: function (req, coba, lama) {
    var self = this, bolehUlang = BACA.test(req.action);
    if (DEMO) return jeda(90).then(function () { return JSON.parse(window.ServerDemo(JSON.stringify(req))); });
    var ctl = new AbortController(), batas = setTimeout(function () { ctl.abort(); }, lama || 60000);
    return fetch(GAS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctl.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (r) {
        clearTimeout(batas);
        if (!r.ok && r.error && r.error.code === 'SERVER_BUSY' && coba < 3) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, coba + 1, lama); });
        return r;
      }, function (e) {
        clearTimeout(batas);
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, coba + 1, lama); });
        throw new Galat('JARINGAN', bolehUlang ? 'Tidak dapat terhubung ke server. Periksa koneksi internet.' : 'Tidak ada konfirmasi dari server. Periksa koneksi, lalu cek apakah perubahan sudah tersimpan.');
      });
  },
  /* TULIS berjalan berurutan, dan tidak pernah diulang otomatis saat jaringan putus */
  tulis: function (aksi, payload, o) {
    var self = this, jalan = function () { return self.panggil(aksi, typeof payload === 'function' ? payload() : payload, o); };
    var p = this.antreanTulis.then(jalan, jalan); this.antreanTulis = p.catch(function () { }); return p;
  }
};

/* ---------- Penyimpanan data ---------- */
var Data = {
  c: {}, jalan: {}, NAMA: ['dash', 'siswa', 'pegawai', 'kelas', 'riwayat', 'log', 'app', 'admin'], tCek: 0, epoch: 0, gagal: {},
  aksi: function (k) { return k === 'dash' || k === 'saya' ? k + '.data' : k + '.list'; },
  punya: function (daftar) { return daftar.every(function (k) { return Data.c[k]; }); },
  isi: function (k, d, ver) {
    if (d && d.head) { d.obj = d.rows.map(function (r) { var o = {}; d.head.forEach(function (h, i) { o[h] = r[i]; }); return o; }); d.head2 = d.head; if (k === 'siswa' || k === 'pegawai') { d.id = {}; d.obj.forEach(function (o) { d.id[o[d.head[0]]] = o; }); } }
    this.c[k] = { d: d, ver: ver, basi: false };
  },
  /* Ambil beberapa data sekaligus dalam SATU panggilan; permintaan yang sama menumpang */
  ambil: function (daftar, diam) {
    if (daftar.length > 15) return Promise.all([this.ambil(daftar.slice(0, 15), diam), this.ambil(daftar.slice(15), diam)]);      // server menerima maksimal 15 per panggilan
    var self = this, perlu = daftar.filter(function (k) { return !self.jalan[k]; }), ep = this.epoch;
    if (perlu.length) {
      var p = API.panggil('batch', { calls: perlu.map(function (k) { return { action: self.aksi(k) }; }) }, { diam: diam }).then(function (r) {
        perlu.forEach(function (k) { delete self.jalan[k]; });
        if (ep !== self.epoch) { return self.ambil(perlu, true); }         // ada TULIS di tengah jalan: hasil ini sudah usang
        r.data.forEach(function (x, i) {
          var k = perlu[i]; delete self.gagal[k]; if (x.ok) return self.isi(k, x.data, x.ver);
          if (x.error.code === 'AUTH_REQUIRED') Sesi.berakhir(x.error.message);
          self.gagal[k] = /hanya aksi baca/i.test(x.error.message) ? new Galat('LAMA', 'Backend masih versi lama. Tempel semua berkas .gs terbaru di Apps Script, lalu Deploy sebagai Versi baru.') : new Galat(x.error.code, x.error.message);
        });
        self.simpanSesi();
        Router.dataBerubah(perlu);
      }, function (e) { perlu.forEach(function (k) { delete self.jalan[k]; }); throw e; });
      perlu.forEach(function (k) { self.jalan[k] = p; });
    }
    return Promise.all(daftar.map(function (k) { return self.jalan[k]; })).then(function () { daftar.forEach(function (k) { if (self.gagal[k] && !self.c[k]) throw self.gagal[k]; }); });       // satu data gagal tidak menggagalkan halaman lain
  },
  /* Cek ringan: bandingkan versi, unduh hanya yang berubah */
  segarkan: function (paksa) {
    var self = this; if (!API.token || (!paksa && Date.now() - this.tCek < 30000)) return Promise.resolve();
    this.tCek = Date.now(); var ep = this.epoch;
    return API.panggil('data.versi', {}, { diam: true }).then(function (r) {
      if (ep !== self.epoch) return;
      var beda = Object.keys(self.c).filter(function (k) { return self.c[k].basi || self.c[k].ver !== r.data[k]; });
      if (beda.length) return self.ambil(beda, true);
    }).catch(function () { });
  },
  prefetch: function () { var self = this, k = this.NAMA.filter(function (k) { return !self.c[k] && !self.jalan[k]; }); if (k.length) this.ambil(k, true).catch(function () { }); },
  /* Setelah TULIS: yang sudah ditambal lokal ikut naik versi, sisanya ditandai basi lalu disegarkan di latar */
  setelahTulis: function (r, ditambal) {
    var self = this, v = r.versi; this.epoch++; if (!v) return;
    Object.keys(this.c).forEach(function (k) {
      var x = self.c[k]; if (v.a[k] === v.b[k] && x.ver === v.b[k]) return;
      if (ditambal.indexOf(k) >= 0 && x.ver === v.a[k]) x.ver = v.b[k]; else x.basi = true;
    });
    this.simpanSesi(); this.segarkanSebentarLagi();
  },
  segarkanSebentarLagi: tunda(function () { Data.segarkan(true); }, 150),
  tambahBaris: function (k, baris) {               // baris terbaru di atas
    var x = this.c[k]; if (!x || !baris || !baris.length) return; var d = x.d;
    baris.forEach(function (r) { var o = {}; d.head.forEach(function (h, i) { o[h] = r[i]; }); d.rows.unshift(r); d.obj.unshift(o); }); d.total += baris.length;
  },
  tambahOrang: function (k, rec) { var x = this.c[k]; if (!x) return; var o = Object.assign({}, rec); x.d.head.forEach(function (h) { if (o[h] === undefined) o[h] = ''; }); x.d.obj.push(o); x.d.id[o[x.d.head[0]]] = o; x.d.rows.push(x.d.head.map(function (h) { return o[h]; })); },
  ubahOrang: function (k, rec) {
    var x = this.c[k]; if (!x) return; var o = x.d.id[rec[x.d.head[0]]]; if (!o) return;
    Object.assign(o, rec); var i = x.d.obj.indexOf(o); x.d.rows[i] = x.d.head.map(function (h) { return o[h] || ''; });
  },
  simpanSesi: tunda(function () {
    if (!API.token) return;
    Data.NAMA.slice().sort(function (a, b) { return (b === 'siswa' || b === 'pegawai') - (a === 'siswa' || a === 'pegawai'); }).forEach(function (k) { var x = Data.c[k]; if (x) { var d = x.d; if (d.head) d = { head: d.head, rows: d.rows, total: d.total }; Simpan.taruh('d_' + k, { d: d, ver: x.basi ? '' : x.ver }); } });
  }, 1200),
  pulihkan: function () { this.NAMA.forEach(function (k) { var x = Simpan.ambil('d_' + k); if (x) Data.isi(k, x.d, x.ver); }); },
  kosongkan: function () { this.c = {}; Bio.c = {}; Foto.c = {}; Draf = {}; this.jalan = {}; this.gagal = {}; this.epoch++; this.tCek = 0; }
};
/* Jalan pintas baca */
/* Siswa = belum keluar; Alumni = sudah punya Jenis_Keluar. Keduanya satu tabel */
function siswaSemua() { return Data.c.siswa ? Data.c.siswa.d.obj.filter(function (s) { return !s.Jenis_Keluar; }) : []; }
function alumniSemua() { return Data.c.siswa ? Data.c.siswa.d.obj.filter(function (s) { return s.Jenis_Keluar; }) : []; }
function guru() { return !!Sesi.boot && Sesi.boot.me.peran === 'guru'; }
/* Akun yayasan hanya melihat. Penolakan yang sebenarnya ada di server; ini hanya merapikan tampilan */
function yayasan() { return !!Sesi.boot && Sesi.boot.me.peran === 'yayasan'; }
var AKSI_YAYASAN = ['lihat', 'tutup', 'tema', 'keluar', 'sisi', 'hal', 'cobaLagi', 'unduhDaftar', 'unduhAlumni', 'unduhLap', 'lapJenis', 'lapReset', 'pilihAngkatan', 'alumniReset', 'dashKelas', 'dashUnit', 'jpSaring', 'jpUnduh', 'jpTab', 'unduhDok', 'profilUlang', 'ssoLanjut', 'ssoGanti', 'ssoBatal'];
function bolehAksi(a) { return !yayasan() || AKSI_YAYASAN.indexOf(a) >= 0; }
function pegawaiSemua() { return Data.c.pegawai ? Data.c.pegawai.d.obj : []; }
function orang(t, id) { if (guru()) return Data.c.saya && Data.c.saya.d.rec; var x = Data.c[t.toLowerCase()]; return x && x.d.id && x.d.id[id]; }

/* ---------- Sesi: token hanya di sessionStorage, hilang saat tab ditutup ---------- */
var Sesi = {
  boot: null,
  peran: function () { Data.NAMA = guru() ? ['saya', 'jadwalku'] : yayasan() ? ['dash', 'siswa', 'pegawai', 'kelas', 'riwayat', 'biodata', 'unit', 'ajar', 'jabatan'] : ['dash', 'siswa', 'pegawai', 'kelas', 'riwayat', 'log', 'app', 'admin', 'yayasan', 'biodata', 'isian', 'cadangan', 'unit', 'ajar', 'jabatan']; },
  gantiToken: function (t) { API.token = t; Simpan.taruh('token', t); },
  terapkan: function (b) { this.boot = b; this.peran(); Simpan.taruh('boot', b); Kepala.segar(); },
  /* Setelah F5 tampilan memakai data tersimpan; identitas sekolah yang mungkin baru diubah admin lain menyusul di latar */
  perbarui: function () { var self = this; API.panggil('auth.boot', {}, { diam: true }).then(function (r) { if (self.boot && JSON.stringify(r.data) !== JSON.stringify(self.boot)) self.terapkan(r.data); }, function () { }); },
  pulihkan: function () { var t = Simpan.ambil('token'), b = Simpan.ambil('boot'); if (!t || !b) return false; API.token = t; this.boot = b; this.peran(); Data.pulihkan(); return true; },
  /* Login + kerangka + dashboard = satu panggilan */
  masuk: function (aksi, payload) {
    var self = this; Data.kosongkan(); Simpan.buang(); API.token = '';
    return API.panggil(aksi, payload, { sesudah: [['auth.boot', {}], ['dash.data', {}], ['saya.data', {}], ['jadwalku.list', {}]] }).then(function (r) {
      self.gantiToken(r.data.token);
      var b = r.sesudah && r.sesudah[0], d = r.sesudah && r.sesudah[1];
      if (!b || !b.ok) throw new Galat('SERVER', 'Gagal memuat data awal.');
      self.terapkan(b.data); var y = r.sesudah[2]; if (d && d.ok) Data.isi('dash', d.data, d.ver); if (y && y.ok) Data.isi('saya', y.data, y.ver); y = r.sesudah[3]; if (y && y.ok) Data.isi('jadwalku', y.data, y.ver); Data.tCek = Date.now();
    });
  },
  hapus: function () { API.token = ''; this.boot = null; Data.kosongkan(); Simpan.buang(); },
  berakhir: function (pesan) { if (!this.boot) return; this.hapus(); tutupLapis(true); layarMasuk(pesan); }
};

/* ---------- Format ---------- */
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function angka(n) { return String(n || 0).replace(/\B(?=(\d{3})+$)/g, '.'); }
var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tgl(s) { return s ? +s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4) : ''; }
function tglJam(s) { return s ? tgl(s) + ', ' + s.slice(11, 16) : ''; }
function kiniWIB() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19).replace('T', ' '); }
function lalu(s) {
  var m = Math.round((Date.now() - new Date(s.replace(' ', 'T') + '+07:00')) / 6e4);
  return m < 1 ? 'Baru saja' : m < 60 ? m + ' menit lalu' : m < 1440 ? Math.floor(m / 60) + ' jam lalu' : m < 10080 ? Math.floor(m / 1440) + ' hari lalu' : tgl(s);
}
/* Sama dengan aturan di server (Kelas.gs, Data.gs); server tetap menjadi penentu akhir */
var ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];
function tingkatDari(n) { var m = /^\s*(\d{1,2})/.exec(n || ''); if (m) return +m[1]; m = /^\s*([IVX]+)(?![A-Za-z])/.exec(n || ''); return m ? Math.max(0, ROMAWI.indexOf(m[1])) : 0; }
function kelasNaik(n) { var t = tingkatDari(n); return /^\s*\d/.test(n) ? n.replace(/\d{1,2}/, t + 1) : n.replace(/[IVX]+/, ROMAWI[t + 1] || ''); }
function tahunNaik(t, n) { var a = +t.slice(0, 4) + (n || 1); return a + '/' + (a + 1); }
function validasi(o) {
  var g = {};
  Object.keys(o).forEach(function (k) {
    var v = o[k], x = /^B-/.test(k) && v && Bio.def(k);
    if (x) { if (x.jenis === 'Angka' && !/^\d{1,30}$/.test(v)) g[k] = 'Hanya angka, maksimal 30 digit.'; if (x.jenis === 'Teks' && v.length > 300) g[k] = 'Maksimal 300 karakter.'; }
    if (k === 'Nama_Lengkap' && (v.length < 3 || v.length > 100)) g[k] = 'Nama wajib diisi, 3–100 karakter.';
    if (k === 'Tanggal_Lahir' && v && (v < '1900-01-01' || v > kiniWIB().slice(0, 10))) g[k] = 'Tanggal tidak valid atau melebihi hari ini.';
    if ((k === 'No_HP' || k === 'No_HP_Wali') && v && !/^(?=\d{10,13}$)(08|628)/.test(v)) g[k] = 'Nomor HP harus 10–13 digit angka dan diawali 08 atau 628.';
    if (k === 'Email' && v && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(v)) g[k] = 'Format email tidak valid.';
    if (k === 'NIP' && v && !/^\d{3,20}$/.test(v)) g[k] = 'NIP harus 3–20 digit angka.';
    if (k === 'NIS' && v && !/^[0-9A-Za-z.\/-]{1,20}$/.test(v)) g[k] = 'NIS maksimal 20 karakter, tanpa spasi.';
    if ((k === 'NIK' || k === 'No_KK' || k === 'NUPTK') && v && !/^\d{16}$/.test(v)) g[k] = 'Harus 16 digit angka. Sekarang ' + v.length + '.';
    if (k === 'TMT_Tugas' && v && (v < '1900-01-01' || v > kiniWIB().slice(0, 10))) g[k] = 'Tanggal tidak valid atau melebihi hari ini.';
    if (k === 'Tahun_Lulus' && v && !(/^\d{4}$/.test(v) && +v >= 1950 && +v <= +kiniWIB().slice(0, 4))) g[k] = 'Isi tahun, contoh 2012.';
    if (k === 'Alamat' && v.length > 500) g[k] = 'Maksimal 500 karakter.';
  });
  return g;
}
