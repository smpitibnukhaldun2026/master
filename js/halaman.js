/* halaman.js — dashboard, siswa, pegawai, detail & edit, laporan, log. */
HST.siswa = { q: '', unit: '', kelas: '', status: '', hal: 1 }; HST.pegawai = { q: '', unit: '', status: '', bio: '', hal: 1 };
HST.lap = { jenis: 'Siswa', dari: '', sampai: '', grup: '', status: '', hal: 1 }; HST.log = { dari: '', sampai: '', tabel: '', q: '', hal: 1 };
var LABEL = { Nama_Lengkap: 'Nama Lengkap', Jenis_Kelamin: 'Jenis Kelamin', Tempat_Lahir: 'Tempat Lahir', Tanggal_Lahir: 'Tanggal Lahir', No_HP_Wali: 'No. HP Wali', No_HP: 'No. HP', Email: 'Email', Alamat: 'Alamat', NIS: 'NIS', Angkatan: 'Angkatan', NIP: 'NIP', Jabatan: 'Jabatan', Unit_Kerja: 'Unit Kerja', Status_Kerja: 'Status Kerja', Keterangan_Keluar: 'Keterangan / melanjutkan ke' };
function sinkronTeks(s) { return s ? tglJam(s.waktu) + ' WIB' : 'Belum pernah'; }

