/* halaman.js — dashboard, siswa, pegawai, detail & edit, laporan, log. */
HST.siswa = { q: '', kelas: '', status: '', hal: 1 }; HST.pegawai = { q: '', unit: '', status: '', hal: 1 };
HST.lap = { jenis: 'Siswa', dari: '', sampai: '', grup: '', status: '', hal: 1 }; HST.log = { dari: '', sampai: '', tabel: '', q: '', hal: 1 };
var LABEL = { Nama_Lengkap: 'Nama Lengkap', Jenis_Kelamin: 'Jenis Kelamin', Tempat_Lahir: 'Tempat Lahir', Tanggal_Lahir: 'Tanggal Lahir', No_HP_Wali: 'No. HP Wali', No_HP: 'No. HP', Email: 'Email', Alamat: 'Alamat' };
function sinkronTeks(s) { return s ? tglJam(s.waktu) + ' WIB' : 'Belum pernah'; }

/* ---------- Dashboard ---------- */
Hal.dashboard = {
  judul: 'Dashboard', data: ['dash'],
  render: function () {
    var d = Data.c.dash.d, s = d.siswa, p = d.pegawai, y = d.sinkron, hari = y && y.waktu.slice(0, 10) === kiniWIB().slice(0, 10);
    var ang = function (n) { return n ? '+' + angka(n) + ' data baru bulan ini' : 'Tidak ada data baru bulan ini'; };
    var kecil = function (i, l, n, k, c) { return '<div class="kartu mini"><span class="bul ' + c + '">' + ik(i) + '</span><div><small>' + l + '</small><b>' + angka(n) + '</b></div><em>' + k + '</em></div>'; };
    return '<section class="spanduk"><div><h1>Master Data Sekolah</h1><p>' + (Sesi.boot.sekolah && Sesi.boot.sekolah !== 'Sekolah Saya' ? '<b>' + E(Sesi.boot.sekolah) + '</b> · ' : '') + 'Sumber tunggal data identitas siswa dan pegawai untuk seluruh aplikasi sekolah.</p></div><div class="tbs"><button class="tb utama" data-a="sinkron">' + ik('sinkron') + 'Sinkronisasi Sekarang</button><a class="tb kaca" href="#/laporan">' + ik('unduh') + 'Unduh Laporan</a></div></section>' +
      '<div class="tiga"><div class="kpi k1"><div><small>Total Siswa Aktif</small><b>' + angka(s.aktif) + '</b><em>' + ang(s.baru) + '</em></div>' + donat(s.aktif, s.total, 64, 9, '', '#fff', 'rgba(255,255,255,.25)') + '</div><div class="kpi k2"><div><small>Total Pegawai Aktif</small><b>' + angka(p.aktif) + '</b><em>' + ang(p.baru) + '</em></div>' + donat(p.aktif, p.total, 64, 9, '', '#fff', 'rgba(255,255,255,.25)') + '</div><div class="kpi k3"><div><small>Sinkronisasi Terakhir</small><b class="tk">' + (y ? (hari ? 'Hari ini, ' + y.waktu.slice(11, 16) : tglJam(y.waktu)) : 'Belum ada') + '</b><em>' + (y ? 'Oleh ' + E(y.app) : 'Daftarkan aplikasi konsumen dulu') + '</em></div>' + ik('sinkron', 'besar') + '</div></div>' +
      '<div class="dgr"><div class="kartu"><div class="kj"><div><h2>Tren Data Masuk per Bulan</h2><p>Jumlah kolom yang diperbarui dan data baru, 12 bulan terakhir</p></div></div><div data-g="tren" data-t="370"></div></div><div class="kol"><div class="kartu"><div class="kj"><h2>Siswa per Kelas</h2><p>Siswa aktif per tingkat</p></div><div data-g="tingkat" data-t="170"></div></div><div class="kartu">' + kartuDonat('Status Siswa', s.aktif, s.total) + '</div></div></div>' +
      '<div class="kartu"><div class="kj"><div><h2>Perubahan Terakhir</h2><p>Jejak audit pembaruan data oleh administrator</p></div><a class="tl" href="#/log">Lihat Semua</a></div>' + (d.terakhir.length ? '<ul class="akt">' + d.terakhir.map(function (x) { return '<li><a href="#/' + x.tabel.toLowerCase() + '/' + E(x.id) + '">' + avatar(x.nama) + '<div><b>' + E(x.nama) + '</b> <small>(' + E(x.id) + (x.ket ? ' • ' + E(x.ket) : '') + ')</small><p>' + (x.kolom[0] === '(Data baru)' ? 'Data baru ditambahkan' : 'Mengubah <strong>' + x.kolom.map(E).join('</strong>, <strong>') + '</strong>') + '</p></div><span class="chip ' + (x.tabel === 'Siswa' ? 'hijau' : 'ungu') + '">' + x.tabel + '</span><time>' + lalu(x.waktu) + '</time></a></li>'; }).join('') + '</ul>' : '<div class="kosong"><p>Belum ada perubahan tercatat.</p></div>') + '</div>' +
      '<div class="empat">' + kecil('siswa', 'Total Siswa', s.total, angka(s.total - s.aktif) + ' nonaktif', 'c1') + kecil('pegawai', 'Total Pegawai', p.total, angka(p.total - p.aktif) + ' nonaktif', 'c2') + kecil('pintu', 'Total Kelas', d.kelas, E(Sesi.boot.tahun), 'c3') + kecil('gedung', 'Total Unit Kerja', Object.keys(d.unit).length, '', 'c4') + '</div>';
  }
};
Grafik.tren = function (w, t) { return gGaris(Data.c.dash.d.tren.map(function (x) { return [BLN[+x[0].slice(5) - 1], x[1]]; }), w, t); };
Grafik.tingkat = function (w, t) { var o = {}; Data.c.dash.d.perKelas.forEach(function (k) { o[k[3]] = (o[k[3]] || 0) + k[1]; }); return gBatang(Object.keys(o).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return [k ? 'Kelas ' + k : 'Lainnya', o[k]]; }), w, t, ['var(--utama)', 'var(--teal)', 'var(--cyan)']); };
Aksi.sinkron = function (b) {
  toast('Membaca ulang data dari Google Sheets…', 'proses');
  sibuk(b, API.tulis('sistem.sinkron').then(function (r) {
    Data.setelahTulis(r, []); return Data.segarkan(true).then(function () { toast(r.data.dilengkapi || r.data.kelas ? r.data.dilengkapi + ' baris dilengkapi, ' + r.data.kelas + ' kelas baru didaftarkan' : 'Data sudah sama dengan Google Sheets'); });
  }).catch(gagal));
};

