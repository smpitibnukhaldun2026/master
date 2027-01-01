/* jabatan.js — ketentuan JP jabatan dan tugas tambahan, JP tiap mapel, dan rekap total JP di yayasan.
   JP mengajar = JP mapel per minggu x kelas yang diajar (Mapel & Jadwal, Tugas Guru). */
HST.jabatan = { tab: 'rekap', q: '', unit: '', jab: '', urut: '', hal: 1, mu: '', mq: '' };
function jabD() { return Data.c.jabatan ? Data.c.jabatan.d : { daftar: [], tugas: [] }; }
function jpTarget() { return jabD().target || 24; }
function jabUrut() { var u = { Mengajar: 0, '': 1, Tambahan: 2 }; return jabD().daftar.slice().sort(function (a, b) { return u[a.jenis || ''] - u[b.jenis || ''] || b.jp - a.jp || (a.nama < b.nama ? -1 : 1); }); }
function jabCari(id) { return jabD().daftar.filter(function (j) { return j.id === id; })[0]; }
function jpTeks(n) { var s = String(Math.round(n * 10) / 10).split('.'); return angka(s[0]) + (s[1] ? ',' + s[1] : ''); }
function jpIsi(n) { return String(n === undefined || n === null ? '' : n).replace('.', ','); }
function jabLabel(j) { return j.nama + (j.jenis === 'Mengajar' ? ' (JP mengajar)' : ' (' + jpTeks(j.jp) + ' JP)'); }
/* Pilihan jabatan resmi untuk formulir pegawai. Tulisan lama yang belum terhubung tetap bisa dipertahankan */
function opsiJabatan(v) { var l = jabUrut().map(function (j) { return j.nama; }), ada = l.filter(function (n) { return n.toLowerCase() === String(v).toLowerCase(); })[0]; return opsi(l.map(function (n) { return [n, n]; }).concat(v && !ada ? [[v, v + ' (belum terhubung)']] : []), ada || v, 'Belum diisi'); }
/* Isian tambahan buatan admin yang menanyakan hal yang sama dengan Ketentuan Jabatan */
function isianDobel(x) { return x.aktif && x.jenis !== 'Berkas' && /jabatan|tugas tambahan/i.test(x.nama); }
function jabMengajar() { return jabD().daftar.some(function (j) { return j.jenis === 'Mengajar'; }); }

/* ---------- Hitungan ---------- */
/* Bahan hitungan, disusun sekali untuk banyak pegawai */
function jpBahan() {
  var b = { jab: {}, ajar: {}, mapel: {}, jt: {}, unit: null, aktif: jabMengajar() }; jabD().daftar.forEach(function (j) { b.jab[j.id] = j; }); jabD().tugas.forEach(function (t) { (b.jt[t[1]] = b.jt[t[1]] || []).push(t); });
  if (b.aktif && Data.c.ajar && Data.c.kelas) { b.unit = petaUnit(); ajar().mapel.forEach(function (m) { b.mapel[m.id] = m; }); ajar().tugas.forEach(function (t) { (b.ajar[t[1]] = b.ajar[t[1]] || []).push(t); }); }
  return b;
}
function jpMapel(m, kelas) { var k = m.tk && m.tk[tingkatDari(kelas)]; return k !== undefined ? k : m.jp === '' || m.jp === undefined ? null : +m.jp; }
/* JP mengajar satu pegawai, dipisah per unit: [{ unit, jp, rinci: ['Matematika 5 JP x 3 kelas'] }] dan yang belum bisa dihitung */
function jpMengajar(r, b) {
  var U = {}, belum = [], kosong = {}; (b.ajar[r.ID_Pegawai] || []).forEach(function (t) {
    var m = b.mapel[t[2]]; if (!m) return; if (!t[3]) { belum.push('kelas ' + m.nama + ' belum diisi'); return; }
    var n = jpMapel(m, t[3]), u = b.unit(t[3]); if (u === 'Belum diatur') u = r.Unit_Kerja; if (n === null) { if (!kosong[m.id]) { kosong[m.id] = 1; belum.push('JP ' + m.nama + ' belum diisi'); } return; }
    var x = U[u] = U[u] || { unit: u, jp: 0, o: {} }, k = m.nama + '|' + n; x.jp += n; x.o[k] = (x.o[k] || 0) + 1;
  });
  return { unit: Object.keys(U).sort().map(function (u) { return { unit: u, jp: U[u].jp, rinci: Object.keys(U[u].o).sort().map(function (k) { var a = k.split('|'); return a[0] + ' ' + jpTeks(+a[1]) + ' JP × ' + U[u].o[k] + ' kelas'; }) }; }), belum: belum };
}
/* Jabatan yang tercatat untuk pegawai, apa adanya */
function jabAsli(r, b) { b = b || jpBahan(); return (b.jt[r.ID_Pegawai] || []).map(function (t) { return { jab: t[2], unitAsli: t[3], jpAsli: t[4] }; }); }
/* Baris jabatan + JP mengajar. Satu baris Guru dengan JP khusus menggantikan seluruh hitungan mengajar orang itu;
   bila barisnya lebih dari satu, yang digantikan hanya unit di baris tersebut. */
function jpSusun(asli, r, b) {
  var A = jpMengajar(r, b), sisa = A.unit.slice(), M = [], o = [];
  var ajarKan = function (j, x) { return { jab: j ? j.id : '', nama: j ? j.nama : 'Mengajar', jenis: 'Mengajar', unit: x.unit, jp: x.jp, rinci: x.rinci }; };
  asli.forEach(function (t) { var j = b.jab[t.jab]; if (!j) return; var x = { jab: j.id, nama: j.nama, jenis: j.jenis || '', unit: t.unitAsli || r.Unit_Kerja, beda: !!t.unitAsli, khusus: t.jpAsli !== '' && t.jpAsli !== undefined, baku: j.jp }; x.jp = x.khusus ? +t.jpAsli : j.jp; (x.jenis === 'Mengajar' ? M : o).push(x); });
  if (M.length === 1 && M[0].khusus) { o.unshift(M[0]); sisa = []; A.belum = []; }
  else if (M.length === 1) { if (!sisa.length) o.unshift(Object.assign(M[0], { jp: 0, nol: true })); sisa.reverse().forEach(function (x) { o.unshift(ajarKan(b.jab[M[0].jab], x)); }); sisa = []; }
  else M.reverse().forEach(function (m) { var x = sisa.filter(function (q) { return q.unit === m.unit; })[0]; sisa = sisa.filter(function (q) { return q !== x; }); o.unshift(m.khusus ? m : x ? ajarKan(b.jab[m.jab], x) : Object.assign(m, { jp: 0, nol: true })); });
  sisa.forEach(function (x) { o.push(ajarKan(null, x)); });
  o.belum = A.belum; return o;
}
function jabPegawai(r, b) { b = b || jpBahan(); return jpSusun(jabAsli(r, b), r, b); }
function jpTotal(l, jenis) { return l.reduce(function (n, x) { return n + (jenis === undefined || x.jenis === jenis ? x.jp : 0); }, 0); }
function jpGuru(l) { return l.some(function (x) { return x.jenis === 'Mengajar'; }); }
/* Selisih dari target, hanya untuk yang mengajar */
function jpChip(r) { if (!r.guru) return ''; var d = Math.round((r.total - jpTarget()) * 10) / 10; return '<span class="chip ' + (d < 0 ? 'kuning' : d > 0 ? 'ungu' : 'hijau') + '">' + (d < 0 ? 'Kurang ' + jpTeks(-d) : d > 0 ? 'Lebih ' + jpTeks(d) : 'Sesuai target') + '</span>'; }