/* ---------- Dashboard ---------- */
HST.dash = { unit: '', hal: 1 };
var WARNA_JK = [['L', 'Laki-laki', 'var(--utama)'], ['P', 'Perempuan', 'var(--pr)'], ['X', 'Belum diisi', 'var(--redup2)']];
/* Semua angka per unit sudah ada di memori, jadi memilih unit tidak memanggil server */
function dashPilih() { var d = Data.c.dash.d, u = HST.dash.unit && (d.perUnit || []).filter(function (x) { return x.nama === HST.dash.unit; })[0]; if (!u) HST.dash.unit = ''; return u || d; }
function kartuJK(judul, h, kosong) {
  var r = 55.5, k = 2 * Math.PI * r, geser = 0, ada = WARNA_JK.filter(function (x) { return x[0] !== 'X' || h.X; });
  return '<div class="kartu"><h2>' + E(judul) + '</h2>' + (h.aktif ? '<div class="dn"><svg width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="' + ada.map(function (x) { return x[1] + ' ' + h[x[0]]; }).join(', ') + '"><g fill="none" stroke-width="17" transform="rotate(-90 64 64)">' + ada.map(function (x) { var p = k * h[x[0]] / h.aktif, c = p ? '<circle cx="64" cy="64" r="' + r + '" stroke="' + x[2] + '" stroke-dasharray="' + p + ' ' + k + '" stroke-dashoffset="' + -geser + '"/>' : ''; geser += p; return c; }).join('') + '</g><text class="dnA" x="64" y="66" text-anchor="middle">' + angka(h.aktif) + '</text><text class="gt" x="64" y="84" text-anchor="middle">Aktif</text></svg><dl>' +
    ada.map(function (x) { return '<div><dt><i style="background:' + x[2] + '"></i>' + x[1] + '</dt><dd>' + angka(h[x[0]]) + '</dd></div>'; }).join('') + '</dl></div>' : '<div class="kosong"><p>' + E(kosong) + '</p></div>') + '</div>';
}
function kelasLP(g, maks) {
  return '<ul class="klp">' + g.perKelas.slice().sort(function (a, b) { return urutKelas(a[0], b[0]); }).map(function (x) {
    var lain = x[1] - x[4] - x[5], bagi = function (n, w) { return n ? '<i style="width:' + n / maks * 100 + '%;background:' + w + '"></i>' : ''; };
    return '<li><button data-a="dashKelas" data-k="' + E(x[3] || x[0] !== '(tanpa kelas)' ? x[0] : '') + '" aria-label="Kelas ' + E(x[0]) + ': ' + x[4] + ' laki-laki, ' + x[5] + ' perempuan, total ' + x[1] + '"><b>' + E(x[0]) + '</b><span class="blk">' + bagi(x[4], 'var(--utama)') + bagi(x[5], 'var(--pr)') + bagi(lain, 'var(--redup2)') + '</span><small>' + x[4] + ' L</small><small>' + x[5] + ' P</small><strong>' + angka(x[1]) + '</strong></button></li>';
  }).join('') + '</ul>';
}
function kartuKelas(g) {
  var d = Data.c.dash.d, maks = Math.max.apply(null, [1].concat(d.perKelas.map(function (x) { return x[1]; }))), grup = (HST.dash.unit ? [g] : d.perUnit).filter(function (u) { return u.perKelas.length; });
  return '<div class="kartu"><div class="kj"><div><h2>Siswa per Kelas</h2><p>Siswa aktif. Klik kelas untuk melihat daftarnya.</p></div><div class="lgd">' + WARNA_JK.slice(0, g.siswa.X ? 3 : 2).map(function (x) { return '<span><i style="background:' + x[2] + '"></i>' + x[1] + '</span>'; }).join('') + '</div></div>' +
    (grup.length ? grup.map(function (u) { return (grup.length > 1 ? '<h3 class="gu">' + E(u.nama) + ' <small>' + angka(u.siswa.aktif) + ' siswa</small></h3>' : '') + kelasLP(u, maks); }).join('') : '<div class="kosong"><b>Belum ada siswa di unit ini</b><p>Unit tiap kelas diatur di Reposisi Siswa, tab Daftar Kelas.</p></div>') + '</div>';
}
function tabelUnit() {
  var x = function (h) { return h.X ? '<small>' + angka(h.X) + ' belum diisi</small>' : ''; }, A = function (t, k) { return function (u) { return angka(u[t][k]); }; };
  return '<div class="kartu rapat unt"><div class="kj ps"><div><h2>Perbandingan Antar Unit</h2><p>Siswa dan pegawai aktif. Klik satu unit untuk menyaring dashboard.</p></div></div>' + tabel([['Unit', function (u) { return '<b class="nm">' + E(u.nama) + '</b>'; }, 'ut'], ['Kelas', function (u) { return angka(u.kelas); }], ['Siswa Laki-laki', A('siswa', 'L')], ['Siswa Perempuan', A('siswa', 'P')], ['Total Siswa', function (u) { return '<b>' + angka(u.siswa.aktif) + '</b>' + x(u.siswa); }], ['Pegawai Laki-laki', A('pegawai', 'L')], ['Pegawai Perempuan', A('pegawai', 'P')], ['Total Pegawai', function (u) { return '<b>' + angka(u.pegawai.aktif) + '</b>' + x(u.pegawai); }]], Data.c.dash.d.perUnit, { st: HST.dash, id: 'dash', nama: 'unit', klik: function (u) { return 'data-a="dashUnit" data-u="' + E(u.nama) + '" tabindex="0"' + (u.nama === HST.dash.unit ? ' class="pilih"' : ''); } }) + '</div>';
}
Aksi.dashUnit = function (b) { HST.dash.unit = HST.dash.unit === b.dataset.u ? '' : b.dataset.u; $('#dsU').value = HST.dash.unit; Hal.dashboard.segar(); gambarGrafik(); };
Aksi.dashKelas = function (b) { if (!b.dataset.k) return; Object.assign(HST.siswa, { q: '', unit: '', kelas: b.dataset.k, status: 'Aktif', hal: 1 }); location.hash = '#/siswa'; };
/* Angka dashboard naik dari nol, hanya saat halaman dibuka (bukan saat data disegarkan di latar atau unit diganti) */
function angkaNaik(akar) {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var L = $$('.kpi b:not(.tk), .mini b, .dn dd, .dnA, .klp strong', akar).map(function (e) { return { e: e, t: e.textContent, n: +e.textContent.replace(/\./g, '') }; }).filter(function (x) { return x.n > 0; }), t0 = performance.now(), LAMA = 900, usai = false;
  var isi = function (p) { L.forEach(function (x) { x.e.textContent = p < 1 ? angka(Math.round(x.n * p)) : x.t; }); };
  var maju = function (t) { if (usai) return; var p = Math.min(1, Math.max(0, (t - t0) / LAMA)); isi(1 - Math.pow(1 - p, 3)); if (p < 1) requestAnimationFrame(maju); else usai = true; };
  isi(0); requestAnimationFrame(maju); setTimeout(function () { if (!usai) { usai = true; isi(1); } }, LAMA + 400);      // angka akhir pasti tampil walau tab tertahan
}
Hal.dashboard = {
  pasang: function () { angkaNaik($('#dsb')); },
  judul: 'Dashboard', data: ['dash'],
  render: function () {
    return '<div class="kepala dsk"><h1>Dashboard</h1><div class="dsf"><label for="dsU">Unit Kerja</label><select id="dsU" data-f="dash.unit"></select></div><button class="tb utama" data-a="sinkron">' + ik('sinkron') + 'Sinkronisasi Sekarang</button></div>' +
      '<div id="dsb"></div>';
  },
  segar: function () {
    var d = Data.c.dash.d, g = dashPilih(), s = g.siswa, p = g.pegawai, y = d.sinkron, hari = y && y.waktu.slice(0, 10) === kiniWIB().slice(0, 10), rinci = !!d.perUnit;
    var ang = function (n) { return n ? '+' + angka(n) + ' data baru bulan ini' : 'Tidak ada data baru bulan ini'; };
    var lp = function (h) { return rinci && h.aktif ? '<span class="jk">' + (h.L + h.P ? angka(h.L) + ' laki-laki · ' + angka(h.P) + ' perempuan' + (h.X ? ' · ' + angka(h.X) + ' belum diisi' : '') : 'Jenis kelamin belum diisi') + '</span>' : ''; };
    var kecil = function (i, l, n, k, c) { return '<div class="kartu mini"><span class="bul ' + c + '">' + ik(i) + '</span><div><small>' + l + '</small><b>' + angka(n) + '</b></div><em>' + k + '</em></div>'; };
    var pil = $('#dsU'), o = opsi((d.perUnit || []).map(function (u) { return u.nama; }), HST.dash.unit, 'Semua Unit'); if (pil.dataset.o !== o) { pil.innerHTML = o; pil.dataset.o = o; } pil.value = HST.dash.unit; pil.parentNode.hidden = !rinci;
    $('#dsb').innerHTML = (rinci ? '' : '<div class="awas">' + ik('awas') + '<span>Data per unit belum tersedia. Perbarui backend di Apps Script ke versi 1.5.0 atau yang lebih baru.</span></div>') +
      '<div class="tiga"><div class="kpi k1"><div><small>Total Siswa Aktif</small><b>' + angka(s.aktif) + '</b>' + lp(s) + '<em>' + ang(s.baru) + '</em></div>' + donat(s.aktif, s.total, 64, 9, '', '#fff', 'rgba(255,255,255,.25)') + '</div><div class="kpi k2"><div><small>Total Pegawai Aktif</small><b>' + angka(p.aktif) + '</b>' + lp(p) + '<em>' + ang(p.baru) + '</em></div>' + donat(p.aktif, p.total, 64, 9, '', '#fff', 'rgba(255,255,255,.25)') + '</div><div class="kpi k3"><div><small>Sinkronisasi Terakhir</small><b class="tk">' + (y ? (hari ? 'Hari ini, ' + y.waktu.slice(11, 16) : tglJam(y.waktu)) : 'Belum ada') + '</b><em>' + (y ? 'Oleh ' + E(y.app) : 'Daftarkan aplikasi konsumen dulu') + '</em></div>' + ik('sinkron', 'besar') + '</div></div>' +
      (rinci ? tabelUnit() + '<div class="dgr">' + kartuKelas(g) + '<div class="kol">' + kartuJK('Jenis Kelamin Siswa', s, 'Belum ada siswa aktif di unit ini.') + kartuJK('Jenis Kelamin Pegawai', p, 'Belum ada pegawai aktif di unit ini.') + '</div></div>' : '') +
      '<div class="dgr"><div class="kartu"><div class="kj"><div><h2>Tren Data Masuk per Bulan</h2><p>Jumlah kolom yang diperbarui dan data baru, 12 bulan terakhir</p></div></div><div data-g="tren" data-t="230"></div></div><div class="kartu">' + kartuDonat('Status Siswa', s.aktif, s.total) + '</div></div>' +
      '<div class="kartu"><div class="kj"><div><h2>Perubahan Terakhir</h2><p>Jejak audit pembaruan data oleh administrator</p></div><a class="tl" href="#/log">Lihat Semua</a></div>' + (g.terakhir.length ? '<ul class="akt">' + g.terakhir.map(function (x) { return '<li><a href="#/' + x.tabel.toLowerCase() + '/' + E(x.id) + '">' + avatar(x.nama) + '<div><b>' + E(x.nama) + '</b> <small>(' + E(x.id) + (x.ket ? ' • ' + E(x.ket) : '') + ')</small><p>' + (x.kolom[0] === '(Data baru)' ? 'Data baru ditambahkan' : 'Mengubah <strong>' + x.kolom.map(E).join('</strong>, <strong>') + '</strong>') + '</p></div><span class="chip ' + (x.tabel === 'Siswa' ? 'hijau' : 'ungu') + '">' + x.tabel + '</span><time>' + lalu(x.waktu) + '</time></a></li>'; }).join('') + '</ul>' : '<div class="kosong"><p>Belum ada perubahan tercatat.</p></div>') + '</div>' +
      '<div class="empat lima">' + kecil('siswa', 'Total Siswa', s.total, angka(s.total - s.aktif) + ' nonaktif', 'c1') + kecil('pegawai', 'Total Pegawai', p.total, angka(p.total - p.aktif) + ' nonaktif', 'c2') + kecil('alumni', 'Total Alumni', g.alumni, 'lulus dan keluar', 'c5') + kecil('pintu', 'Total Kelas', g.kelas, E(Sesi.boot.tahun), 'c3') + kecil('gedung', 'Total Unit Kerja', rinci ? d.perUnit.filter(function (u) { return u.nama !== 'Belum diatur'; }).length : Object.keys(d.unit).length, HST.dash.unit ? 'semua unit' : '', 'c4') + '</div>';
  }
};
Grafik.tren = function (w, t) { return gGaris(dashPilih().tren.map(function (x) { return [BLN[+x[0].slice(5) - 1], x[1]]; }), w, t); };
Aksi.sinkron = function (b) {
  toast('Membaca ulang data dari Google Sheets…', 'proses');
  sibuk(b, API.tulis('sistem.sinkron').then(function (r) {
    Data.setelahTulis(r, []); return Data.segarkan(true).then(function () { toast(r.data.dilengkapi || r.data.kelas ? r.data.dilengkapi + ' baris dilengkapi, ' + r.data.kelas + ' kelas baru didaftarkan' : 'Data sudah sama dengan Google Sheets'); });
  }).catch(gagal));
};