/* ---------- Daftar siswa & pegawai ---------- */
function aksiBaris(t, id, n) { return '<div class="ak"><button class="ib" data-a="lihat" data-t="' + t + '" data-id="' + E(id) + '" aria-label="Lihat ' + E(n) + '">' + ik('mata') + '</button><a class="ib" href="#/' + t.toLowerCase() + '/' + E(id) + '" aria-label="Edit ' + E(n) + '">' + ik('pensil') + '</a></div>'; }
function barisBuka(t, id) { return 'data-a="lihat" data-t="' + t + '" data-id="' + E(id) + '" tabindex="0"'; }
function siswaTersaring() { var s = HST.siswa; return saring(siswaSemua(), s, ['Nama_Lengkap', 'NISN', 'ID_Siswa']).filter(function (r) { return (!s.kelas || r.Kelas === s.kelas) && (!s.status || r.Status_Aktif === s.status); }); }
function pegawaiTersaring() { var s = HST.pegawai; return saring(pegawaiSemua(), s, ['Nama_Lengkap', 'NIP', 'ID_Pegawai']).filter(function (r) { return (!s.unit || r.Unit_Kerja === s.unit) && (!s.status || r.Status_Kerja === s.status); }); }
var TB_UNDUH = '<button class="tb" data-a="unduhDaftar" data-j="xlsx">' + ik('excel', 'ij') + 'Unduh Excel</button><button class="tb" data-a="unduhDaftar" data-j="pdf">' + ik('pdf', 'mr') + 'Unduh PDF</button>';
var KOSONG_DB = 'Belum ada data. Impor dari spreadsheet lama lewat menu Pengaturan.';
Hal.siswa = {
  judul: 'Daftar Siswa', data: ['siswa'],
  render: function () {
    return kepala('Daftar Siswa', 'Kelola data identitas siswa sebagai sumber tunggal aplikasi sekolah.') + '<div class="kartu flt f3">' + cariKotak('siswa.q', 'Cari nama atau NISN...') + pilihKotak('siswa.kelas', kelasDipakai(), 'Semua Kelas') + pilihKotak('siswa.status', ['Aktif', 'Nonaktif'], 'Semua Status') + '</div><div class="aksi"><a class="tb" href="#/reposisi">' + ik('reposisi') + 'Reposisi</a><button class="tb" data-a="imporSiswa">' + ik('unggah') + 'Impor Siswa</button>' + TB_UNDUH + '</div><div class="kartu rapat" id="tbl"></div>';
  },
  segar: function () {
    $('#tbl').innerHTML = tabel([['NISN', function (r) { return '<span class="sb">' + E(r.NISN) + '</span>'; }], ['Nama Lengkap', function (r) { return '<b class="nm">' + E(r.Nama_Lengkap) + '</b>'; }, 'ut'], ['Kelas', function (r) { return E(r.Kelas) || '–'; }], ['Status', function (r) { return chip(r.Status_Aktif); }], ['Aksi', function (r) { return aksiBaris('Siswa', r.ID_Siswa, r.Nama_Lengkap); }, 'kn']], siswaTersaring(), { st: HST.siswa, id: 'siswa', nama: 'siswa', klik: function (r) { return barisBuka('Siswa', r.ID_Siswa); }, kosong: siswaSemua().length ? 'Data siswa tidak ditemukan' : 'Belum ada siswa', bantu: siswaSemua().length ? '' : 'Klik Impor Siswa untuk memasukkan data lewat template Excel.' });
  }
};
Hal.pegawai = {
  judul: 'Daftar Pegawai', data: ['pegawai'],
  render: function () {
    return kepala('Daftar Pegawai', 'Kelola data induk pegawai, guru, dan tenaga kependidikan sekolah.') + '<div class="kartu flt f3">' + cariKotak('pegawai.q', 'Cari nama atau NIP...') + pilihKotak('pegawai.unit', unitDipakai(), 'Semua Unit Kerja') + pilihKotak('pegawai.status', ['Aktif', 'Nonaktif'], 'Semua Status') + '</div><div class="aksi">' + TB_UNDUH + '</div><div class="kartu rapat" id="tbl"></div>';
  },
  segar: function () {
    $('#tbl').innerHTML = tabel([['NIP', function (r) { return '<span class="sb">' + E(r.NIP) + '</span>'; }], ['Nama Lengkap', function (r) { return '<b class="nm">' + E(r.Nama_Lengkap) + '</b>'; }, 'ut'], ['Jabatan', function (r) { return E(r.Jabatan) || '–'; }], ['Unit Kerja', function (r) { return E(r.Unit_Kerja) || '–'; }], ['Status', function (r) { return chip(r.Status_Kerja); }], ['Aksi', function (r) { return aksiBaris('Pegawai', r.ID_Pegawai, r.Nama_Lengkap); }, 'kn']], pegawaiTersaring(), { st: HST.pegawai, id: 'pegawai', nama: 'pegawai', klik: function (r) { return barisBuka('Pegawai', r.ID_Pegawai); }, kosong: pegawaiSemua().length ? 'Data pegawai tidak ditemukan' : 'Belum ada pegawai', bantu: pegawaiSemua().length ? '' : KOSONG_DB });
  }
};
/* Unduh mengikuti filter yang sedang aktif */
function unduhData(jenis, rows, format, ket) {
  if (!rows.length) return toast('Tidak ada data untuk diunduh.', 'galat');
  var semua = Data.c[jenis.toLowerCase()].d.head.filter(function (k) { return k !== 'Foto_URL'; }), pdf = format === 'pdf';
  var k = pdf ? (jenis === 'Siswa' ? ['ID_Siswa', 'NISN', 'Nama_Lengkap', 'Jenis_Kelamin', 'Kelas', 'No_HP_Wali', 'Status_Aktif', 'Updated_At'] : ['ID_Pegawai', 'NIP', 'Nama_Lengkap', 'Jabatan', 'Unit_Kerja', 'No_HP', 'Status_Kerja', 'Updated_At']) : semua;
  var isi = rows.map(function (r) { return k.map(function (h) { return r[h] || ''; }); }), nama = 'Data ' + jenis + ' ' + kiniWIB().slice(0, 10);
  if (pdf) Ekspor.unduh(Ekspor.pdf('Data ' + jenis + ' - ' + Sesi.boot.sekolah, angka(rows.length) + ' data' + (ket ? ' (' + ket + ')' : '') + '. Diunduh ' + tglJam(kiniWIB()) + ' WIB', k.map(function (h) { return h === 'Updated_At' ? 'Diperbarui' : h.replace(/_/g, ' '); }), isi), nama + '.pdf');
  else Ekspor.unduh(Ekspor.xlsx(jenis, k, isi), nama + '.xlsx');
  toast(angka(rows.length) + ' data diunduh');
}
Aksi.unduhDaftar = function (b) { var s = Router.kini.id === 'siswa', h = HST[Router.kini.id]; unduhData(s ? 'Siswa' : 'Pegawai', s ? siswaTersaring() : pegawaiTersaring(), b.dataset.j, [h.kelas && 'Kelas ' + h.kelas, h.unit, h.status, h.q && 'cari: ' + h.q].filter(Boolean).join(', ')); };

