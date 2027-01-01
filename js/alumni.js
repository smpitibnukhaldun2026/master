/* alumni.js — daftar alumni per angkatan, kelulusan massal, dan proses siswa keluar. */
function alumniAwal(o) { return Object.assign({ q: '', angkatan: '', dari: '', sampai: '', jenis: '', unit: '', hal: 1 }, o); }
HST.alumni = alumniAwal(); HST.lulus = { q: '', tingkat: '', kelas: '', angkatan: '', tanggal: '', kecuali: {}, putus: {}, lihat: '', hal: 1 };
/* Unit sebuah kelas; kelas lama yang sudah tidak terdaftar mengikuti tingkatnya */
function petaUnit() {
  var k = Data.c.kelas.d, n = {}, t = {}; k.kelas.forEach(function (x) { t[x.tingkat] = x.oto || ''; if (!n[x.nama] || x.tahun === k.tahun) n[x.nama] = x.unit || x.oto || ''; });
  return function (nama) { return n[nama] || t[tingkatDari(nama)] || 'Belum diatur'; };
}
/* Semua unit yang punya kelas, walau orangnya belum ada, ditambah unit dari daftar orang yang diberikan */
function unitBerkelas(orang) { var u = petaUnit(), o = {}; Data.c.unit.d.daftar.forEach(function (x) { if (x.jenjang || x.kelas) o[x.nama] = 1; }); Data.c.kelas.d.kelas.forEach(function (k) { o[u(k.nama)] = 1; }); orang.forEach(function (a) { o[u(a.Kelas)] = 1; }); return Object.keys(o).sort(); }
/* Tahun dari isian angkatan ("2027", "Angkatan 2027"); bila bukan tahun (mis. "Angkatan 12"), dari tanggal keluar */
function tahunAlumni(a) { var m = /(?:^|\D)((?:19|20)\d\d)(?!\d)/.exec(a.Angkatan); return m ? +m[1] : +String(a.Tanggal_Keluar).slice(0, 4) || 0; }
function tahunPilihan() { var t = alumniSemua().map(tahunAlumni).filter(Boolean), o = []; if (t.length) for (var x = Math.max.apply(null, t), n = Math.min.apply(null, t); x >= n; x--) o.push(String(x)); return o; }
/* Unit + rentang tahun; dipakai kartu angkatan maupun tabel */
function cocokAlumni() { var s = HST.alumni, u = s.unit && petaUnit(), a = +s.dari || 0, b = +s.sampai || 9999, t; if (a > b) { t = a; a = b; b = t; } var r = s.dari || s.sampai; return function (x) { var y = r && tahunAlumni(x); return (!u || u(x.Kelas) === s.unit) && (!r || y >= a && y <= b); }; }
function angkatanDipakai() { var o = {}; alumniSemua().filter(cocokAlumni()).forEach(function (a) { if (a.Angkatan) o[a.Angkatan] = (o[a.Angkatan] || 0) + 1; }); return o; }
function urutAngkatan(o) { return Object.keys(o).sort(function (a, b) { return b.localeCompare(a, 'id', { numeric: true }); }); }
function alumniTersaring() { var s = HST.alumni; return saring(alumniSemua().filter(cocokAlumni()), s, ['Nama_Lengkap', 'NIS', 'NISN', 'Keterangan_Keluar']).filter(function (r) { return (!s.angkatan || r.Angkatan === s.angkatan) && (!s.jenis || r.Jenis_Keluar === s.jenis); }).sort(function (a, b) { return b.Angkatan.localeCompare(a.Angkatan, 'id', { numeric: true }) || (a.Nama_Lengkap < b.Nama_Lengkap ? -1 : 1); }); }
var W_KELUAR = { Lulus: 'hijau', 'Pindah Sekolah': 'ungu', Keluar: 'abu' };
Hal.alumni = {
  judul: 'Data Alumni', data: ['siswa', 'kelas', 'unit'],
  render: function () {
    var un = unitBerkelas(alumniSemua()), th = tahunPilihan(); if (un.indexOf(HST.alumni.unit) < 0) HST.alumni.unit = '';
    return kepala('Data Alumni', 'Siswa yang sudah lulus, pindah sekolah, atau keluar, dikelompokkan per angkatan.') + '<div class="rk" id="angk"></div><div class="kartu flt fa"><div class="fd"><label>Cari</label>' + cariKotak('alumni.q', 'Cari nama, NIS, atau NISN...') + '</div><div class="fd"><label>Unit</label>' + pilihKotak('alumni.unit', un, 'Semua Unit') + '</div><div class="fd"><label>Angkatan</label><select data-f="alumni.angkatan" id="alA" aria-label="Angkatan"></select></div><div class="fd"><label>Dari tahun</label>' + pilihKotak('alumni.dari', th, 'Awal', 'Dari tahun') + '</div><div class="fd"><label>Sampai tahun</label>' + pilihKotak('alumni.sampai', th, 'Akhir', 'Sampai tahun') + '</div><div class="fd"><label>Jenis</label>' + pilihKotak('alumni.jenis', Object.keys(W_KELUAR), 'Semua Jenis') + '</div>' + '</div><div class="aksi"><button class="tb polos" id="alR" data-a="alumniReset">' + ik('tutup') + 'Hapus filter</button>' + (yayasan() ? '' : '<button class="tb" data-a="keLulus">' + ik('alumni') + 'Proses Kelulusan</button>') + '<button class="tb" data-a="unduhAlumni" data-j="xlsx">' + ik('excel', 'ij') + 'Unduh Excel</button><button class="tb" data-a="unduhAlumni" data-j="pdf">' + ik('pdf', 'mr') + 'Unduh PDF</button></div><div class="kartu rapat" id="tbl"></div>';
  },
  /* Memilih rentang tahun menghapus pilihan satu angkatan, dan sebaliknya */
  saring: function (k) { var s = HST.alumni; if (k === 'dari' || k === 'sampai') s.angkatan = ''; if (k === 'angkatan' && s.angkatan) { s.dari = s.sampai = ''; $('[data-f="alumni.dari"]').value = $('[data-f="alumni.sampai"]').value = ''; } },
  segar: function () {
    var s = HST.alumni, o = angkatanDipakai(), n = alumniSemua().length, u = petaUnit(); if (s.angkatan && !o[s.angkatan]) s.angkatan = '';
    var h = opsi(urutAngkatan(o), s.angkatan, 'Semua Angkatan'), el = $('#alA'); if (el.dataset.o !== h) { el.innerHTML = h; el.dataset.o = h; } el.value = s.angkatan;
    $('#alR').hidden = !(s.q || s.unit || s.angkatan || s.dari || s.sampai || s.jenis);
    $('#angk').innerHTML = urutAngkatan(o).slice(0, 8).map(function (k) { return '<button data-a="pilihAngkatan" data-k="' + E(k) + '" aria-pressed="' + (HST.alumni.angkatan === k) + '"><b>' + angka(o[k]) + '</b><span class="chip ungu">Angkatan ' + E(k.replace(/^angkatan\s*/i, '')) + '</span></button>'; }).join('');
    $('#tbl').innerHTML = tabel([['NIS', function (r) { return '<span class="sb">' + (E(r.NIS) || '–') + '</span>'; }], ['Nama Lengkap', function (r) { return '<b class="nm">' + E(r.Nama_Lengkap) + '</b><small>NISN ' + E(r.NISN) + '</small>'; }, 'ut'], ['Angkatan', function (r) { return E(r.Angkatan); }], ['Unit', function (r) { return E(u(r.Kelas)); }], ['Kelas Terakhir', function (r) { return E(r.Kelas) || '–'; }], ['Jenis', function (r) { return '<span class="chip ' + (W_KELUAR[r.Jenis_Keluar] || 'abu') + '">' + E(r.Jenis_Keluar) + '</span>'; }], ['Tanggal', function (r) { return tgl(r.Tanggal_Keluar) || '–'; }], ['Keterangan', function (r) { return E(r.Keterangan_Keluar) || '–'; }], ['Aksi', function (r) { return aksiBaris('Siswa', r.ID_Siswa, r.Nama_Lengkap); }, 'kn']], alumniTersaring(), { st: HST.alumni, id: 'alumni', nama: 'alumni', klik: function (r) { return barisBuka('Siswa', r.ID_Siswa); }, kosong: n ? 'Alumni tidak ditemukan' : 'Belum ada alumni', bantu: n ? (s.unit && !s.q ? 'Belum ada alumni ' + s.unit + ' yang cocok. Luluskan siswanya lewat Proses Kelulusan.' : '') : 'Alumni muncul setelah siswa diluluskan atau dikeluarkan.' });
  }
};
Aksi.pilihAngkatan = function (b) { var s = HST.alumni; s.angkatan = s.angkatan === b.dataset.k ? '' : b.dataset.k; s.dari = s.sampai = ''; s.hal = 1; Router.gambar(false); };
Aksi.alumniReset = function () { HST.alumni = alumniAwal(); Router.gambar(false); };
Aksi.keLulus = function () { HST.rep.tab = 'lulus'; location.hash = '#/reposisi'; };
Aksi.unduhAlumni = function (b) { var s = HST.alumni; unduhData('Siswa', alumniTersaring(), b.dataset.j, [s.unit, s.angkatan && 'Angkatan ' + s.angkatan.replace(/^angkatan\s*/i, ''), (s.dari || s.sampai) && 'Tahun ' + (s.dari || 'awal') + '–' + (s.sampai || 'akhir'), s.jenis, s.q && 'cari: ' + s.q].filter(Boolean).join(', '), 'Alumni', ['NIS', 'NISN', 'Nama_Lengkap', 'Angkatan', 'Kelas', 'Jenis_Keluar', 'Tanggal_Keluar', 'Keterangan_Keluar', 'No_HP_Wali']); };