/* ---------- Daftar siswa & pegawai ---------- */
function aksiBaris(t, id, n) { return '<div class="ak"><button class="ib" data-a="lihat" data-t="' + t + '" data-id="' + E(id) + '" aria-label="Lihat ' + E(n) + '">' + ik('mata') + '</button><a class="ib" href="#/' + t.toLowerCase() + '/' + E(id) + '" aria-label="Edit ' + E(n) + '">' + ik('pensil') + '</a></div>'; }
function barisBuka(t, id) { return 'data-a="lihat" data-t="' + t + '" data-id="' + E(id) + '" tabindex="0"'; }
/* Kelas di unit terpilih; tanpa unit = semua kelas */
function kelasUnit(unit) { var u = unit && petaUnit(); return kelasDipakai().filter(function (k) { return !u || u(k) === unit; }); }
function siswaTersaring() { var s = HST.siswa, u = s.unit && petaUnit(); return saring(siswaSemua(), s, ['Nama_Lengkap', 'NISN', 'NIS', 'ID_Siswa']).filter(function (r) { return (!u || u(r.Kelas) === s.unit) && (!s.kelas || r.Kelas === s.kelas) && (!s.status || r.Status_Aktif === s.status); }); }
function pegawaiTersaring() { var s = HST.pegawai; return saring(pegawaiSemua(), s, ['Nama_Lengkap', 'NIP', 'ID_Pegawai']).filter(function (r) { return (!s.unit || r.Unit_Kerja === s.unit) && (!s.status || r.Status_Kerja === s.status) && (!s.bio || (bioIsi(r.ID_Pegawai) >= bioTotal()) === (s.bio === 'Lengkap')); }); }
function bioIsi(id) { var x = Data.c.biodata; return x && x.d.isi[id] || 0; }
function bioTotal() { return Data.c.biodata ? Data.c.biodata.d.total : 13; }
var TB_UNDUH = '<button class="tb" data-a="unduhDaftar" data-j="xlsx">' + ik('excel', 'ij') + 'Unduh Excel</button><button class="tb" data-a="unduhDaftar" data-j="pdf">' + ik('pdf', 'mr') + 'Unduh PDF</button>';
/* Tombol aktif/nonaktif pegawai: langsung berubah, server menyusul, gagal = dikembalikan */
function sakelar(r) { var a = r.Status_Kerja === 'Aktif'; return '<button type="button" class="skt" role="switch" aria-checked="' + a + '" data-a="statusPegawai" data-id="' + E(r.ID_Pegawai) + '" aria-label="Status ' + E(r.Nama_Lengkap) + '"><i class="sk"></i><span>' + (a ? 'Aktif' : 'Nonaktif') + '</span></button>'; }
Aksi.statusPegawai = function (b) {
  var id = b.dataset.id, r = orang('Pegawai', id), lama = r.Status_Kerja, baru = lama === 'Aktif' ? 'Nonaktif' : 'Aktif';
  var tampil = function (v) { Data.ubahOrang('pegawai', { ID_Pegawai: id, Status_Kerja: v }); if (Router.kini.id === 'pegawai') Hal.pegawai.segar(); };
  var jalan = function () {
    tampil(baru); toast('Menyimpan…', 'proses');
    API.tulis('data.simpan', { tabel: 'Pegawai', id: id, ubah: { Status_Kerja: baru } }, { diam: true }).then(function (x) {
      Data.ubahOrang('pegawai', x.data.rec); Bio.rec(id, x.data.rec); Data.tambahBaris('log', x.data.log); Data.setelahTulis(x, ['pegawai', 'log']); toast(r.Nama_Lengkap + (baru === 'Aktif' ? ' diaktifkan' : ' dinonaktifkan'));
    }, function (e) { if (!Sesi.boot) return; tampil(lama); gagal(e); });
  };
  if (baru === 'Aktif') return jalan();
  konfirmasi({ judul: 'Nonaktifkan ' + r.Nama_Lengkap + '?', isi: 'Pegawai ini langsung keluar dari aplikasi dan tidak dapat masuk sampai diaktifkan lagi. Datanya tidak dihapus.', ya: 'Nonaktifkan', bahaya: 1 }).then(function (ok) { if (ok) jalan(); });
};
var KOSONG_DB = 'Belum ada data. Impor dari spreadsheet lama lewat menu Pengaturan.';
Hal.siswa = {
  judul: 'Daftar Siswa', data: ['siswa', 'kelas', 'unit'],
  render: function () {
    var s = HST.siswa, un = unitBerkelas(siswaSemua()); if (un.indexOf(s.unit) < 0) s.unit = ''; if (kelasUnit(s.unit).indexOf(s.kelas) < 0) s.kelas = '';
    return kepala('Daftar Siswa', 'Kelola data identitas siswa sebagai sumber tunggal aplikasi sekolah.') + '<div class="kartu flt fp">' + cariKotak('siswa.q', 'Cari nama, NIS, atau NISN...') + pilihKotak('siswa.unit', un, 'Semua Unit') + pilihKotak('siswa.kelas', kelasUnit(s.unit), 'Semua Kelas') + pilihKotak('siswa.status', ['Aktif', 'Nonaktif'], 'Semua Status') + '</div><div class="aksi"><a class="tb" href="#/reposisi">' + ik('reposisi') + 'Reposisi</a><button class="tb" data-a="imporSiswa">' + ik('unggah') + 'Impor Siswa</button>' + TB_UNDUH + '</div><div class="kartu rapat" id="tbl"></div>';
  },
  /* Ganti unit: pilihan kelas ikut menyempit */
  saring: function (k) { var s = HST.siswa; if (k !== 'unit') return; var kl = kelasUnit(s.unit); if (kl.indexOf(s.kelas) < 0) s.kelas = ''; $('[data-f="siswa.kelas"]').innerHTML = opsi(kl, s.kelas, 'Semua Kelas'); },
  segar: function () {
    var u = petaUnit();
    $('#tbl').innerHTML = tabel([['NIS', function (r) { return '<span class="sb">' + (E(r.NIS) || '–') + '</span>'; }], ['NISN', function (r) { return '<span class="sb">' + E(r.NISN) + '</span>'; }], ['Nama Lengkap', function (r) { return '<b class="nm">' + E(r.Nama_Lengkap) + '</b>'; }, 'ut'], ['Unit', function (r) { return E(u(r.Kelas)); }], ['Kelas', function (r) { return E(r.Kelas) || '–'; }], ['Status', function (r) { return chip(r.Status_Aktif); }], ['Aksi', function (r) { return aksiBaris('Siswa', r.ID_Siswa, r.Nama_Lengkap); }, 'kn']], siswaTersaring(), { st: HST.siswa, id: 'siswa', nama: 'siswa', klik: function (r) { return barisBuka('Siswa', r.ID_Siswa); }, kosong: siswaSemua().length ? 'Data siswa tidak ditemukan' : 'Belum ada siswa', bantu: siswaSemua().length ? (HST.siswa.unit && !HST.siswa.q ? 'Unit siswa mengikuti kelasnya. Atur di Reposisi Siswa, tab Daftar Kelas.' : '') : 'Klik Impor Siswa untuk memasukkan data lewat template Excel.' });
  }
};
Hal.pegawai = {
  judul: 'Daftar Pegawai', data: ['pegawai', 'biodata'],
  render: function () {
    return kepala('Daftar Pegawai', 'Kelola data induk pegawai, guru, dan tenaga kependidikan sekolah.') + tabPegawai('daftar') + '<div class="kartu flt fp">' + cariKotak('pegawai.q', 'Cari nama atau NIP...') + pilihKotak('pegawai.unit', unitDipakai(), 'Semua Unit Kerja') + pilihKotak('pegawai.status', ['Aktif', 'Nonaktif'], 'Semua Status') + pilihKotak('pegawai.bio', [['Lengkap', 'Biodata lengkap'], ['Belum', 'Biodata belum lengkap']], 'Semua Biodata') + '</div><div class="aksi"><button class="tb utama" data-a="pegawaiBaru">' + ik('tambah') + 'Tambah Pegawai</button>' + TB_UNDUH + '</div><div class="kartu rapat" id="tbl"></div>';
  },
  segar: function () {
    $('#tbl').innerHTML = tabel([['NIP', function (r) { return '<span class="sb">' + E(r.NIP) + '</span>'; }], ['Nama Lengkap', function (r) { return '<b class="nm">' + E(r.Nama_Lengkap) + '</b>'; }, 'ut'], ['Jabatan', function (r) { return E(r.Jabatan) || '–'; }], ['Unit Kerja', function (r) { return E(r.Unit_Kerja) || '–'; }], ['Status', function (r) { return sakelar(r); }], ['Biodata', function (r) { var n = bioIsi(r.ID_Pegawai), t = bioTotal(); return '<a class="chip ' + (n >= t ? 'hijau' : n ? 'kuning' : 'abu') + '" href="#/biodata/' + E(r.ID_Pegawai) + '">' + (n >= t ? 'Lengkap' : n + ' dari ' + t) + '</a>'; }], ['Aksi', function (r) { return aksiBaris('Pegawai', r.ID_Pegawai, r.Nama_Lengkap); }, 'kn']], pegawaiTersaring(), { st: HST.pegawai, id: 'pegawai', nama: 'pegawai', klik: function (r) { return barisBuka('Pegawai', r.ID_Pegawai); }, kosong: pegawaiSemua().length ? 'Data pegawai tidak ditemukan' : 'Belum ada pegawai', bantu: pegawaiSemua().length ? '' : 'Klik Tambah Pegawai, atau impor dari spreadsheet lewat Pengaturan.' });
  }
};
/* Unduh mengikuti filter yang sedang aktif */
function unduhData(jenis, rows, format, ket, judul, kolomPdf) {
  if (!rows.length) return toast('Tidak ada data untuk diunduh.', 'galat');
  var semua = Data.c[jenis.toLowerCase()].d.head.filter(function (k) { return k !== 'Foto_URL'; }), pdf = format === 'pdf';
  var k = pdf ? kolomPdf || (jenis === 'Siswa' ? ['NIS', 'NISN', 'Nama_Lengkap', 'Jenis_Kelamin', 'Kelas', 'No_HP_Wali', 'Status_Aktif', 'Updated_At'] : ['ID_Pegawai', 'NIP', 'Nama_Lengkap', 'Jabatan', 'Unit_Kerja', 'No_HP', 'Status_Kerja', 'Updated_At']) : semua;
  var isi = rows.map(function (r) { return k.map(function (h) { return r[h] || ''; }); }), nama = 'Data ' + (judul || jenis) + ' ' + kiniWIB().slice(0, 10);
  if (pdf) Ekspor.unduh(Ekspor.pdf('Data ' + (judul || jenis) + ' - ' + Sesi.boot.sekolah, angka(rows.length) + ' data' + (ket ? ' (' + ket + ')' : '') + '. Diunduh ' + tglJam(kiniWIB()) + ' WIB', k.map(function (h) { return h === 'Updated_At' ? 'Diperbarui' : h.replace(/_/g, ' '); }), isi), nama + '.pdf');
  else Ekspor.unduh(Ekspor.xlsx(judul || jenis, k, isi), nama + '.xlsx');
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
  var d = buka(kepalaDialog('Detail ' + (r.Jenis_Keluar ? 'Alumni' : t)) + '<div class="di"><div class="pf">' + avatar(r.Nama_Lengkap, 'gd') + '<b>' + E(r.Nama_Lengkap) + '</b><small>' + E(id) + '</small>' + (r.Jenis_Keluar ? '<span class="chip ungu">' + E(r.Jenis_Keluar) + '</span>' : chip(s ? r.Status_Aktif : r.Status_Kerja)) + '</div><dl class="dl">' + (s ? (r.Jenis_Keluar ? B('Angkatan', r.Angkatan) + B('Keluar sebagai', r.Jenis_Keluar + ', ' + tgl(r.Tanggal_Keluar)) + B('Keterangan', r.Keterangan_Keluar) : '') + B('NIS', r.NIS) + B('NISN', r.NISN, 1) + B(r.Jenis_Keluar ? 'Kelas terakhir' : 'Kelas', r.Kelas, 1) + B('Jenis Kelamin', { L: 'Laki-laki', P: 'Perempuan' }[r.Jenis_Kelamin]) + B('Tempat, tanggal lahir', [r.Tempat_Lahir, tgl(r.Tanggal_Lahir)].filter(Boolean).join(', ')) + B('No. HP Wali', r.No_HP_Wali) + B('Email', r.Email) + B('Alamat', r.Alamat) : B('NIP', r.NIP, 1) + B('Jabatan', r.Jabatan, 1) + (jabPegawai(r).length ? B('Total JP', jpTeks(jpTotal(jabPegawai(r))) + ' JP', 1) : '') + B('Unit Kerja', r.Unit_Kerja, 1) + B('No. HP', r.No_HP) + B('Email', r.Email)) + B('Terakhir diperbarui', tglJam(r.Updated_At)) + '</dl></div><footer class="df">' + (s && r.Status_Aktif === 'Aktif' ? '<button class="tb" data-a="pindah" data-id="' + E(id) + '">' + ik('reposisi') + 'Reposisi</button>' : '') + (s && !r.Jenis_Keluar ? '<button class="tb" data-a="keluarkan" data-id="' + E(id) + '">' + ik('alumni') + 'Jadikan Alumni</button>' : '') + (s && r.Jenis_Keluar ? '<button class="tb" data-a="kembalikan" data-id="' + E(id) + '">' + ik('sinkron') + 'Aktifkan lagi</button>' : '') + (s ? '' : '<a class="tb" href="#/biodata/' + E(id) + '">' + ik('biodata') + 'Biodata & Berkas</a>') + '<a class="tb utama" href="#/' + t.toLowerCase() + '/' + E(id) + '">' + ik('pensil') + 'Edit Identitas</a></footer>', 'panel');
  Foto.pasang(t, id, $('.av', d));
};