/* ---------- Panel detail ---------- */
var Foto = {
  c: {},
  pasang: function (t, id, el) {
    var r = orang(t, id), u = r && r.Foto_URL; if (!u || !el) return; var self = this;
    var isi = function (d) { if (d && document.contains(el)) { el.style.backgroundImage = 'url("' + d + '")'; el.classList.add('ada'); } };
    if (this.c[u]) return isi(this.c[u]);
    API.panggil('foto.ambil', { tabel: t, id: id }, { diam: true }).then(function (x) { if (/^data:image\/(jpeg|png);base64,/.test(x.data.data)) { self.c[u] = x.data.data; isi(x.data.data); } }).catch(function () { });
  }
};
Aksi.lihat = function (b) {
  var t = b.dataset.t, r = orang(t, b.dataset.id), s = t === 'Siswa'; if (!r) return;
  var B = function (l, v, k) { return '<div><dt>' + (k ? ik('gembok') : '') + l + '</dt><dd>' + (E(v) || '–') + '</dd></div>'; }, id = s ? r.ID_Siswa : r.ID_Pegawai;
  var d = buka(kepalaDialog('Detail ' + t) + '<div class="di"><div class="pf">' + avatar(r.Nama_Lengkap, 'gd') + '<b>' + E(r.Nama_Lengkap) + '</b><small>' + E(id) + '</small>' + chip(s ? r.Status_Aktif : r.Status_Kerja) + '</div><dl class="dl">' + (s ? B('NISN', r.NISN, 1) + B('Kelas', r.Kelas, 1) + B('Jenis Kelamin', { L: 'Laki-laki', P: 'Perempuan' }[r.Jenis_Kelamin]) + B('Tempat, tanggal lahir', [r.Tempat_Lahir, tgl(r.Tanggal_Lahir)].filter(Boolean).join(', ')) + B('No. HP Wali', r.No_HP_Wali) + B('Email', r.Email) + B('Alamat', r.Alamat) : B('NIP', r.NIP, 1) + B('Jabatan', r.Jabatan, 1) + B('Unit Kerja', r.Unit_Kerja, 1) + B('No. HP', r.No_HP) + B('Email', r.Email)) + B('Terakhir diperbarui', tglJam(r.Updated_At)) + '</dl></div><footer class="df">' + (s && r.Status_Aktif === 'Aktif' ? '<button class="tb" data-a="pindah" data-id="' + E(id) + '">' + ik('reposisi') + 'Reposisi</button>' : '') + '<a class="tb utama" href="#/' + t.toLowerCase() + '/' + E(id) + '">' + ik('pensil') + 'Edit Identitas</a></footer>', 'panel');
  Foto.pasang(t, id, $('.av', d));
};