var TAB_JP = [['rekap', 'Rekap JP', 'laporan'], ['aturan', 'Ketentuan Jabatan', 'setelan'], ['mapel', 'JP Mapel', 'ajar']];
function tabPegawai(aktif) {
  return '<div class="tab" role="tablist"><a role="tab" href="#/pegawai" aria-selected="' + (aktif === 'daftar') + '">' + ik('pegawai') + 'Daftar Pegawai</a>' + TAB_JP.filter(function (x) { return !yayasan() || x[0] === 'rekap'; }).map(function (x) { return '<button role="tab" data-a="jpTab" data-t="' + x[0] + '" aria-selected="' + (x[0] === aktif) + '">' + ik(x[2]) + x[1] + '</button>'; }).join('') + '</div>';
}
Aksi.jpTab = function (b) { HST.jabatan.tab = b.dataset.t; HST.jabatan.hal = 1; if (Router.kini.id === 'jabatan') Router.gambar(false); else location.hash = '#/jabatan'; };
/* Jabatan tulisan bebas milik pegawai yang belum terhubung ke ketentuan */
function jabLain() {
  var punya = {}, o = {}; jabD().tugas.forEach(function (t) { punya[t[1]] = 1; });
  pegawaiSemua().forEach(function (r) { if (r.Jabatan && !punya[r.ID_Pegawai]) o[r.Jabatan] = (o[r.Jabatan] || 0) + 1; });
  return Object.keys(o).sort().map(function (k) { return { nama: k, n: o[k] }; });
}
function rekapJP() {
  var b = jpBahan(); return pegawaiSemua().filter(function (r) { return r.Status_Kerja === 'Aktif'; }).map(function (r) { var l = jabPegawai(r, b); return { id: r.ID_Pegawai, nip: r.NIP, nama: r.Nama_Lengkap, unit: r.Unit_Kerja, teks: r.Jabatan, l: l, belum: l.belum, guru: jpGuru(l), total: jpTotal(l), cari: l.map(function (x) { return x.nama; }).join(' ') + ' ' + r.Jabatan }; });
}
function rekapTersaring() {
  var s = HST.jabatan, t = jpTarget(), L = rekapJP().filter(function (r) { return (!s.unit || r.unit === s.unit || r.l.some(function (x) { return x.unit === s.unit; })) && (!s.jab || (s.jab === '-' ? !r.l.length : s.jab === '<' ? r.guru && r.total < t : s.jab === '>' ? r.guru && r.total > t : r.l.some(function (x) { return x.jab === s.jab; }))); });
  return saring(L, s, ['nama', 'nip', 'cari']).sort(function (a, b) { return (s.urut === 'banyak' ? b.total - a.total : s.urut === 'sedikit' ? a.total - b.total : 0) || (a.nama < b.nama ? -1 : 1); });
}
/* Jabatan guru yang JP-nya masih tetap: diajak memakai hitungan mengajar */
function jabGuruTetap() { return jabD().daftar.filter(function (j) { return !j.jenis && /guru|pengajar|pendidik|ustad/i.test(j.nama); }); }
/* Mapel yang sudah diajarkan tetapi belum punya JP */
function mapelTanpaJP() { if (!Data.c.ajar) return []; return ajar().mapel.filter(function (m) { return ajar().tugas.some(function (t) { return t[2] === m.id && t[3] && jpMapel(m, t[3]) === null; }); }); }
function pesanJP() {
  var g = jabGuruTetap(), m = jabMengajar() ? mapelTanpaJP() : [];
  var I = Data.c.isian ? Data.c.isian.d.isian.filter(isianDobel) : [];
  return I.map(function (x) { return '<div class="awas">' + ik('awas') + '<span>Isian biodata <b>' + E(x.nama) + '</b> membuat guru mengisi jabatan dua kali. Jabatan sekarang dipilih dari daftar di sini. <button class="tl" data-a="isianStatus" data-id="' + E(x.id) + '" data-v="">Nonaktifkan isian itu</button></span></div>'; }).join('') + g.map(function (j) { return '<div class="awas">' + ik('info') + '<span>JP <b>' + E(j.nama) + '</b> masih sama untuk semua, ' + jpTeks(j.jp) + ' JP. <button class="tl" data-a="jabForm" data-id="' + E(j.id) + '" data-j="Mengajar">Hitung dari mapel dan kelas yang diajar</button></span></div>'; }).join('') +
    (m.length ? '<div class="awas">' + ik('awas') + '<span>' + angka(m.length) + ' mapel yang diajarkan belum punya JP, jadi belum ikut dihitung. ' + (HST.jabatan.tab === 'mapel' ? 'Isi di tabel ini.' : '<button class="tl" data-a="jpTab" data-t="mapel">Isi JP Mapel</button>') + '</span></div>' : '');
}
Hal.jabatan = {
  judul: 'Jabatan & JP', data: ['pegawai', 'jabatan', 'unit', 'ajar', 'kelas'],
  sedangIsi: function () { var a = document.activeElement; return !!(a && a.matches('#isi input[data-mjp]')); },
  render: function () {
    var s = HST.jabatan, d = jabD(); if (yayasan()) s.tab = 'rekap';
    if (s.tab === 'aturan') return kepala('Ketentuan Jabatan', 'JP tiap jabatan dan tugas tambahan menurut ketentuan yayasan. Perubahan langsung memperbarui total semua pemegangnya.') + tabPegawai('aturan') + '<div id="jpI" class="kol"></div>';
    if (s.tab === 'mapel') return kepala('JP Mapel', 'JP per minggu untuk satu kelas. JP mengajar guru = JP mapel × jumlah kelas yang diajar.', '<a class="tb" href="#/ajar">' + ik('ajar') + 'Atur Tugas Guru</a>') + tabPegawai('mapel') +
      saringMapel() + '<div id="jpI" class="kol"></div>';
    if (['-', '<', '>'].indexOf(s.jab) < 0 && !jabCari(s.jab)) s.jab = '';
    return kepala('Rekap JP', 'JP mengajar, jabatan, dan tugas tambahan tiap pegawai aktif, dijumlahkan dari semua unit.', '<button class="tb" data-a="jpUnduh">' + ik('excel', 'ij') + 'Unduh Excel</button>') + tabPegawai('rekap') +
      (yayasan() ? '' : d.daftar.length ? pesanJP() : '<div class="awas">' + ik('info') + '<span>Belum ada ketentuan jabatan. <button class="tl" data-a="jpTab" data-t="aturan">Atur jabatan dulu</button></span></div>') + '<div class="jpk" id="jpK"></div>' +
      '<div class="kartu flt fp">' + cariKotak('jabatan.q', 'Cari nama, NIP, atau jabatan...') + pilihKotak('jabatan.unit', unitDipakai(), 'Semua Unit') + pilihKotak('jabatan.jab', [['-', 'Belum diatur'], ['<', 'Kurang dari target'], ['>', 'Lebih dari target']].concat(jabUrut().map(function (j) { return [j.id, j.nama]; })), 'Semua Jabatan') + pilihKotak('jabatan.urut', [['banyak', 'JP terbanyak'], ['sedikit', 'JP paling sedikit']], 'Urut nama') + '</div><div class="kartu rapat" id="tbl"></div><div id="jpU"></div>';
  },
  /* Di HP, tab yang aktif digeser sampai terlihat */
  pasang: function () { var a = $('#isi .tab [aria-selected=true]'); if (a) a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 40; },
  segar: function () { ({ aturan: segarAturan, mapel: segarMapel }[HST.jabatan.tab] || segarRekap)(); }
};
function segarRekap() {
  var s = HST.jabatan, semua = rekapJP(), isi = semua.filter(function (r) { return r.l.length; }), kurang = semua.filter(function (r) { return r.guru && r.total < jpTarget(); }).length, U = {}, jml = function (j) { return isi.reduce(function (n, r) { return n + jpTotal(r.l, j); }, 0); };
  var K = function (l, v, k) { return '<div class="kartu"><small>' + l + '</small><b>' + v + '</b><span class="sb">' + k + '</span></div>'; };
  $('#jpK').innerHTML = K('Total JP Yayasan', jpTeks(jml()), 'mengajar ' + jpTeks(jml('Mengajar')) + ', jabatan ' + jpTeks(jml('')) + ', tugas tambahan ' + jpTeks(jml('Tambahan'))) + K('Guru Kurang dari ' + jpTeks(jpTarget()) + ' JP', angka(kurang), kurang ? '<button class="tl" data-a="jpSaring" data-j="&lt;">Lihat daftarnya</button>' : 'tidak ada') + K('Belum Diatur', angka(semua.length - isi.length), semua.length > isi.length ? '<button class="tl" data-a="jpSaring" data-j="-">Lihat daftarnya</button>' : 'dari ' + angka(semua.length) + ' pegawai aktif');
  $('#tbl').innerHTML = tabel([['Pegawai', function (r) { return '<b class="nm">' + E(r.nama) + '</b><small>' + (E(r.unit) || 'Belum ada unit') + '</small>'; }, 'ut'], ['Rincian JP', function (r) {
    return (r.l.length ? '<div class="tgs">' + r.l.map(function (x) { return '<span' + (x.jenis ? ' class="' + (x.jenis === 'Mengajar' ? 'aj' : 'tm') + '"' : '') + '><b>' + E(x.nama) + '</b> ' + jpTeks(x.jp) + ' JP' + (x.khusus ? '*' : '') + (x.beda || x.unit !== r.unit ? ' · ' + E(x.unit || 'tanpa unit') : '') + (x.rinci ? '<small>' + E(x.rinci.join(', ')) + '</small>' : x.nol ? '<small>belum ada tugas mengajar</small>' : '') + '</span>'; }).join('') + '</div>' : '<span class="sb">Belum diatur' + (r.teks ? '. Tertulis: ' + E(r.teks) : '') + '</span>') + (r.belum.length ? '<small class="jpb2">' + ik('awas') + E(r.belum.join('; ')) + '</small>' : '');
  }], ['Total JP', function (r) { return r.l.length ? '<span class="jpc"><b class="jpt">' + jpTeks(r.total) + '</b>' + jpChip(r) + '</span>' : '–'; }], ['Aksi', function (r) { return '<button class="tb kc" data-a="jpAtur" data-id="' + E(r.id) + '">' + ik('pensil') + 'Atur</button>'; }, 'kn']].slice(0, yayasan() ? 3 : 4), rekapTersaring(), { st: s, id: 'jabatan', nama: 'pegawai', klik: function (r) { return barisBuka('Pegawai', r.id); }, kosong: s.jab === '-' ? 'Semua pegawai sudah diatur' : 'Pegawai tidak ditemukan', bantu: ' ' });
  isi.forEach(function (r) { r.l.forEach(function (x) { var k = x.unit || 'Belum ada unit', u = U[k] = U[k] || { nama: k, jp: 0, aj: 0, tm: 0, o: {} }; u.jp += x.jp; if (x.jenis === 'Mengajar') u.aj += x.jp; if (x.jenis === 'Tambahan') u.tm += x.jp; u.o[r.id] = 1; }); });
  var L = Object.keys(U).sort().map(function (k) { return U[k]; });
  $('#jpU').innerHTML = (isi.some(function (r) { return r.l.some(function (x) { return x.khusus; }); }) ? '<p class="ket">' + ik('info') + '<span>Tanda * berarti JP-nya diisi khusus untuk pegawai itu, tidak mengikuti hitungan atau ketentuan.</span></p>' : '') + (L.length > 1 ? '<div class="kartu rapat"><div class="kj ps"><div><h2>Total per Unit</h2><p>Pegawai yang bertugas di dua unit dihitung di keduanya, JP-nya terpisah.</p></div></div>' + tabel([['Unit', function (u) { return '<b class="nm">' + E(u.nama) + '</b>'; }, 'ut'], ['Pegawai', function (u) { return angka(Object.keys(u.o).length); }], ['Mengajar', function (u) { return jpTeks(u.aj); }], ['Tugas Tambahan', function (u) { return jpTeks(u.tm); }], ['Total JP', function (u) { return '<b class="jpt">' + jpTeks(u.jp) + '</b>'; }]], L, { st: { hal: 1 }, per: 100, nama: 'unit' }) + '</div>' : '');
}
function segarAturan() {
  var d = jabD(), n = {}, L = jabLain(), J = jabUrut(); d.tugas.forEach(function (t) { var g = orang('Pegawai', t[1]); if (g && g.Status_Kerja === 'Aktif') (n[t[2]] = n[t[2]] || {})[t[1]] = 1; });
  var tb = function (a, j, i, t, k) { return '<button class="tb kc' + (k || '') + '" data-a="' + a + '" data-id="' + E(j.id) + '">' + ik(i) + t + '</button>'; };
  var kartu = function (judul, ket, jenis, tombol, l, kosong, bantu) { return '<div class="kartu rapat"><div class="kj ps"><div><h2>' + judul + '</h2><p>' + ket + '</p></div><button class="tb utama" data-a="jabForm" data-j="' + jenis + '">' + ik('tambah') + tombol + '</button></div>' + tabel([['Nama', function (j) { return '<b class="nm">' + E(j.nama) + '</b>'; }, 'ut'], ['JP', function (j) { return j.jenis === 'Mengajar' ? '<span class="chip ungu">Dihitung dari mengajar</span>' : '<b class="jpt">' + jpTeks(j.jp) + '</b>'; }], ['Pemegang', function (j) { return angka(Object.keys(n[j.id] || {}).length) + ' pegawai'; }], ['Aksi', function (j) { return '<div class="ak">' + tb('jabPegawai', j, 'pegawai', 'Pegawai') + tb('jabForm', j, 'pensil', 'Edit') + tb('jabHapus', j, 'hapus', 'Hapus', ' tepi') + '</div>'; }, 'kn']], l, { st: { hal: 1 }, per: 200, nama: 'data', kosong: kosong, bantu: bantu }) + '</div>'; };
  $('#jpI').innerHTML = pesanJP() + '<div class="kartu jtg"><div><small>Target JP guru per minggu</small><b>' + jpTeks(jpTarget()) + ' JP</b><span class="sb">Pembanding total JP guru di Rekap, termasuk tugas tambahan.</span></div><button class="tb" data-a="jpTargetForm">' + ik('pensil') + 'Edit target</button></div>' +
    '<div class="kartu jtg"><div><h2>Guru memilih jabatannya sendiri</h2><span class="sb">Di Biodata Saya, guru mencentang jabatan dan tugas dari daftar di bawah, lalu langsung masuk Rekap JP. Matikan setelah semua terisi.</span></div>' + saklarKecil('jabMandiri', '', d.mandiri !== false, 'Guru boleh memilih jabatannya sendiri') + '</div>' +
    kartu('Jabatan', 'Pekerjaan pokok, misalnya Guru atau Kepala Sekolah.', '', 'Tambah Jabatan', J.filter(function (j) { return j.jenis !== 'Tambahan'; }), 'Belum ada jabatan', 'Mulai dari Guru, lalu pilih JP dihitung dari mengajar.') +
    kartu('Tugas Tambahan', 'Ditambahkan ke JP pokok, misalnya Kesiswaan 2 JP atau Wali Kelas 2 JP.', 'Tambahan', 'Tambah Tugas', J.filter(function (j) { return j.jenis === 'Tambahan'; }), 'Belum ada tugas tambahan', 'Klik Tambah Tugas, misalnya Kesiswaan 2 JP.') +
    (L.length ? '<div class="kartu rapat"><div class="kj ps"><div><h2>Jabatan Lama yang Belum Terhubung</h2><p>Sudah tertulis di data pegawai, tetapi belum punya JP. Hubungkan supaya ikut dihitung.</p></div></div>' + tabel([['Jabatan', function (x) { return '<b class="nm">' + E(x.nama) + '</b>'; }, 'ut'], ['Pegawai', function (x) { return angka(x.n); }], ['Aksi', function (x) { return '<button class="tb kc" data-a="jabHubung" data-n="' + E(x.nama) + '">' + ik('tambah') + 'Hubungkan</button>'; }, 'kn']], L, { st: { hal: 1 }, per: 200, nama: 'jabatan' }) + '</div>' : '');
}
Aksi.jpSaring = function (b) { Object.assign(HST.jabatan, { jab: b.dataset.j, q: '', unit: '', hal: 1 }); Router.gambar(false); };
function simpanJab(aksi, p, b, pesan) {
  return sibuk(b, API.tulis(aksi, p).then(function (x) {
    (x.data.pegawai || []).forEach(function (r) { Data.ubahOrang('pegawai', r); Bio.rec(r.ID_Pegawai, orang('Pegawai', r.ID_Pegawai)); });
    Data.isi('jabatan', { target: x.data.target, mandiri: x.data.mandiri, daftar: x.data.daftar, tugas: x.data.tugas }, x.versi ? x.versi.b.jabatan : ''); Data.setelahTulis(x, ['jabatan', 'pegawai']); tutupLapis(true); if (Router.kini.id === 'jabatan') Router.gambar(false); toast(pesan);
  }).catch(gagal));
}
var KAKI_SIMPAN = '<button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>';
function jpSah(v, wajib) { v = v.trim(); return v ? /^\d{1,3}([.,]\d)?$/.test(v) && parseFloat(v.replace(',', '.')) <= 100 : !wajib; }