/* ---------- Tab Kelulusan di Reposisi ---------- */
/* Dua macam tingkat akhir: yang tertinggi (mis. 9) hanya bisa lulus; yang di bawahnya (mis. 6) bisa lanjut ke jenjang berikutnya atau lulus keluar */
function lulusLanjut() { return +HST.lulus.tingkat < Data.c.kelas.d.tingkat_akhir; }
function akhirKurang() { return [[1, 6, 6], [7, 9, 9], [10, 13, 12]].filter(function (j) { var di = function (t) { return t >= j[0] && t <= j[1]; }; return !akhirSemua().some(di) && siswaSemua().some(function (s) { return s.Status_Aktif === 'Aktif' && di(tingkatDari(s.Kelas)); }); }).map(function (j) { return j[2]; }); }
function namaTingkat(t) { var u = petaUnit(), o = {}; Data.c.kelas.d.kelas.forEach(function (k) { if (k.tingkat === t && k.tahun === Data.c.kelas.d.tahun) o[u(k.nama)] = 1; }); var n = Object.keys(o); return 'Kelas ' + t + (n.length ? ' · ' + n.join(', ') : ''); }
function isiLulus() {
  var k = Data.c.kelas.d, s = HST.lulus, ak = akhirSemua(), kr = akhirKurang(), hari = kiniWIB().slice(0, 10);
  if (!s.angkatan) s.angkatan = k.tahun.slice(5); if (!s.tanggal) s.tanggal = hari; if (ak.indexOf(+s.tingkat) < 0) s.tingkat = String(k.tingkat_akhir);
  var tk = +s.tingkat, lj = lulusLanjut(), kl = kelasDipakai().filter(function (x) { return tingkatDari(x) === tk; }); if (kl.indexOf(s.kelas) < 0) s.kelas = '';
  return (kr.length ? '<div class="awas">' + ik('awas') + '<span>Ada siswa di jenjang yang belum punya tingkat akhir. Tambahkan kelas <b>' + kr.join(' dan ') + '</b> agar kelulusannya bisa diproses di sini.</span><button class="tb" data-a="akhirTambah">Tambahkan kelas ' + kr.join(' dan ') + '</button></div>' : '') +
    (ak.length > 1 ? '<div class="seg sgt" role="group" aria-label="Tingkat yang diproses">' + ak.map(function (t) { return '<button data-a="lulusTingkat" data-t="' + t + '" aria-pressed="' + (t === tk) + '">' + E(namaTingkat(t)) + '</button>'; }).join('') + '</div>' : '') +
    '<div class="kartu flt ' + (lj ? 'f5' : 'fl') + '"><div class="fd"><label for="la">Angkatan</label><input id="la" data-f="lulus.angkatan" maxlength="30" value="' + E(s.angkatan) + '"></div><div class="fd"><label for="lt">Tanggal lulus</label><input id="lt" type="date" data-f="lulus.tanggal" max="' + hari + '" value="' + s.tanggal + '"></div>' + (lj ? '<div class="fd"><label>Tahun ajaran tujuan</label>' + pilihKotak('naik.tahun', [tahunNaik(k.tahun), k.tahun], '', 'Tahun ajaran tujuan') + '</div>' : '') + '<div class="fd"><label>Kelas</label>' + pilihKotak('lulus.kelas', kl, 'Semua kelas ' + tk) + '</div><div class="fd"><label>Cari siswa</label>' + cariKotak('lulus.q', 'Nama atau NIS...') + '</div></div>' +
    '<p class="ket">' + ik('info') + '<span>' + (lj ? 'Pilih keputusan tiap siswa. Yang lanjut pindah ke kelas ' + (tk + 1) + ' dengan data dan riwayat yang sama. Yang tidak lanjut masuk menu Alumni. Siswa yang belum dipilih tidak diproses.' : 'Hilangkan centang siswa yang tidak lulus. Siswa yang diluluskan pindah ke menu Alumni. Datanya tidak dihapus dan bisa diaktifkan lagi.') + '</span></p>' + (lj ? '<div id="lulusR"></div>' : '') + '<div class="kartu rapat" id="tbl"></div><div class="lkt lls" id="lulusB"></div>';
}
Aksi.lulusTingkat = function (b) { Object.assign(HST.lulus, { tingkat: b.dataset.t, kelas: '', q: '', lihat: '', hal: 1 }); Router.gambar(false); };
Aksi.akhirTambah = function (b) {
  var baru = akhirSemua().concat(akhirKurang()).sort(function (a, b) { return a - b; });
  sibuk(b, API.tulis('setelan.simpan', { tingkat_akhir: baru.join(', ') }).then(function (x) { Sesi.terapkan(x.data); var k = Data.c.kelas.d; k.akhir = baru; k.tingkat_akhir = baru[baru.length - 1]; HST.naik.tingkat = ''; HST.lulus.tingkat = String(baru[0]); Data.setelahTulis(x, []); Router.gambar(false); toast('Tingkat akhir: kelas ' + baru.join(', ')); }).catch(gagal));
};
/* Siswa yang baru naik ke tingkat ini untuk tahun depan belum boleh diluluskan */
function calonLulus() { var s = HST.lulus, k = Data.c.kelas.d, tk = +s.tingkat || k.tingkat_akhir, baru = {}; Object.keys(k.sudah_naik).forEach(function (t) { if (t > k.tahun) k.sudah_naik[t].forEach(function (id) { baru[id] = 1; }); }); return siswaSemua().filter(function (x) { return x.Status_Aktif === 'Aktif' && !baru[x.ID_Siswa] && tingkatDari(x.Kelas) === tk && (!s.kelas || x.Kelas === s.kelas); }).sort(function (a, b) { return urutKelas(a.Kelas, b.Kelas) || (a.Nama_Lengkap < b.Nama_Lengkap ? -1 : 1); }); }
/* ---------- Tingkat akhir yang bisa lanjut: satu pilihan per siswa ---------- */
var ST_LULUS = { lanjut: ['Lanjut', 'hijau'], keluar: ['Lulus, tidak lanjut', 'ungu'], tetap: ['Tidak lulus', 'kuning'], belum: ['Belum dipilih', 'abu'] };
function rencanaLulus() { var s = HST.lulus, sah = {}; kelasAktif(HST.naik.tahun, +s.tingkat + 1).forEach(function (k) { sah[k] = 1; }); return calonLulus().map(function (x) { var p = s.putus[x.ID_Siswa] || ''; return { s: x, ke: p, st: p === 'keluar' || p === 'tetap' ? p : sah[p] ? 'lanjut' : 'belum' }; }); }
function tampilLulus(r) { var s = HST.lulus; return saring(r.filter(function (x) { return !s.lihat || x.st === s.lihat; }).map(function (x) { return Object.assign({ x: x }, x.s); }), s, ['Nama_Lengkap', 'NIS', 'NISN']); }
function pilihanLulus(ops) { return ops.map(function (k) { return [k, 'Lanjut ke ' + k]; }).concat([['keluar', 'Lulus, tidak lanjut'], ['tetap', 'Tidak lulus']]); }
function segarLanjut() {
  var s = HST.lulus, tk = +s.tingkat, th = HST.naik.tahun, ops = kelasAktif(th, tk + 1), r = rencanaLulus(), h = { lanjut: 0, keluar: 0, tetap: 0, belum: 0 }, l, k = Data.c.kelas.d;
  r.forEach(function (x) { h[x.st]++; }); l = tampilLulus(r);
  $('#lulusR').innerHTML = (ops.length ? '' : '<div class="awas">' + ik('awas') + '<span>Belum ada kelas ' + (tk + 1) + ' aktif pada tahun ajaran ' + E(th) + '.</span>' + (th !== k.tahun ? '<button class="tb" data-a="kelasSalin" data-ke="' + E(th) + '">Salin daftar kelas dari ' + E(k.tahun) + '</button>' : '') + '</div>') +
    '<div class="rk">' + Object.keys(h).map(function (x) { return '<button data-a="lulusLihat" data-k="' + x + '" aria-pressed="' + (s.lihat === x) + '"><b>' + angka(h[x]) + '</b><span class="chip ' + ST_LULUS[x][1] + '">' + ST_LULUS[x][0] + '</span></button>'; }).join('') + '</div>' +
    '<div class="sms"><label for="lsm">Atur semua yang tampil (' + angka(l.length) + ' siswa)</label><select id="lsm"' + (l.length ? '' : ' disabled') + '>' + opsi(pilihanLulus(ops), '', 'Pilih keputusan') + '</select></div>';
  $('#tbl').innerHTML = tabel([['Nama Lengkap', function (o) { return '<b class="nm">' + E(o.Nama_Lengkap) + '</b><small>' + (o.NIS ? 'NIS ' + E(o.NIS) : 'NISN ' + E(o.NISN)) + '</small>'; }, 'ut'], ['Kelas', function (o) { return E(o.Kelas); }], ['Keputusan', function (o) { return '<select class="kpt" data-id="' + E(o.ID_Siswa) + '" aria-label="Keputusan ' + E(o.Nama_Lengkap) + '">' + opsi(pilihanLulus(ops), o.x.st === 'belum' ? '' : o.x.ke, 'Belum dipilih') + '</select>'; }], ['Status', function (o) { var t = ST_LULUS[o.x.st]; return '<span class="chip ' + t[1] + '">' + t[0] + '</span>'; }]], l, { st: s, id: 'lulus', nama: 'siswa', per: 40, kosong: r.length ? 'Tidak ada siswa yang cocok' : 'Tidak ada siswa kelas ' + tk + ' yang aktif' });
  $('#lulusB').innerHTML = '<span><b>' + angka(h.lanjut) + '</b> lanjut ke kelas ' + (tk + 1) + ', <b>' + angka(h.keluar) + '</b> menjadi alumni' + (h.belum ? ', <b>' + angka(h.belum) + '</b> belum dipilih' : '') + '</span><button class="tb utama" data-a="lanjutTerapkan"' + (h.lanjut + h.keluar && (!h.keluar || s.angkatan.trim() && s.tanggal) ? '' : ' disabled') + '>' + ik('alumni') + 'Proses</button>';
}
Aksi.lulusLihat = function (b) { var s = HST.lulus; s.lihat = s.lihat === b.dataset.k ? '' : b.dataset.k; s.hal = 1; segarLulus(); };
document.addEventListener('change', function (e) {
  var t = e.target, s = HST.lulus;
  if (t.id === 'lsm') { if (!t.value) return; var l = tampilLulus(rencanaLulus()), v = t.value; l.forEach(function (o) { s.putus[o.ID_Siswa] = v; }); segarLulus(); toast(angka(l.length) + ' siswa diatur. Tekan Proses untuk menyimpan.'); $('#lsm').focus(); return; }
  if (!t.matches('.kpt')) return; s.putus[t.dataset.id] = t.value; segarLulus(); var b = $$('.kpt').filter(function (x) { return x.dataset.id === t.dataset.id; })[0]; if (b) b.focus();
});
Aksi.lanjutTerapkan = function () {
  var s = HST.lulus, tk = +s.tingkat, th = HST.naik.tahun, r = rencanaLulus(), lj = r.filter(function (x) { return x.st === 'lanjut'; }), kl = r.filter(function (x) { return x.st === 'keluar'; }), tt = r.length - lj.length - kl.length, ang = s.angkatan.trim(), tg = s.tanggal, total = lj.length + kl.length;
  konfirmasi({ judul: 'Proses ' + angka(total) + ' siswa kelas ' + tk + '?', isi: (lj.length ? '<b>' + angka(lj.length) + '</b> siswa lanjut ke kelas ' + (tk + 1) + ' untuk tahun ajaran <b>' + E(th) + '</b>. ' : '') + (kl.length ? '<b>' + angka(kl.length) + '</b> siswa menjadi alumni angkatan <b>' + E(ang) + '</b>. ' : '') + (tt ? '<b>' + angka(tt) + '</b> siswa tetap di kelas ' + tk + '.' : ''), ya: 'Ya, proses' }).then(function (ok) {
    if (!ok) return;
    var d = buka('<div class="di prg"><h2>Memproses kelulusan</h2><progress max="' + total + '" value="0"></progress><p>Jangan tutup halaman ini. Bila terhenti, proses aman diulang.</p></div>', 'kecil'), H = { lanjut: 0, keluar: 0, gagal: [] }, jalan = Promise.resolve(); d.dataset.kunci = '1';
    var potong = function (a, f) { for (var i = 0; i < a.length; i += 500) (function (bg) { jalan = jalan.then(function () { return f(bg); }).then(function (g) { H.gagal = H.gagal.concat(g); $('progress', d).value += bg.length; }); })(a.slice(i, i + 500)); };
    potong(kl, function (bg) { return API.tulis('siswa.keluar', { daftar: bg.map(function (x) { return x.s.ID_Siswa; }), jenis: 'Lulus', angkatan: ang, tanggal: tg }, { diam: true, batasMs: 180000 }).then(function (x) { tambalKeluar(x); H.keluar += x.data.rec.length; return x.data.gagal; }); });
    potong(lj, function (bg) { return API.tulis('kelas.naik', { tingkat: tk, tahun: th, daftar: bg.map(function (x) { return [x.s.ID_Siswa, x.ke]; }) }, { diam: true, batasMs: 180000 }).then(function (x) { tambalNaik(x, th); H.lanjut += x.data.berhasil.length; return x.data.gagal; }); });
    jalan.then(function () {
      tutupLapis(true); s.lihat = ''; Router.gambar(false);
      if (H.gagal.length) toast(angka(H.lanjut) + ' lanjut, ' + angka(H.keluar) + ' alumni, ' + angka(H.gagal.length) + ' gagal: ' + H.gagal[0][1], 'galat'); else toast(angka(H.lanjut) + ' siswa lanjut ke kelas ' + (tk + 1) + ', ' + angka(H.keluar) + ' menjadi alumni');
    }, function (e) { if (!Sesi.boot) return; tutupLapis(true); Router.gambar(false); toast(e.message + ' Tekan Proses sekali lagi untuk melanjutkan.', 'galat'); });
  });
};
function segarLulus() {
  if (lulusLanjut()) return segarLanjut();
  var s = HST.lulus, c = calonLulus(), n = c.filter(function (x) { return !s.kecuali[x.ID_Siswa]; }).length;
  $('#tbl').innerHTML = tabel([['Lulus', function (x) { return '<input type="checkbox" class="ckl" data-id="' + E(x.ID_Siswa) + '"' + (s.kecuali[x.ID_Siswa] ? '' : ' checked') + ' aria-label="Luluskan ' + E(x.Nama_Lengkap) + '">'; }, 'ck1'], ['Nama Lengkap', function (x) { return '<b class="nm">' + E(x.Nama_Lengkap) + '</b><small>' + (x.NIS ? 'NIS ' + E(x.NIS) : 'NISN ' + E(x.NISN)) + '</small>'; }, 'ut'], ['Kelas', function (x) { return E(x.Kelas); }], ['Status', function (x) { return s.kecuali[x.ID_Siswa] ? '<span class="chip kuning">Tetap di kelas</span>' : '<span class="chip hijau">Diluluskan</span>'; }]], saring(c, s, ['Nama_Lengkap', 'NIS', 'NISN']), { st: s, id: 'lulus', nama: 'siswa', per: 40, kosong: 'Tidak ada siswa kelas ' + s.tingkat + ' yang aktif' });
  $('#lulusB').innerHTML = '<span><b>' + angka(n) + '</b> siswa' + (s.kelas ? ' kelas ' + E(s.kelas) : '') + ' menjadi alumni angkatan <b>' + E(s.angkatan || '…') + '</b></span><button class="tb utama" data-a="lulusTerapkan"' + (n && s.angkatan.trim() && s.tanggal ? '' : ' disabled') + '>' + ik('alumni') + 'Luluskan</button>';
}
document.addEventListener('change', function (e) { var t = e.target; if (!t.matches('.ckl')) return; if (t.checked) delete HST.lulus.kecuali[t.dataset.id]; else HST.lulus.kecuali[t.dataset.id] = 1; segarLulus(); var b = $$('.ckl').filter(function (x) { return x.dataset.id === t.dataset.id; })[0]; if (b) b.focus(); });
function tambalKeluar(x) {
  x.data.rec.forEach(function (r) { Data.ubahOrang('siswa', r); }); Data.tambahBaris('log', x.data.log); Data.tambahBaris('riwayat', x.data.riwayat); Data.setelahTulis(x, ['siswa', 'log', 'riwayat']);
}
Aksi.lulusTerapkan = function () {
  var s = HST.lulus, ids = calonLulus().filter(function (x) { return !s.kecuali[x.ID_Siswa]; }).map(function (x) { return x.ID_Siswa; }), p = { jenis: 'Lulus', angkatan: s.angkatan.trim(), tanggal: s.tanggal };
  konfirmasi({ judul: 'Luluskan ' + angka(ids.length) + ' siswa?', isi: 'Mereka menjadi alumni <b>angkatan ' + E(p.angkatan) + '</b> dan tidak lagi tampil di daftar siswa. Aplikasi yang terhubung akan menerima statusnya sebagai Nonaktif.', ya: 'Ya, luluskan' }).then(function (ok) {
    if (!ok) return; var d = buka('<div class="di prg"><h2>Memproses kelulusan</h2><progress max="' + ids.length + '" value="0"></progress><p>Jangan tutup halaman ini. Bila terhenti, proses aman diulang.</p></div>', 'kecil'), i = 0, n = 0, gg = []; d.dataset.kunci = '1';
    var langkah = function () { if (i >= ids.length) return; var bg = ids.slice(i, i + 500); i += bg.length; return API.tulis('siswa.keluar', Object.assign({ daftar: bg }, p), { diam: true, batasMs: 180000 }).then(function (x) { tambalKeluar(x); n += x.data.rec.length; gg = gg.concat(x.data.gagal); $('progress', d).value = i; return langkah(); }); };
    Promise.resolve(langkah()).then(function () { tutupLapis(true); Router.gambar(false); if (gg.length) toast(angka(n) + ' diluluskan, ' + angka(gg.length) + ' gagal: ' + gg[0][1], 'galat'); else toast(angka(n) + ' siswa menjadi alumni', 'ok', ['Lihat', function () { HST.alumni = alumniAwal({ angkatan: p.angkatan }); location.hash = '#/alumni'; }]); }, function (e) { if (!Sesi.boot) return; tutupLapis(true); Router.gambar(false); toast(e.message + ' Tekan Luluskan sekali lagi untuk melanjutkan.', 'galat'); });
  });
};
/* ---------- Satu siswa keluar / aktif lagi ---------- */
Aksi.keluarkan = function (b) {
  if (!Data.c.kelas) return sibuk(b, Data.ambil(['kelas']).then(function () { Aksi.keluarkan(b); }, gagal));
  var r = orang('Siswa', b.dataset.id), k = Data.c.kelas.d, akhir = akhirSemua().indexOf(tingkatDari(r.Kelas)) >= 0;
  buka(kepalaDialog('Jadikan alumni', r.Nama_Lengkap + ' · kelas ' + (r.Kelas || '–')) + '<form data-s="keluarSimpan" data-id="' + E(r.ID_Siswa) + '"><div class="di"><div class="fg"><div class="fd"><label for="kj">Alasan keluar</label><select id="kj" name="jenis">' + opsi((akhir ? [['Lulus', 'Lulus']] : []).concat([['Pindah', 'Pindah Sekolah'], ['Keluar', 'Keluar']])) + '</select></div><div class="fd"><label for="ka">Angkatan</label><input id="ka" name="angkatan" maxlength="30" required value="' + E(k.tahun.slice(5)) + '"></div><div class="fd"><label for="kg">Tanggal</label><input id="kg" type="date" name="tanggal" required max="' + kiniWIB().slice(0, 10) + '" value="' + kiniWIB().slice(0, 10) + '"></div><div class="fd pn"><label for="kk">Keterangan (opsional)</label><input id="kk" name="keterangan" maxlength="200" placeholder="Misalnya: melanjutkan ke SMAN 1"></div></div></div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>');
};
Aksi.keluarSimpan = function (f, b) { sibuk(b, API.tulis('siswa.keluar', { daftar: [f.dataset.id], jenis: f.jenis.value, angkatan: f.angkatan.value, tanggal: f.tanggal.value, keterangan: f.keterangan.value }).then(function (x) { if (x.data.gagal.length) throw new Galat('VALIDATION', x.data.gagal[0][1]); tambalKeluar(x); tutupLapis(true); Router.gambar(false); toast('Dipindahkan ke Alumni'); }).catch(gagal)); };
Aksi.kembalikan = function (b) {
  var r = orang('Siswa', b.dataset.id);
  konfirmasi({ judul: 'Aktifkan lagi ' + r.Nama_Lengkap + '?', isi: 'Kembali ke daftar siswa di kelas <b>' + E(r.Kelas || '–') + '</b>. Data angkatan dan tanggal keluarnya dihapus.', ya: 'Ya, aktifkan' }).then(function (ok) { if (ok) API.tulis('siswa.kembali', { id: r.ID_Siswa }).then(function (x) { tambalKeluar(x); Router.gambar(false); toast('Siswa aktif kembali'); }).catch(gagal); });
};