/* ---------- Detail & edit identitas ---------- */
var Draf = {};
function halDetail(t) {
  var s = t === 'Siswa', kc = t.toLowerCase();
  return {
    judul: 'Detail & Edit ' + t, data: s ? ['siswa', 'kelas'] : [kc],
    sedangIsi: function () { var f = $('#fid'); return f && f.dataset.kotor === '1'; },
    render: function (id) {
      var r = orang(t, id); if (!r) return '<div class="kartu kosong">' + ik('cari') + '<b>Data ' + E(id) + ' tidak ditemukan</b><a class="tb" href="#/' + kc + '">Kembali ke daftar</a></div>';
      var dr = Draf[id] || {}, nilai = function (k) { return dr.isi && dr.isi[k] !== undefined ? dr.isi[k] : r[k] || ''; };
      var F = function (k, attr, penuh) {
        var g = dr.galat && dr.galat[k], a = 'id="f_' + k + '" name="' + k + '" aria-describedby="g_' + k + '"' + (g ? ' aria-invalid="true"' : '') + ' ' + (attr || '');
        return '<div class="fd' + (penuh ? ' pn' : '') + '"><label for="f_' + k + '">' + LABEL[k] + '</label><div class="ip">' + (k === 'Jenis_Kelamin' ? '<select ' + a + '>' + opsi([['', 'Belum diisi'], ['L', 'Laki-laki (L)'], ['P', 'Perempuan (P)']], nilai(k)) + '</select>' : k === 'Alamat' ? '<textarea rows="2" ' + a + '>' + E(nilai(k)) + '</textarea>' : '<input value="' + E(nilai(k)) + '" ' + a + '>') + ik('pensil') + '</div><p class="gl" id="g_' + k + '">' + E(g) + '</p></div>';
      };
      var K = function (l, v, tb) { return '<div class="fd"><label>' + l + '</label><div class="ip kc"><output>' + (E(v) || '–') + '</output>' + ik('gembok') + '</div>' + (tb || '') + '</div>'; };
      var riw = s && Data.c.riwayat ? Data.c.riwayat.d.obj.filter(function (x) { return x.ID_Siswa === id; }) : [];
      return '<nav class="remah"><a href="#/' + kc + '">Daftar ' + t + '</a>' + ik('kanan') + '<span>Detail & Edit Identitas</span></nav>' + kepala('Detail & Edit Identitas ' + t, 'Terakhir diperbarui ' + (tglJam(r.Updated_At) || '–') + ' WIB') +
        '<form id="fid" data-s="simpanId" data-t="' + t + '" data-id="' + E(id) + '" novalidate><div class="det"><div class="kartu ft">' + avatar(r.Nama_Lengkap, 'xl') + '<b>' + E(r.Nama_Lengkap) + '</b><small>ID ' + t + ': ' + E(id) + '</small><label class="jt" id="jatuh"><input type="file" accept="image/jpeg,image/png" id="fFoto">' + ik('unggah') + '<b>Seret foto JPG/PNG maks. 2 MB</b><span>atau klik untuk memilih berkas dari perangkat</span></label></div>' +
        '<div class="kol"><div class="kartu"><div class="kj gr"><div><h2>Data Identitas</h2><p>Kolom ini dapat diperbarui oleh administrator sekolah.</p></div><span class="chip ungu">' + ik('pensil') + 'Dapat Diubah</span></div><div class="fg">' + F('Nama_Lengkap', 'maxlength="100" required', 1) + (s ? F('Jenis_Kelamin') + F('Tempat_Lahir', 'maxlength="100"') + F('Tanggal_Lahir', 'type="date" max="' + kiniWIB().slice(0, 10) + '"') + F('Email', 'type="email"') + F('No_HP_Wali', 'inputmode="numeric" maxlength="13"', 1) + F('Alamat', 'maxlength="500"', 1) : F('Email', 'type="email"') + F('No_HP', 'inputmode="numeric" maxlength="13"')) + '</div></div>' +
        '<div class="kartu"><div class="kj gr"><div><h2>Data Sistem</h2><p>' + (s ? 'NISN dan status hanya-baca. Kelas diubah lewat Reposisi agar tercatat di riwayat.' : 'Kolom kunci dan kepegawaian bersifat hanya-baca.') + '</p></div><span class="chip abu">' + ik('gembok') + 'Hanya-Baca</span></div><div class="fg t3">' + (s ? K('NISN', r.NISN) + K('Kelas', r.Kelas, r.Status_Aktif === 'Aktif' ? '<button type="button" class="tl" data-a="pindah" data-id="' + E(id) + '">' + ik('reposisi') + 'Pindahkan kelas</button>' : '') + K('Status Aktif', r.Status_Aktif) : K('NIP', r.NIP) + K('Jabatan', r.Jabatan) + K('Unit Kerja', r.Unit_Kerja) + K('Status Kerja', r.Status_Kerja)) + '</div></div>' +
        (riw.length ? '<div class="kartu"><div class="kj"><h2>Riwayat Kelas</h2></div><ul class="rw">' + riw.map(function (x) { return '<li><b>' + (E(x.Kelas_Asal) || '–') + ' → ' + E(x.Kelas_Tujuan) + '</b><span>' + E(x.Jenis) + ' · ' + E(x.Tahun_Ajaran) + (x.Catatan ? ' · ' + E(x.Catatan) : '') + '</span><time>' + tglJam(x.Waktu) + '</time></li>'; }).join('') + '</ul></div>' : '') +
        '</div></div><div class="lkt"><a class="tb polos" href="#/' + kc + '">Batal</a><button class="tb utama" type="submit">Simpan Perubahan</button></div></form>';
    },
    pasang: function (id) {
      var f = $('#fid'); if (!f) return; if (Draf[id]) f.dataset.kotor = '1';
      Foto.pasang(t, id, $('.ft .av'));
      f.addEventListener('input', function (e) { if (e.target.id === 'fFoto') return; f.dataset.kotor = '1'; if (e.target.getAttribute('aria-invalid')) cekIsian(e.target); });
      f.addEventListener('focusout', function (e) { if (e.target.name) cekIsian(e.target); });
      $('#fFoto').addEventListener('change', function () { unggahFoto(t, id, this.files[0]); this.value = ''; });
      var j = $('#jatuh'); ['dragover', 'dragleave', 'drop'].forEach(function (ev) { j.addEventListener(ev, function (e) { e.preventDefault(); j.classList.toggle('atas2', ev === 'dragover'); if (ev === 'drop') unggahFoto(t, id, e.dataTransfer.files[0]); }); });
    }
  };
}
Hal['siswa-detail'] = halDetail('Siswa'); Hal['pegawai-detail'] = halDetail('Pegawai');
function cekIsian(el) { var o = {}; o[el.name] = el.value.trim(); var g = validasi(o)[el.name]; $('#g_' + el.name).textContent = g || ''; if (g) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); return !g; }