/* ---------- JP tiap mapel: kolom utama tersimpan begitu diisi, pengecualian per tingkat lewat dialog ---------- */
/* Server sebelum 1.16 belum menyimpan unit mapel; filternya lalu hanya melihat kelas yang diajar */
function mapelBisaUnit() { return !ajar().mapel.length || ajar().mapel[0].unit !== undefined; }
function unitMapelPilihan() { var o = {}, l = unitResmi(); (l.length ? l : unitDipakai()).forEach(function (u) { o[u] = 1; }); ajar().mapel.forEach(function (m) { (m.unit || []).forEach(function (u) { o[u] = 1; }); }); return Object.keys(o).sort(); }
/* { id mapel: { unit: 1 } } — yang ditandai admin ditambah unit kelas yang benar-benar diajar */
function petaUnitMapel() {
  var p = petaUnit(), o = {}; ajar().mapel.forEach(function (m) { o[m.id] = {}; (m.unit || []).forEach(function (u) { o[m.id][u] = 1; }); });
  ajar().tugas.forEach(function (t) { var u = t[3] && p(t[3]); if (u && u !== 'Belum diatur' && o[t[2]]) o[t[2]][u] = 1; }); return o;
}
/* Saringan mapel, dipakai bersama oleh JP Mapel dan Mapel & Jadwal; pilihannya ikut terbawa di antara keduanya */
function saringMapel(tombol) { return '<div class="kartu flt mpf">' + cariKotak('jabatan.mq', 'Cari mata pelajaran...') + pilihKotak('jabatan.mu', unitMapelPilihan().concat(mapelBisaUnit() ? [['-', 'Belum ditandai unitnya']] : []), 'Semua Unit') + '<div class="tbs">' + (mapelBisaUnit() ? '<button class="tb" data-a="mapelUnit">' + ik('pensil') + 'Atur Mapel per Unit</button>' : '') + (tombol || '') + '</div></div>'; }
function mapelTersaring() {
  var s = HST.jabatan, d = ajar(), U = petaUnitMapel(), p = petaUnit(), cari = s.mq.trim().toLowerCase(), unit = s.mu && s.mu !== '-' ? s.mu : '';
  return {
    unit: unit, di: function (kelas) { return !unit || p(kelas) === unit; },
    daftar: d.mapel.filter(function (m) { return (!s.mu || (s.mu === '-' ? !Object.keys(U[m.id]).length : U[m.id][s.mu])) && (!cari || (m.nama + ' ' + m.kode).toLowerCase().indexOf(cari) >= 0); }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; }),
    kolom: ['Unit', function (m) { var u = Object.keys(U[m.id]).sort(); return u.length ? '<div class="tgs">' + u.map(function (x) { return '<span>' + E(x) + '</span>'; }).join('') + '</div>' : '<span class="sb">Belum ditandai</span>'; }],
    kosong: unit && !cari ? 'Belum ada mapel untuk ' + unit : d.mapel.length ? 'Mapel tidak ditemukan' : 'Belum ada mata pelajaran', bantu: 'Klik Atur Mapel per Unit, lalu centang mapel yang dipakai unit ini.'
  };
}
function segarMapel() {
  var d = ajar(), g = {}, k = {}, F = mapelTersaring();
  d.tugas.forEach(function (t) { if (t[3] && !F.di(t[3])) return; (g[t[2]] = g[t[2]] || {})[t[1]] = 1; if (t[3]) (k[t[2]] = k[t[2]] || {})[t[3]] = 1; });
  var kol = [['Mata Pelajaran', function (m) { return '<b class="nm">' + E(m.nama) + '</b>'; }, 'ut'], F.kolom, ['JP per minggu', function (m) { return '<input class="mjp" data-mjp="' + E(m.id) + '" inputmode="decimal" maxlength="5" value="' + E(jpIsi(m.jp)) + '" placeholder="–" aria-label="JP per minggu ' + E(m.nama) + '" autocomplete="off">'; }], ['Beda per tingkat', function (m) { var t = Object.keys(m.tk || {}); return '<button class="tl" data-a="mapelTingkat" data-id="' + E(m.id) + '">' + (t.length ? t.map(function (x) { return 'Kelas ' + x + ': ' + jpTeks(m.tk[x]); }).join(', ') : 'Atur') + '</button>'; }], ['Dipakai', function (m) { return angka(Object.keys(g[m.id] || {}).length) + ' guru, ' + angka(Object.keys(k[m.id] || {}).length) + ' kelas'; }]];
  $('#jpI').innerHTML = pesanJP() + (jabMengajar() || jabGuruTetap().length ? '' : '<div class="awas">' + ik('info') + '<span>JP mengajar baru dijumlahkan setelah ada jabatan dengan JP dihitung dari mengajar. <button class="tl" data-a="jpTab" data-t="aturan">Tambahkan jabatan Guru</button></span></div>') +
    '<div class="kartu rapat">' + tabel(kol, F.daftar, { st: { hal: 1 }, per: 300, nama: 'mapel', kosong: F.kosong, bantu: F.unit ? F.bantu : d.mapel.length ? ' ' : 'Tambahkan di menu Mapel & Jadwal, lalu isi siapa mengajar kelas mana di tab Tugas Guru.' }) + '</div>' +
    '<p class="ket">' + ik('info') + '<span>Mapel yang sama di SD dan SMP tetapi JP-nya berbeda: isi lewat Beda per tingkat. Contoh: kelas 1–6 diisi JP SD, kelas 7–9 diisi JP SMP.</span></p>';
}
/* Menandai mapel milik satu unit, banyak sekaligus */
Aksi.mapelUnit = function () {
  var l = unitMapelPilihan(), s = HST.jabatan; if (!l.length) return toast('Belum ada unit. Tambahkan dulu di Kelola Unit.', 'galat'); if (!ajar().mapel.length) return toast('Belum ada mata pelajaran.', 'galat');
  var M = ajar().mapel.slice().sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  var d = buka(kepalaDialog('Mapel per Unit', 'Centang mapel yang dipakai unit ini. Satu mapel boleh dipakai beberapa unit.') + '<form data-s="mapelUnitSimpan"><div class="di"><div class="fd"><label for="mn">Unit</label><select id="mn" name="unit">' + opsi(l, s.mu && s.mu !== '-' ? s.mu : l[0]) + '</select></div><label class="cb"><input type="checkbox" id="ms"><span>Pilih semua mapel</span></label><div class="upg" id="ml"></div></div><footer class="df"><span class="sb" id="mh"></span>' + KAKI_SIMPAN);
  var hit = function () { var c = $$('#ml input', d), n = c.filter(function (x) { return x.checked; }).length; $('#mh', d).textContent = n + ' mapel dipilih'; $('#ms', d).checked = n === c.length; };
  /* Yang kelasnya sudah diajar di unit ini otomatis termasuk, jadi centangnya dikunci */
  var U = petaUnitMapel(), isi = function () { var u = $('#mn', d).value; $('#ml', d).innerHTML = M.map(function (m) { var tanda = m.unit.indexOf(u) >= 0, ajarDi = U[m.id][u] && !tanda, lain = Object.keys(U[m.id]).filter(function (x) { return x !== u; }).sort(); return '<label><input type="checkbox" value="' + E(m.id) + '"' + (tanda || ajarDi ? ' checked' : '') + (ajarDi ? ' disabled' : '') + '><span><b>' + E(m.nama) + '</b><small>' + [ajarDi ? 'Sudah diajarkan di unit ini' : '', lain.length ? 'Juga di ' + E(lain.join(', ')) : '', tanda || ajarDi || lain.length ? '' : 'Belum ditandai'].filter(Boolean).join(' · ') + '</small></span></label>'; }).join(''); hit(); };
  $('#mn', d).addEventListener('change', isi); $('#ml', d).addEventListener('change', hit); $('#ms', d).addEventListener('change', function () { var v = this.checked; $$('#ml input', d).forEach(function (x) { if (!x.disabled) x.checked = v; }); hit(); }); isi();
};
Aksi.mapelUnitSimpan = function (f, b) {
  var m = [], k = [], u = f.unit.value; $$('#ml input', f).forEach(function (c) { if (c.checked !== c.defaultChecked) (c.checked ? m : k).push(c.value); }); if (!m.length && !k.length) return tutupLapis();
  sibuk(b, API.tulis('mapel.unit', { unit: u, masuk: m, keluar: k }).then(function (x) { terapkanAjar(x); tutupLapis(true); HST.jabatan.mu = u; if (Router.kini.id === 'jabatan' || Router.kini.id === 'ajar') Router.gambar(false); toast('Mapel ' + u + ' tersimpan'); }).catch(gagal));
};
function simpanMapelJp(p, b, pesan) { return API.tulis('mapel.jp', p, b ? undefined : { diam: true }).then(function (x) { terapkanAjar(x); if (pesan) toast(pesan); return x; }); }
document.addEventListener('change', function (e) {
  var el = e.target, id = el.dataset && el.dataset.mjp; if (!id) return; var m = ajar().mapel.filter(function (x) { return x.id === id; })[0];
  if (!jpSah(el.value)) { el.setAttribute('aria-invalid', 'true'); return toast('Isi JP dengan angka 0 sampai 100.', 'galat'); } el.removeAttribute('aria-invalid');
  simpanMapelJp({ id: id, jp: el.value.trim() }, null, 'JP ' + m.nama + ' tersimpan').then(function () { if (Router.kini.id === 'jabatan' && HST.jabatan.tab === 'mapel' && !Hal.jabatan.sedangIsi()) segarMapel(); }, function (er) { if (!Sesi.boot) return; if (document.contains(el)) el.value = jpIsi(m.jp); gagal(er); });
});
document.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || !e.target.dataset || !e.target.dataset.mjp) return; e.preventDefault(); var l = $$('[data-mjp]'), n = l[l.indexOf(e.target) + 1]; if (n) { n.focus(); n.select(); } else e.target.blur(); });
Aksi.mapelTingkat = function (b) {
  var m = ajar().mapel.filter(function (x) { return x.id === b.dataset.id; })[0], t = {}; Data.c.kelas.d.kelas.forEach(function (k) { if (k.tahun === Data.c.kelas.d.tahun && k.status === 'Aktif' && k.tingkat) t[k.tingkat] = 1; }); Object.keys(m.tk || {}).forEach(function (x) { t[x] = 1; });
  buka(kepalaDialog('JP per tingkat', m.nama) + '<form data-s="mapelTingkatSimpan" data-id="' + E(m.id) + '" novalidate><div class="di"><p class="sb">Isi hanya tingkat yang berbeda. Yang kosong memakai ' + (m.jp === '' ? 'JP per minggu di tabel, yang sekarang belum diisi' : jpTeks(+m.jp) + ' JP') + '.</p><div class="jtk">' + Object.keys(t).map(Number).sort(function (a, c) { return a - c; }).map(function (x) { return '<div class="fd"><label for="tk' + x + '">Kelas ' + x + '</label><input id="tk' + x + '" data-tk="' + x + '" inputmode="decimal" maxlength="5" value="' + E(jpIsi((m.tk || {})[x])) + '" placeholder="' + (m.jp === '' ? '–' : jpTeks(+m.jp)) + '" autocomplete="off"></div>'; }).join('') + '</div></div><footer class="df">' + KAKI_SIMPAN, 'kecil');
};
Aksi.mapelTingkatSimpan = function (f, b) {
  var o = {}, salah = null; $$('[data-tk]', f).forEach(function (i) { if (!salah && !jpSah(i.value)) salah = i; o[i.dataset.tk] = i.value.trim(); }); if (salah) { salah.focus(); return toast('Isi JP dengan angka 0 sampai 100.', 'galat'); }
  sibuk(b, simpanMapelJp({ id: f.dataset.id, tingkat: o }, b).then(function () { tutupLapis(true); if (Router.kini.id === 'jabatan') Router.gambar(false); toast('JP per tingkat tersimpan'); }).catch(gagal));
};