/* ---------- Detail & edit identitas ---------- */
var Draf = {};
/* Saran dari isian yang sudah ada, supaya penulisan jabatan dan unit kerja seragam */
function saranIsi(id, k) { var o = {}; if (k === 'Jabatan') jabD().daftar.forEach(function (j) { o[j.nama] = 1; }); pegawaiSemua().forEach(function (r) { if (r[k]) o[r[k]] = 1; }); return '<datalist id="' + id + '">' + Object.keys(o).sort().map(function (v) { return '<option value="' + E(v) + '">'; }).join('') + '</datalist>'; }
function halDetail(t) {
  var s = t === 'Siswa', kc = t.toLowerCase(), daftar = function (r) { return r && r.Jenis_Keluar ? 'alumni' : kc; };
  return {
    judul: 'Detail & Edit ' + t, data: s ? ['siswa', 'kelas'] : [kc],
    sedangIsi: function () { var f = $('#fid'); return f && f.dataset.kotor === '1'; },
    render: function (id) {
      var r = orang(t, id); if (!r) return '<div class="kartu kosong">' + ik('cari') + '<b>Data ' + E(id) + ' tidak ditemukan</b><a class="tb" href="#/' + kc + '">Kembali ke daftar</a></div>';
      var dr = Draf[id] || {}, nilai = function (k) { return dr.isi && dr.isi[k] !== undefined ? dr.isi[k] : r[k] || ''; };
      var F = function (k, attr, penuh) {
        var g = dr.galat && dr.galat[k], a = 'id="f_' + k + '" name="' + k + '" aria-describedby="g_' + k + '"' + (g ? ' aria-invalid="true"' : '') + ' ' + (attr || '');
        return '<div class="fd' + (penuh ? ' pn' : '') + '"><label for="f_' + k + '">' + LABEL[k] + '</label><div class="ip">' + (k === 'Unit_Kerja' ? '<select ' + a + '>' + opsiUnit(nilai(k)) + '</select>' : k === 'Jabatan' && jabD().daftar.length ? '<select ' + a + '>' + opsiJabatan(nilai(k)) + '</select>' : k === 'Status_Kerja' ? '<select ' + a + '>' + opsi(['Aktif', 'Nonaktif'], nilai(k)) + '</select>' : k === 'Jenis_Kelamin' ? '<select ' + a + '>' + opsi([['', 'Belum diisi'], ['L', 'Laki-laki (L)'], ['P', 'Perempuan (P)']], nilai(k)) + '</select>' : k === 'Alamat' ? '<textarea rows="2" ' + a + '>' + E(nilai(k)) + '</textarea>' : '<input value="' + E(nilai(k)) + '" ' + a + '>') + ik('pensil') + '</div><p class="gl" id="g_' + k + '">' + E(g) + '</p></div>';
      };
      var K = function (l, v, tb) { return '<div class="fd"><label>' + l + '</label><div class="ip kc"><output>' + (E(v) || '–') + '</output>' + ik('gembok') + '</div>' + (tb || '') + '</div>'; };
      var riw = s && Data.c.riwayat ? Data.c.riwayat.d.obj.filter(function (x) { return x.ID_Siswa === id; }) : [];
      return '<nav class="remah"><a href="#/' + daftar(r) + '">Daftar ' + (r.Jenis_Keluar ? 'Alumni' : t) + '</a>' + ik('kanan') + '<span>Detail & Edit Identitas</span></nav>' + kepala('Detail & Edit Identitas ' + t, 'Terakhir diperbarui ' + (tglJam(r.Updated_At) || '–') + ' WIB') +
        '<form id="fid" data-s="simpanId" data-t="' + t + '" data-id="' + E(id) + '" novalidate><div class="det"><div class="kartu ft">' + avatar(r.Nama_Lengkap, 'xl') + '<b>' + E(r.Nama_Lengkap) + '</b><small>ID ' + t + ': ' + E(id) + '</small><label class="jt" id="jatuh"><input type="file" accept="image/jpeg,image/png" id="fFoto">' + ik('unggah') + '<b>Seret foto JPG/PNG maks. 2 MB</b><span>atau klik untuk memilih berkas dari perangkat</span></label></div>' +
        '<div class="kol"><div class="kartu"><div class="kj gr"><div><h2>Data Identitas</h2><p>Kolom ini dapat diperbarui oleh administrator sekolah.</p></div><span class="chip ungu">' + ik('pensil') + 'Dapat Diubah</span></div><div class="fg">' + F('Nama_Lengkap', 'maxlength="100" required', 1) + (s ? F('NIS', 'maxlength="20"') + F('Jenis_Kelamin') + F('Tempat_Lahir', 'maxlength="100"') + F('Tanggal_Lahir', 'type="date" max="' + kiniWIB().slice(0, 10) + '"') + F('Email', 'type="email"') + F('No_HP_Wali', 'inputmode="numeric" maxlength="13"', 1) + F('Alamat', 'maxlength="500"', 1) + (r.Jenis_Keluar ? F('Angkatan', 'maxlength="30"') + F('Keterangan_Keluar', 'maxlength="200"') : '') : F('Email', 'type="email" placeholder="Akun Google untuk login guru"') + F('No_HP', 'inputmode="numeric" maxlength="13"')) + '</div></div>' +
        (s ? '<div class="kartu"><div class="kj gr"><div><h2>Data Sistem</h2><p>NISN dan status hanya-baca. Kelas diubah lewat Reposisi agar tercatat di riwayat.</p></div><span class="chip abu">' + ik('gembok') + 'Hanya-Baca</span></div><div class="fg t3">' + K('NISN', r.NISN) + K(r.Jenis_Keluar ? 'Kelas Terakhir' : 'Kelas', r.Kelas, r.Status_Aktif === 'Aktif' ? '<button type="button" class="tl" data-a="pindah" data-id="' + E(id) + '">' + ik('reposisi') + 'Pindahkan kelas</button>' : '') + K('Status', r.Jenis_Keluar ? 'Alumni (' + r.Jenis_Keluar + ')' : r.Status_Aktif) + '</div></div>' : '<div class="kartu"><div class="kj gr"><div><h2>Data Kepegawaian</h2><p>Hanya admin yang dapat mengubahnya. Pegawai nonaktif tidak bisa masuk.</p></div><span class="chip ungu">' + ik('pensil') + 'Dapat Diubah</span></div><div class="fg">' + F('NIP', 'inputmode="numeric" maxlength="20"') + F('Status_Kerja') + (jabAsli(r).length ? K('Jabatan', r.Jabatan + ' (' + jpTeks(jpTotal(jabPegawai(r))) + ' JP)', '<button type="button" class="tl" data-a="jpKe" data-id="' + E(id) + '">' + ik('pensil') + 'Atur jabatan dan JP</button>') : F('Jabatan', 'maxlength="100" list="dlJ" autocomplete="off"')) + F('Unit_Kerja') + saranIsi('dlJ', 'Jabatan') + '</div></div>') +
        (riw.length ? '<div class="kartu"><div class="kj"><h2>Riwayat Kelas</h2></div><ul class="rw">' + riw.map(function (x) { return '<li><b>' + (E(x.Kelas_Asal) || '–') + ' → ' + E(x.Kelas_Tujuan) + '</b><span>' + E(x.Jenis) + ' · ' + E(x.Tahun_Ajaran) + (x.Catatan ? ' · ' + E(x.Catatan) : '') + '</span><time>' + tglJam(x.Waktu) + '</time></li>'; }).join('') + '</ul></div>' : '') +
        '</div></div><div class="lkt"><a class="tb polos" href="#/' + daftar(r) + '">Batal</a><button class="tb utama" type="submit">Simpan Perubahan</button></div></form>';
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
  delete Draf[id]; tambal(Object.assign({}, ubah)); location.hash = '#/' + (r.Jenis_Keluar ? 'alumni' : kc); toast('Menyimpan ' + (ubah.Nama_Lengkap || r.Nama_Lengkap) + '…', 'proses');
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
    return API.tulis('foto.simpan', { tabel: t, id: id, data: d }, { diam: true }).then(function (r) { var k = t.toLowerCase(); Foto.c[r.data.rec.Foto_URL] = d; Data.ubahOrang(k, r.data.rec); if (t === 'Pegawai') Bio.rec(id, r.data.rec); Data.tambahBaris('log', r.data.log); Data.setelahTulis(r, [k, 'log']); toast('Foto tersimpan'); }, function (e) { av.style.backgroundImage = lama; if (!lama) av.classList.remove('ada'); throw e; });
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
    return kepala('Log Perubahan Data', 'Jejak audit otomatis untuk setiap perubahan data dan hak akses.') + '<div class="kartu flt f4"><div class="fd"><label for="gd">Tanggal Mulai</label><input id="gd" type="date" data-f="log.dari" value="' + HST.log.dari + '"></div><div class="fd"><label for="gs">Tanggal Akhir</label><input id="gs" type="date" data-f="log.sampai" value="' + HST.log.sampai + '"></div><div class="fd"><label>Pilih Tabel</label>' + pilihKotak('log.tabel', ['Siswa', 'Pegawai', 'Akses'], 'Semua Tabel') + '</div><div class="fd"><label>Cari</label>' + cariKotak('log.q', 'Nama, ID, admin, kolom...') + '</div></div><div class="kartu rapat"><div class="kj ps"><div><h2>Riwayat Aktivitas</h2><p id="logN"></p></div></div><div id="tbl"></div></div>';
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