/* Simpan optimistis: layar berubah seketika, server menyusul, gagal = dikembalikan beserta isian terakhir */
Aksi.simpanId = function (f) {
  var t = f.dataset.t, id = f.dataset.id, kc = t.toLowerCase(), r = orang(t, id), ubah = {}, sah = true;
  $$('[name]', f).forEach(function (el) { var v = el.value.trim(); if (v !== (r[el.name] || '')) { ubah[el.name] = v; if (!cekIsian(el)) { if (sah) el.focus(); sah = false; } } });
  if (!sah) return toast('Periksa kembali isian yang ditandai.', 'galat');
  if (!Object.keys(ubah).length) { delete Draf[id]; f.dataset.kotor = ''; return toast('Tidak ada perubahan untuk disimpan'); }
  var lama = {}; Object.keys(ubah).forEach(function (k) { lama[k] = r[k] || ''; });
  var pk = Data.c[kc].d.head[0], tambal = function (o) { o[pk] = id; Data.ubahOrang(kc, o); };
  delete Draf[id]; tambal(Object.assign({}, ubah)); location.hash = '#/' + kc; toast('Menyimpan ' + (ubah.Nama_Lengkap || r.Nama_Lengkap) + '…', 'proses');
  API.tulis('data.simpan', function () { return { tabel: t, id: id, dasar: orang(t, id).Updated_At, ubah: ubah }; }, { diam: true }).then(function (x) {
    tambal(x.data.rec); Data.tambahBaris('log', x.data.log); Data.setelahTulis(x, [kc, 'log']); Router.dataBerubah([kc, 'log']); toast('Perubahan tersimpan');
  }, function (e) {
    if (!Sesi.boot) return; tambal(lama); Draf[id] = { isi: ubah, galat: e.fields }; if (Data.c[kc]) Data.c[kc].basi = true; Data.segarkan(true); Router.dataBerubah([kc]);
    toast(e.message, 'galat', ['Perbaiki', function () { var h = '#/' + kc + '/' + id; if (location.hash === h) Router.tampil(); else location.hash = h; }]);
  });
};
function unggahFoto(t, id, file) {
  if (!file) return; if (!/^image\/(jpeg|png)$/.test(file.type)) return toast('Foto harus JPG atau PNG.', 'galat'); if (file.size > 2 * 1024 * 1024) return toast('Ukuran foto maksimal 2 MB.', 'galat');
  createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (b) {
    var s = Math.min(b.width, b.height), u = Math.min(480, s), c = document.createElement('canvas'); c.width = c.height = u; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, u, u); x.drawImage(b, (b.width - s) / 2, (b.height - s) / 3, s, s, 0, 0, u, u);
    var d = c.toDataURL('image/jpeg', .85), av = $('.ft .av'), lama = av.style.backgroundImage; av.style.backgroundImage = 'url("' + d + '")'; av.classList.add('ada'); toast('Mengunggah foto…', 'proses');
    return API.tulis('foto.simpan', { tabel: t, id: id, data: d }, { diam: true }).then(function (r) { var k = t.toLowerCase(); Foto.c[r.data.rec.Foto_URL] = d; Data.ubahOrang(k, r.data.rec); Data.tambahBaris('log', r.data.log); Data.setelahTulis(r, [k, 'log']); toast('Foto tersimpan'); }, function (e) { av.style.backgroundImage = lama; if (!lama) av.classList.remove('ada'); throw e; });
  }).catch(function (e) { toast(e.code ? e.message : 'Gambar tidak dapat dibaca.', 'galat'); });
}