/* ---------- Ketentuan ---------- */
Aksi.jabMandiri = function (b) { var v = b.getAttribute('aria-checked') !== 'true'; simpanJab('jabatan.mandiri', { boleh: v }, b, v ? 'Guru bisa memilih jabatannya' : 'Pengisian jabatan oleh guru ditutup'); };
Aksi.jpTargetForm = function () { buka(kepalaDialog('Target JP guru') + '<form data-s="jpTargetSimpan" novalidate><div class="di"><div class="fd"><label for="jt">JP per minggu</label><input id="jt" name="jp" inputmode="decimal" maxlength="5" value="' + E(jpIsi(jpTarget())) + '" autocomplete="off"></div></div><footer class="df">' + KAKI_SIMPAN, 'kecil'); $('#jt').select(); };
Aksi.jpTargetSimpan = function (f, b) { if (!jpSah(f.jp.value, true) || parseFloat(f.jp.value) < 1) { f.jp.focus(); return toast('Isi target dengan angka 1 sampai 100.', 'galat'); } simpanJab('jabatan.target', { jp: f.jp.value }, b, 'Target JP tersimpan'); };
var JENIS_JAB = [['', 'Jabatan, JP tetap'], ['Mengajar', 'Guru, JP dihitung dari mapel dan kelas yang diajar'], ['Tambahan', 'Tugas tambahan, JP tetap']];
function kotakJenis(jenis, jp) { return '<div class="fd"><label for="je">Cara menghitung</label><select id="je" name="jenis">' + opsi(JENIS_JAB, jenis) + '</select></div><div class="fd" id="jjK"><label for="jj">Jumlah JP</label><input id="jj" name="jp" inputmode="decimal" maxlength="5" value="' + E(jpIsi(jp)) + '" placeholder="Contoh: 2" autocomplete="off"><p class="sb">Dipakai semua pemegangnya, kecuali yang JP-nya diisi khusus.</p></div><p class="sb" id="jjM">JP tiap guru mengikuti JP Mapel × jumlah kelas di Tugas Guru, jadi bisa berbeda-beda.</p>'; }
function pasangJenis() { var e = $('#je'), f = function () { var m = e.value === 'Mengajar'; $('#jjK').hidden = m; $('#jjM').hidden = !m; }; e.addEventListener('change', f); f(); return f; }
function jabFormSah(f) { if (f.nama.value.trim().length < 2) { f.nama.focus(); toast('Nama minimal 2 karakter.', 'galat'); return false; } if (f.jenis.value !== 'Mengajar' && !f.jp.disabled && !jpSah(f.jp.value, true)) { f.jp.focus(); toast('Isi JP dengan angka 0 sampai 100.', 'galat'); return false; } return true; }
Aksi.jabForm = function (b) {
  var j = jabCari(b.dataset.id) || { id: '', nama: '', jp: '', jenis: '' }, jenis = b.dataset.j || j.jenis || '', apa = jenis === 'Tambahan' ? 'Tugas Tambahan' : 'Jabatan';
  buka(kepalaDialog((j.id ? 'Edit ' : 'Tambah ') + apa) + '<form data-s="jabSimpan" data-id="' + E(j.id) + '" novalidate><div class="di"><div class="fd"><label for="jn">Nama</label><input id="jn" name="nama" maxlength="60" value="' + E(j.nama) + '" placeholder="Contoh: ' + (jenis === 'Tambahan' ? 'Kesiswaan' : 'Guru') + '" autocomplete="off"></div>' + kotakJenis(jenis, j.jenis === 'Mengajar' ? '' : j.jp) + '</div><footer class="df">' + KAKI_SIMPAN, 'kecil'); pasangJenis(); $('#jn').focus();
};
Aksi.jabSimpan = function (f, b) { if (jabFormSah(f)) simpanJab('jabatan.simpan', { id: f.dataset.id, nama: f.nama.value, jp: f.jp.value, jenis: f.jenis.value }, b, f.nama.value.trim() + ' tersimpan'); };
Aksi.jabHapus = function (b) {
  var j = jabCari(b.dataset.id), n = jabD().tugas.filter(function (t) { return t[2] === j.id; }).length;
  buka(kepalaDialog('Hapus ' + j.nama) + '<form data-s="jabBuang" data-id="' + E(j.id) + '"><div class="di"><p>' + (n ? 'Dipegang <b>' + angka(n) + '</b> pegawai. Pilih penggantinya, atau lepaskan dari mereka.' : 'Belum dipegang siapa pun. Aman dihapus.') + '</p>' + (n ? '<div class="fd"><label for="jg">Ganti dengan</label><select id="jg" name="ke">' + opsi(jabUrut().filter(function (x) { return x.id !== j.id; }).map(function (x) { return [x.id, jabLabel(x)]; }), '', 'Lepaskan saja') + '</select></div>' : '') + '</div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb bahaya" type="submit">Hapus</button></footer></form>', 'kecil');
};
Aksi.jabBuang = function (f, b) { simpanJab('jabatan.hapus', { id: f.dataset.id, ke: f.ke ? f.ke.value : '' }, b, 'Dihapus'); };
Aksi.jabHubung = function (b) {
  var t = b.dataset.n, tebak = jabD().daftar.filter(function (j) { return t.toLowerCase().indexOf(j.nama.toLowerCase()) === 0; })[0];
  buka(kepalaDialog('Hubungkan jabatan', 'Semua pegawai berjabatan "' + t + '" mendapat jabatan ini.') + '<form data-s="jabHubungkan" data-n="' + E(t) + '" novalidate><div class="di"><div class="fd"><label for="jh">Jabatan resmi</label><input id="jh" name="nama" maxlength="60" list="dlB" value="' + E(tebak ? tebak.nama : t) + '" autocomplete="off"><datalist id="dlB">' + jabUrut().map(function (j) { return '<option value="' + E(j.nama) + '">'; }).join('') + '</datalist><p class="sb">Pilih yang sudah ada, atau tulis nama baru. Tulisan jabatan di data pegawai ikut berganti menjadi nama ini.</p></div>' + kotakJenis(/guru/i.test(t) ? 'Mengajar' : '', '') + '</div><footer class="df">' + KAKI_SIMPAN, 'kecil');
  var n = $('#jh'), p = $('#jj'), e = $('#je'), jenis = pasangJenis(), cek = function () { var j = jabD().daftar.filter(function (x) { return x.nama.toLowerCase() === n.value.trim().toLowerCase(); })[0]; if (j) { p.value = jpIsi(j.jp); e.value = j.jenis || ''; } else if (p.disabled) p.value = ''; p.disabled = e.disabled = !!j; jenis(); }; n.addEventListener('input', cek); cek();
};
Aksi.jabHubungkan = function (f, b) { if (jabFormSah(f)) simpanJab('jabatan.daftar', { teks: f.dataset.n, nama: f.nama.value, jp: f.jp.value, jenis: f.jenis.value }, b, f.dataset.n + ' dihubungkan'); };

/* ---------- Banyak pegawai untuk satu jabatan ---------- */
Aksi.jabPegawai = function (b) {
  var j = jabCari(b.dataset.id), punya = {}; jabD().tugas.forEach(function (t) { if (t[2] === j.id) punya[t[1]] = 1; });
  var P = pegawaiSemua().filter(function (r) { return r.Status_Kerja === 'Aktif' || punya[r.ID_Pegawai]; }).sort(function (a, c) { return (punya[c.ID_Pegawai] || 0) - (punya[a.ID_Pegawai] || 0) || (a.Nama_Lengkap < c.Nama_Lengkap ? -1 : 1); });
  var d = buka(kepalaDialog(jabLabel(j), 'Centang pegawai yang memegang jabatan ini. Jabatan lain yang mereka pegang tidak berubah.') + '<form data-s="jabIsi" data-id="' + E(j.id) + '"><div class="di"><label class="cari">' + ik('cari') + '<input type="search" id="jq" placeholder="Cari nama, jabatan, atau unit..." aria-label="Cari pegawai" autocomplete="off"></label><label class="cb"><input type="checkbox" id="js"><span>Pilih semua yang tampil</span></label><div class="upg">' + P.map(function (r) { return '<label data-q="' + E((r.Nama_Lengkap + ' ' + r.Jabatan + ' ' + r.Unit_Kerja).toLowerCase()) + '"><input type="checkbox" value="' + E(r.ID_Pegawai) + '"' + (punya[r.ID_Pegawai] ? ' checked' : '') + '><span><b>' + E(r.Nama_Lengkap) + '</b><small>' + E([r.Jabatan || 'Belum ada jabatan', r.Unit_Kerja || 'Belum ada unit', r.Status_Kerja === 'Aktif' ? '' : 'Nonaktif'].filter(Boolean).join(' · ')) + '</small></span></label>'; }).join('') + '</div></div><footer class="df"><span class="sb" id="uh"></span>' + KAKI_SIMPAN);
  var L = $$('.upg label', d), tampak = function () { return L.filter(function (l) { return !l.hidden; }); }, hit = function () { $('#uh', d).textContent = $$('.upg :checked', d).length + ' pegawai dipilih'; var t = tampak(); $('#js', d).checked = t.length > 0 && t.every(function (l) { return l.firstChild.checked; }); }; hit();
  $('.upg', d).addEventListener('change', hit); $('#js', d).addEventListener('change', function () { var v = this.checked; tampak().forEach(function (l) { l.firstChild.checked = v; }); hit(); });
  $('#jq', d).addEventListener('input', function () { var q = this.value.trim().toLowerCase(); L.forEach(function (l) { l.hidden = l.dataset.q.indexOf(q) < 0; }); hit(); });
};
Aksi.jabIsi = function (f, b) { var m = [], k = []; $$('.upg input', f).forEach(function (c) { if (c.checked !== c.defaultChecked) (c.checked ? m : k).push(c.value); }); if (!m.length && !k.length) return tutupLapis(); simpanJab('jabatan.isi', { id: f.dataset.id, masuk: m, keluar: k }, b, 'Pemegang ' + jabCari(f.dataset.id).nama + ' diperbarui'); };