/* ---------- Laporan ---------- */
function lapRows() { var s = HST.lap, S = s.jenis === 'Siswa', kg = S ? 'Kelas' : 'Unit_Kerja', ks = S ? 'Status_Aktif' : 'Status_Kerja'; return (S ? siswaSemua() : pegawaiSemua()).filter(function (r) { var t = r.Updated_At.slice(0, 10); return (!s.dari || t >= s.dari) && (!s.sampai || t <= s.sampai) && (!s.grup || r[kg] === s.grup) && (!s.status || r[ks] === s.status); }); }
Hal.laporan = {
  judul: 'Laporan & Statistik', data: ['siswa', 'pegawai', 'dash'],
  render: function () {
    var s = HST.lap, S = s.jenis === 'Siswa';
    return kepala('Laporan & Statistik', 'Ringkasan dan unduhan data induk siswa serta pegawai sekolah.', '<span class="chip ' + (Data.c.dash.d.sinkron ? 'hijau' : 'abu') + '">Sinkronisasi terakhir: ' + E(sinkronTeks(Data.c.dash.d.sinkron)) + '</span>') +
      '<div class="kartu flt lp"><div class="fd"><label>Jenis Laporan</label><div class="seg">' + ['Siswa', 'Pegawai'].map(function (j) { return '<button data-a="lapJenis" data-j="' + j + '" aria-pressed="' + (j === s.jenis) + '">' + j + '</button>'; }).join('') + '</div></div><div class="fd"><label for="ld">Diperbarui dari</label><input type="date" id="ld" data-f="lap.dari" value="' + s.dari + '"></div><div class="fd"><label for="ls">Sampai</label><input type="date" id="ls" data-f="lap.sampai" value="' + s.sampai + '"></div><div class="fd"><label>' + (S ? 'Kelas' : 'Unit Kerja') + '</label>' + pilihKotak('lap.grup', S ? kelasDipakai() : unitDipakai(), S ? 'Semua Kelas' : 'Semua Unit Kerja') + '</div><div class="fd"><label>Status</label>' + pilihKotak('lap.status', ['Aktif', 'Nonaktif'], 'Semua Status') + '</div><button class="tb" data-a="lapReset">Reset</button></div>' +
      '<div class="tiga lg"><div class="kartu"><h2>' + (S ? 'Siswa per Kelas' : 'Pegawai per Unit Kerja') + '</h2><p class="sbj">Angka = aktif, abu-abu = nonaktif</p><div class="gulung"' + (S ? ' data-g="lapG" data-t="230"' : ' id="lapU"') + '></div></div><div class="kartu" id="lapD"></div><div class="kartu"><h2>Tren Data Masuk per Bulan</h2><p class="sbj">Seluruh pembaruan siswa dan pegawai</p><div data-g="tren" data-t="230"></div></div></div>' +
      '<div class="kartu rapat"><div class="kj ps"><div><h2>Pratinjau Data Laporan</h2><p id="lapN"></p></div><div class="tbs"><button class="tb" data-a="unduhLap" data-j="xlsx">' + ik('excel', 'ij') + 'Unduh Excel</button><button class="tb utama" data-a="unduhLap" data-j="pdf">' + ik('pdf') + 'Unduh PDF</button></div></div><div id="tbl"></div></div>';
  },
  segar: function () {
    var s = HST.lap, S = s.jenis === 'Siswa', r = lapRows(), ks = S ? 'Status_Aktif' : 'Status_Kerja', kg = S ? 'Kelas' : 'Unit_Kerja', g = {};
    r.forEach(function (x) { var k = x[kg] || '–'; g[k] = g[k] || [k, 0, 0]; g[k][x[ks] === 'Aktif' ? 1 : 2]++; });
    var d = Object.keys(g).sort(S ? urutKelas : undefined).map(function (k) { return g[k]; }), akt = r.filter(function (x) { return x[ks] === 'Aktif'; }).length;
    Grafik.lapG = function (w, t) { return gBatang(d, w, t); };
    if (!S) { var m = Math.max.apply(null, d.map(function (x) { return x[1] + x[2]; }).concat(1)); $('#lapU').innerHTML = '<ul class="bh">' + d.sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return '<li><span>' + E(x[0]) + '</span><i style="width:' + x[1] / m * 100 + '%"></i><i class="n" style="width:' + x[2] / m * 100 + '%"></i><b>' + x[1] + '</b></li>'; }).join('') + '</ul>'; }
    $('#lapD').innerHTML = kartuDonat('Status ' + s.jenis, akt, r.length); $('#lapN').textContent = angka(r.length) + ' data sesuai filter aktif';
    var k = S ? ['ID_Siswa', 'NISN', 'Nama_Lengkap', 'Kelas', 'No_HP_Wali', 'Status_Aktif', 'Updated_At'] : ['ID_Pegawai', 'NIP', 'Nama_Lengkap', 'Jabatan', 'Unit_Kerja', 'Status_Kerja', 'Updated_At'];
    $('#tbl').innerHTML = tabel(k.map(function (h, i) { return [h === 'Updated_At' ? 'Diperbarui' : h.replace(/_/g, ' '), function (x) { return h === ks ? chip(x[h]) : h === 'Updated_At' ? '<span class="sb">' + tglJam(x[h]) + '</span>' : i === 2 ? '<b class="nm">' + E(x[h]) + '</b>' : E(x[h]) || '–'; }, i === 2 ? 'ut' : '']; }), r, { st: s, id: 'lap', nama: 'data' });
  }
};
Aksi.lapJenis = function (b) { HST.lap.jenis = b.dataset.j; HST.lap.grup = ''; HST.lap.hal = 1; Router.gambar(false); };
Aksi.lapReset = function () { HST.lap = { jenis: HST.lap.jenis, dari: '', sampai: '', grup: '', status: '', hal: 1 }; Router.gambar(false); };
Aksi.unduhLap = function (b) { var s = HST.lap; unduhData(s.jenis, lapRows(), b.dataset.j, [s.grup, s.status, s.dari && 'dari ' + tgl(s.dari), s.sampai && 'sampai ' + tgl(s.sampai)].filter(Boolean).join(', ')); };