/* ---------- Jabatan satu pegawai ---------- */
function barisJab(x, r) {
  var un = unitResmi(); if (!un.length) un = unitDipakai(); if (x.unitAsli && un.indexOf(x.unitAsli) < 0) un = un.concat(x.unitAsli);
  return '<fieldset class="jpb"><legend class="sr">Jabatan</legend><select name="jab" aria-label="Jabatan">' + '<option value="">Pilih jabatan atau tugas</option>' + [['Jabatan', false], ['Tugas tambahan', true]].map(function (k) { var l = jabUrut().filter(function (j) { return (j.jenis === 'Tambahan') === k[1]; }); return l.length ? '<optgroup label="' + k[0] + '">' + opsi(l.map(function (j) { return [j.id, jabLabel(j)]; }), x.jab) + '</optgroup>' : ''; }).join('') + '</select><select name="unit" aria-label="Unit">' + opsi(un, x.unitAsli, 'Unit: ' + (r.Unit_Kerja || 'belum ada')) + '</select><input name="jp" inputmode="decimal" maxlength="5" aria-label="JP, kosong berarti ikut ketentuan" value="' + E(jpIsi(x.jpAsli)) + '" autocomplete="off"><button type="button" class="ib" data-a="jpBuang" aria-label="Hapus jabatan ini">' + ik('hapus') + '</button></fieldset>';
}
function hitungJP() {
  var f = $('#fjp'); if (!f) return; var r = orang('Pegawai', f.dataset.id), b = jpBahan(), A = jpMengajar(r, b), l = [];
  $$('fieldset', f).forEach(function (x) { var j = jabCari($('[name=jab]', x).value), i = $('[name=jp]', x), u = $('[name=unit]', x).value; i.placeholder = !j ? 'JP' : j.jenis === 'Mengajar' ? jpTeks(jpTotal(u ? A.unit.filter(function (q) { return q.unit === u; }) : A.unit)) : jpTeks(j.jp); if (j) l.push({ jab: j.id, unitAsli: u, jpAsli: i.value.trim() && jpSah(i.value) ? i.value.trim().replace(',', '.') : '' }); });
  var o = jpSusun(l, r, b), aj = jpTotal(o, 'Mengajar'), tm = jpTotal(o, 'Tambahan'); $('#jpS').textContent = jpTeks(jpTotal(o)) + ' JP';
  $('#jpR').innerHTML = b.aktif ? '<b>Mengajar ' + jpTeks(jpTotal(A.unit)) + ' JP</b>: ' + (E([].concat.apply([], A.unit.map(function (x) { return x.rinci.map(function (q) { return q + (A.unit.length > 1 ? ' (' + x.unit + ')' : ''); }); })).join(', ')) || 'belum ada tugas mengajar yang terhitung') + (A.belum.length ? '. ' + E(A.belum.join('; ')) : '') + '. <a class="tl" href="#/ajar">Ubah tugas mengajar</a>' : ''; $('#jpR').hidden = !b.aktif;
}
Aksi.jpAtur = function (b) {
  if (!jabD().daftar.length) { Aksi.jpTab({ dataset: { t: 'aturan' } }); return toast('Tambahkan ketentuan jabatan dulu.', 'galat'); }
  var r = orang('Pegawai', b.dataset.id), l = jabAsli(r); if (!l.length) l = [{ jab: '', unitAsli: '' }];
  var d = buka(kepalaDialog('Jabatan dan JP', r.Nama_Lengkap) + '<form id="fjp" data-s="jpSimpan" data-id="' + E(r.ID_Pegawai) + '" novalidate><div class="di"><p class="jpr" id="jpR"></p><div id="jpL">' + l.map(function (x) { return barisJab(x, r); }).join('') + '</div><button type="button" class="tb" data-a="jpTambah">' + ik('tambah') + 'Tambah jabatan atau tugas</button><p class="sb">Kolom JP boleh kosong, artinya ikut hitungan atau ketentuan. Isi hanya bila JP pegawai ini berbeda.</p></div><footer class="df"><span class="jpj">Total <b id="jpS"></b></span>' + KAKI_SIMPAN);
  d.addEventListener('input', hitungJP); d.addEventListener('change', hitungJP); hitungJP();
};
Aksi.jpTambah = function () { var r = orang('Pegawai', $('#fjp').dataset.id); $('#jpL').insertAdjacentHTML('beforeend', barisJab({ jab: '', unitAsli: '' }, r)); hitungJP(); $$('#jpL [name=jab]').pop().focus(); };
Aksi.jpBuang = function (b) { b.closest('fieldset').remove(); hitungJP(); };
Aksi.jpSimpan = function (f, b) {
  var r = orang('Pegawai', f.dataset.id), dua = {}, salah = null, l = [];
  $$('fieldset', f).forEach(function (x) { var j = $('[name=jab]', x), u = $('[name=unit]', x).value, i = $('[name=jp]', x); if (salah || !j.value && !i.value.trim() && !u) return; if (!j.value) return salah = [j, 'Pilih jabatannya.']; if (!jpSah(i.value)) return salah = [i, 'Isi JP dengan angka 0 sampai 100.']; var k = j.value + '|' + (u || r.Unit_Kerja); if (dua[k]) return salah = [j, 'Jabatan yang sama di unit yang sama tertulis dua kali.']; dua[k] = 1; l.push({ jabatan: j.value, unit: u, jp: i.value.trim() }); });
  if (salah) { salah[0].focus(); return toast(salah[1], 'galat'); } simpanJab('jabatan.pegawai', { id: r.ID_Pegawai, daftar: l }, b, 'Jabatan ' + r.Nama_Lengkap + ' tersimpan');
};