/* ---------- Log ---------- */
var logLama = null, logSeq = 0;
Hal.log = {
  judul: 'Log Perubahan', data: ['log', 'siswa', 'pegawai'],
  render: function () {
    return kepala('Log Perubahan Data', 'Jejak audit otomatis untuk setiap perubahan data siswa dan pegawai.') + '<div class="kartu flt f4"><div class="fd"><label for="gd">Tanggal Mulai</label><input id="gd" type="date" data-f="log.dari" value="' + HST.log.dari + '"></div><div class="fd"><label for="gs">Tanggal Akhir</label><input id="gs" type="date" data-f="log.sampai" value="' + HST.log.sampai + '"></div><div class="fd"><label>Pilih Tabel</label>' + pilihKotak('log.tabel', ['Siswa', 'Pegawai'], 'Semua Tabel') + '</div><div class="fd"><label>Cari</label>' + cariKotak('log.q', 'Nama, ID, admin, kolom...') + '</div></div><div class="kartu rapat"><div class="kj ps"><div><h2>Riwayat Aktivitas</h2><p id="logN"></p></div></div><div id="tbl"></div></div>';
  },
  /* Browser menyimpan 2.000 entri terbaru; rentang yang lebih lama diambil dari server */
  saring: function () {
    var s = HST.log, d = Data.c.log.d, tua = d.obj.length && d.obj[d.obj.length - 1].Waktu.slice(0, 10), n = ++logSeq; logLama = null;
    if (d.total <= d.obj.length || !(s.dari && s.dari < tua || s.sampai && s.sampai < tua)) return;
    API.panggil('log.list', { dari: s.dari, sampai: s.sampai }).then(function (r) { if (n !== logSeq) return; logLama = r.data.rows.map(function (x) { var o = {}; r.data.head.forEach(function (h, i) { o[h] = x[i]; }); return o; }); if (Router.kini.id === 'log') Hal.log.segar(); }, gagal);
  },
  segar: function () {
    var s = HST.log, d = Data.c.log.d, nm = function (r) { var o = orang(r.Tabel, r.ID_Data); return o ? o.Nama_Lengkap : ''; }, q = s.q.trim().toLowerCase();
    var r = (logLama || d.obj).filter(function (x) { var t = x.Waktu.slice(0, 10); return (!s.dari || t >= s.dari) && (!s.sampai || t <= s.sampai) && (!s.tabel || x.Tabel === s.tabel) && (!q || (x.ID_Data + ' ' + x.Admin + ' ' + x.Kolom_Diubah + ' ' + nm(x) + ' ' + x.Nilai_Lama + ' ' + x.Nilai_Baru).toLowerCase().indexOf(q) >= 0); });
    var nilai = function (v, k) { return v ? k === 'Foto_URL' ? 'Berkas foto' : E(v.length > 60 ? v.slice(0, 60) + '…' : v) : '–'; };
    $('#logN').textContent = angka(r.length) + ' entri' + (d.total > d.obj.length && !logLama ? ' dari ' + angka(d.obj.length) + ' terbaru. Pilih tanggal untuk melihat yang lebih lama.' : '');
    $('#tbl').innerHTML = tabel([['Waktu', function (x) { return tgl(x.Waktu) + '<small>' + x.Waktu.slice(11, 16) + ' WIB</small>'; }], ['Admin', function (x) { return '<span class="em">' + E(x.Admin) + '</span>'; }], ['Tabel', function (x) { return '<span class="chip ' + (x.Tabel === 'Siswa' ? 'ungu' : 'hijau') + '">' + E(x.Tabel) + '</span>'; }], ['Data', function (x) { return '<b class="nm">' + E(x.ID_Data) + '</b><small>' + E(nm(x)) + '</small>'; }, 'ut'], ['Kolom', function (x) { return E(x.Kolom_Diubah); }], ['Nilai Lama', function (x) { return '<span class="lm">' + nilai(x.Nilai_Lama, x.Kolom_Diubah) + '</span>'; }], ['Nilai Baru', function (x) { return '<span class="br">' + nilai(x.Nilai_Baru, x.Kolom_Diubah) + '</span>'; }]], r, { st: s, id: 'log', nama: 'catatan perubahan', kosong: 'Tidak ada catatan perubahan' });
  }
};