/* ---------- Unduh: rekap per pegawai, rincian per jabatan, dan ketentuan ---------- */
Aksi.jpUnduh = function () {
  var L = rekapTersaring(), R = [], t = jpTarget(); if (!L.length) return toast('Tidak ada data untuk diunduh.', 'galat');
  L.forEach(function (r) { r.l.forEach(function (x) { R.push([r.nip, r.nama, x.nama, x.jenis || 'Jabatan', x.unit, x.jp, x.khusus ? 'Khusus' : x.rinci ? x.rinci.join(', ') : x.nol ? 'Belum ada tugas mengajar' : 'Ketentuan']); }); });
  Ekspor.unduh(Ekspor.buku([{ nama: 'Rekap JP', head: ['NIP', 'Nama', 'Unit Kerja', 'JP Mengajar', 'JP Jabatan', 'JP Tugas Tambahan', 'Total JP', 'Selisih Target ' + jpTeks(t), 'Rincian', 'Catatan'], rows: L.map(function (r) { return [r.nip, r.nama, r.unit].concat(r.l.length ? [jpTotal(r.l, 'Mengajar'), jpTotal(r.l, ''), jpTotal(r.l, 'Tambahan'), r.total, r.guru ? r.total - t : ''] : ['', '', '', '', ''], [r.l.map(function (x) { return x.nama + ' ' + jpTeks(x.jp); }).join(', ') || 'Belum diatur', r.belum.join('; ')]); }), lebar: [22, 36, 20, 13, 12, 19, 10, 18, 46, 40] }, { nama: 'Rincian', head: ['NIP', 'Nama', 'Jabatan atau Tugas', 'Jenis', 'Unit', 'JP', 'Dasar JP'], rows: R, lebar: [22, 36, 26, 12, 20, 8, 50] }, { nama: 'Ketentuan', head: ['Nama', 'Jenis', 'JP'], rows: jabUrut().map(function (j) { return [j.nama, j.jenis || 'Jabatan', j.jenis === 'Mengajar' ? 'Dihitung' : j.jp]; }), lebar: [30, 14, 10] }]), 'Rekap JP ' + kiniWIB().slice(0, 10) + '.xlsx'); toast(angka(L.length) + ' pegawai diunduh');
};
/* Dari halaman identitas ke rekap pegawai itu */
Aksi.jpKe = function (b) { Object.assign(HST.jabatan, { tab: 'rekap', q: orang('Pegawai', b.dataset.id).Nama_Lengkap, unit: '', jab: '', hal: 1 }); location.hash = '#/jabatan'; };
