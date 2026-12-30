/* reposisi.js — naik kelas massal, pindah kelas, riwayat, dan daftar kelas. */
HST.rep = { tab: 'naik' }; HST.naik = { tingkat: '', tahun: '', ubah: {}, kecuali: {}, q: '', lihat: '', hal: 1 }; HST.pindah = { q: '', kelas: '', hal: 1 };
HST.riw = { q: '', jenis: '', tahun: '', hal: 1 }; HST.kls = { tahun: '', hal: 1 };
var TAB_REP = [['naik', 'Naik Kelas', 'naik'], ['pindah', 'Pindah Kelas', 'reposisi'], ['lulus', 'Kelulusan', 'alumni'], ['riwayat', 'Riwayat Kelas', 'log'], ['kelas', 'Daftar Kelas', 'pintu']];
function kelasAktif(tahun, tk) { return Data.c.kelas.d.kelas.filter(function (k) { return k.tahun === tahun && k.status === 'Aktif' && (!tk || k.tingkat === tk); }).map(function (k) { return k.nama; }).sort(urutKelas); }
function akhirSemua() { var k = Data.c.kelas.d; return k.akhir || [k.tingkat_akhir]; }
function tahunAda() { var o = {}; Data.c.kelas.d.kelas.forEach(function (k) { o[k.tahun] = 1; }); o[Data.c.kelas.d.tahun] = 1; return Object.keys(o).sort().reverse(); }

Hal.reposisi = {
  judul: 'Reposisi Siswa', data: ['siswa', 'kelas', 'riwayat'],
  render: function () {
    var t = HST.rep.tab, k = Data.c.kelas.d, n = HST.naik;
    if (!n.tahun) n.tahun = tahunNaik(k.tahun);
    var tk = kelasDipakai().map(tingkatDari).filter(function (x, i, a) { return x && x < k.tingkat_akhir && akhirSemua().indexOf(x) < 0 && a.indexOf(x) === i; });
    if (tk.indexOf(+n.tingkat) < 0) n.tingkat = tk.length ? tk[tk.length - 1] : '';           // mulai dari tingkat tertinggi
    var isi = {
      naik: function () {
        return '<div class="kartu flt fn"><div class="fd"><label>Tingkat asal</label>' + pilihKotak('naik.tingkat', tk.map(function (x) { return [String(x), 'Kelas ' + x + ' → ' + (x + 1)]; }), '', 'Tingkat asal').replace('value="' + n.tingkat + '"', 'value="' + n.tingkat + '" selected') + '</div><div class="fd"><label>Tahun ajaran tujuan</label>' + pilihKotak('naik.tahun', [tahunNaik(k.tahun), k.tahun], '', 'Tahun ajaran tujuan') + '</div><div class="fd"><label>Cari siswa</label>' + cariKotak('naik.q', 'Nama atau NISN...') + '</div></div><p class="ket">' + ik('info') + '<span>Urutannya: proses kelas ' + akhirSemua().join(' dan ') + ' lewat tab Kelulusan, lalu naikkan dari tingkat tertinggi. Siswa yang tidak naik cukup dihilangkan centangnya.</span></p><div id="naikR"></div><div class="kartu rapat" id="tbl"></div><div class="lkt" id="naikB"></div>';
      },
      lulus: isiLulus,
      pindah: function () { return '<div class="kartu flt f2">' + cariKotak('pindah.q', 'Cari nama atau NISN...') + pilihKotak('pindah.kelas', kelasDipakai(), 'Semua Kelas') + '</div><div class="kartu rapat" id="tbl"></div>'; },
      riwayat: function () { return '<div class="kartu flt f3">' + cariKotak('riw.q', 'Cari nama, ID, atau kelas...') + pilihKotak('riw.jenis', ['Pindah Kelas', 'Naik Kelas', 'Lulus', 'Pindah Sekolah', 'Keluar', 'Aktif Kembali'], 'Semua Jenis') + pilihKotak('riw.tahun', tahunAda(), 'Semua Tahun Ajaran') + '</div><div class="kartu rapat" id="tbl"></div>'; },
      kelas: function () {
        if (!HST.kls.tahun) HST.kls.tahun = k.tahun;
        return '<div class="kartu"><div class="kj"><div><h2>Tahun ajaran berjalan: ' + E(k.tahun) + '</h2><p>Pindah kelas memakai daftar kelas tahun berjalan. Naik kelas memakai daftar kelas tahun tujuan. Unit menentukan pengelompokan di Dashboard.</p></div></div><form class="tbk" data-s="kelasTambah" novalidate><div class="fd"><label for="kn">Nama kelas</label><input id="kn" name="nama" maxlength="30" placeholder="Contoh: 7E" required></div><div class="fd"><label for="kt">Tahun ajaran</label><input id="kt" name="tahun" value="' + E(HST.kls.tahun) + '" maxlength="9" required></div><button class="tb utama" type="submit">' + ik('tambah') + 'Tambah Kelas</button></form></div><div class="aksi">' + pilihKotak('kls.tahun', tahunAda(), '', 'Tahun ajaran') + '<span id="klsA"></span></div><div class="kartu rapat" id="tbl"></div>';
      }
    }[t]();
    return kepala('Reposisi Siswa', 'Pindahkan siswa antar kelas atau naikkan satu tingkat sekaligus. Setiap perpindahan tercatat.') + '<div class="tab" role="tablist">' + TAB_REP.map(function (x) { return '<button role="tab" data-a="repTab" data-t="' + x[0] + '" aria-selected="' + (x[0] === t) + '">' + ik(x[2]) + x[1] + '</button>'; }).join('') + '</div>' + isi;
  },
  saring: function (k) { if (HST.rep.tab !== 'naik' || k === 'q') return; HST.naik.lihat = ''; if (k === 'tahun') { HST.naik.ubah = {}; HST.naik.kecuali = {}; } },
  segar: function () { ({ naik: segarNaik, pindah: segarPindah, lulus: segarLulus, riwayat: segarRiwayat, kelas: segarKelas })[HST.rep.tab](); }
};
Aksi.repTab = function (b) { HST.rep.tab = b.dataset.t; Router.gambar(false); };

/* ---------- Naik kelas ---------- */
function rencanaNaik() {
  var n = HST.naik, tk = +n.tingkat, sah = {}, sudah = {};
  kelasAktif(n.tahun, tk + 1).forEach(function (k) { sah[k] = 1; }); (Data.c.kelas.d.sudah_naik[n.tahun] || []).forEach(function (id) { sudah[id] = 1; });
  return siswaSemua().filter(function (s) { return tk && tingkatDari(s.Kelas) === tk; }).sort(function (a, b) { return urutKelas(a.Kelas, b.Kelas) || (a.Nama_Lengkap < b.Nama_Lengkap ? -1 : 1); }).map(function (s) {
    var tj = n.ubah[s.ID_Siswa] || kelasNaik(s.Kelas);
    return { s: s, tujuan: tj, st: sudah[s.ID_Siswa] ? 'sudah' : s.Status_Aktif !== 'Aktif' ? 'nonaktif' : n.kecuali[s.ID_Siswa] ? 'tinggal' : sah[tj] ? 'siap' : 'pilih' };
  });
}
var ST_NAIK = { siap: ['Siap naik', 'hijau'], tinggal: ['Tidak naik', 'kuning'], pilih: ['Pilih kelas tujuan', 'merah'], sudah: ['Sudah naik, dilewati', 'abu'], nonaktif: ['Nonaktif, dilewati', 'abu'] };
function segarNaik() {
  var n = HST.naik, r = rencanaNaik(), h = { siap: 0, tinggal: 0, pilih: 0, sudah: 0, nonaktif: 0 }, tk = +n.tingkat, ops = kelasAktif(n.tahun, tk + 1);
  r.forEach(function (x) { h[x.st]++; });
  var sisa = akhirSemua().indexOf(tk + 1) >= 0 ? siswaSemua().filter(function (s) { return s.Status_Aktif === 'Aktif' && tingkatDari(s.Kelas) === tk + 1; }).length - (Data.c.kelas.d.sudah_naik[n.tahun] || []).filter(function (id) { var o = orang('Siswa', id); return o && !o.Jenis_Keluar && tingkatDari(o.Kelas) === tk + 1; }).length : 0;
  $('#naikR').innerHTML = (sisa > 0 ? '<div class="awas">' + ik('awas') + '<span>Masih ada <b>' + angka(sisa) + '</b> siswa kelas ' + (tk + 1) + ' yang belum diproses kelulusannya. Proses dulu agar tidak bercampur.</span><button class="tb" data-a="repTab" data-t="lulus">Buka Kelulusan</button></div>' : '') + (tk && !ops.length ? '<div class="awas">' + ik('awas') + '<span>Belum ada kelas ' + (tk + 1) + ' aktif pada tahun ajaran ' + E(n.tahun) + '.</span>' + (n.tahun !== Data.c.kelas.d.tahun ? '<button class="tb" data-a="kelasSalin" data-ke="' + E(n.tahun) + '">Salin daftar kelas dari ' + E(Data.c.kelas.d.tahun) + '</button>' : '') + '</div>' : '') +
    '<div class="rk">' + Object.keys(h).filter(function (k) { return h[k] || k === 'siap'; }).map(function (k) { return '<button data-a="naikLihat" data-k="' + k + '" aria-pressed="' + (n.lihat === k) + '"><b>' + angka(h[k]) + '</b><span class="chip ' + ST_NAIK[k][1] + '">' + ST_NAIK[k][0] + '</span></button>'; }).join('') + '</div>';
  var l = saring(r.filter(function (x) { return !n.lihat || x.st === n.lihat; }).map(function (x) { return Object.assign({ x: x }, x.s); }), n, ['Nama_Lengkap', 'NISN', 'Kelas']);
  $('#tbl').innerHTML = tabel([['Naik', function (o) { var x = o.x, bisa = x.st !== 'sudah' && x.st !== 'nonaktif'; return '<input type="checkbox" class="ck" data-id="' + E(o.ID_Siswa) + '"' + (bisa && x.st !== 'tinggal' ? ' checked' : '') + (bisa ? '' : ' disabled') + ' aria-label="Naikkan ' + E(o.Nama_Lengkap) + '">'; }, 'ck1'], ['Nama Lengkap', function (o) { return '<b class="nm">' + E(o.Nama_Lengkap) + '</b><small>' + E(o.NISN) + '</small>'; }, 'ut'], ['Kelas Asal', function (o) { return E(o.Kelas); }], ['Kelas Tujuan', function (o) { var x = o.x; return x.st === 'sudah' || x.st === 'nonaktif' || x.st === 'tinggal' ? '<span class="sb">Tetap ' + E(o.Kelas) + '</span>' : '<select class="kc2" data-id="' + E(o.ID_Siswa) + '" aria-label="Kelas tujuan ' + E(o.Nama_Lengkap) + '"' + (x.st === 'pilih' ? ' aria-invalid="true"' : '') + '>' + (x.st === 'pilih' ? '<option value="">Pilih kelas</option>' : '') + opsi(ops, x.tujuan) + '</select>'; }], ['Status', function (o) { var s = ST_NAIK[o.x.st]; return '<span class="chip ' + s[1] + '">' + s[0] + '</span>'; }]], l, { st: n, id: 'naik', nama: 'siswa', per: 40, kosong: tk ? 'Tidak ada siswa' : 'Tidak ada tingkat yang bisa dinaikkan' });
  $('#naikB').innerHTML = '<span><b>' + angka(h.siap) + '</b> siswa akan naik ke kelas ' + (tk + 1) + (h.pilih ? ', <b>' + angka(h.pilih) + '</b> belum punya kelas tujuan' : '') + '</span><button class="tb utama" data-a="naikTerapkan"' + (h.siap ? '' : ' disabled') + '>' + ik('naik') + 'Terapkan</button>';
}
Aksi.naikLihat = function (b) { var n = HST.naik; n.lihat = n.lihat === b.dataset.k ? '' : b.dataset.k; n.hal = 1; segarNaik(); };
document.addEventListener('change', function (e) {
  var t = e.target; if (t.matches('.ck')) { if (t.checked) delete HST.naik.kecuali[t.dataset.id]; else HST.naik.kecuali[t.dataset.id] = 1; }
  else if (t.matches('.kc2')) { if (t.value) HST.naik.ubah[t.dataset.id] = t.value; } else return;
  var id = t.dataset.id, kl = t.className; segarNaik(); var b = $$('#tbl .' + kl).filter(function (x) { return x.dataset.id === id; })[0]; if (b) b.focus();
});
function tambalNaik(x, tahun) {
  var o = x.data, sd = Data.c.kelas.d.sudah_naik; sd[tahun] = sd[tahun] || [];
  o.berhasil.forEach(function (b) { Data.ubahOrang('siswa', { ID_Siswa: b[0], Kelas: b[1], Updated_At: o.waktu }); sd[tahun].push(b[0]); });
  Data.tambahBaris('log', o.log); Data.tambahBaris('riwayat', o.riwayat); Data.setelahTulis(x, ['siswa', 'log', 'riwayat']);
}
Aksi.naikTerapkan = function () {
  var n = HST.naik, r = rencanaNaik(), siap = r.filter(function (x) { return x.st === 'siap'; }), tinggal = r.filter(function (x) { return x.st === 'tinggal'; }).length, tk = +n.tingkat, tahun = n.tahun;
  konfirmasi({ judul: 'Naikkan ' + angka(siap.length) + ' siswa?', isi: 'Kelas ' + tk + ' ke kelas ' + (tk + 1) + ' untuk tahun ajaran <b>' + E(tahun) + '</b>.' + (tinggal ? ' <b>' + angka(tinggal) + '</b> siswa tetap di kelas ' + tk + '.' : '') + ' Riwayat kelas akan tercatat untuk setiap siswa.', ya: 'Ya, naikkan' }).then(function (ok) {
    if (!ok) return;
    var d = buka('<div class="di prg"><h2>Memproses kenaikan kelas</h2><progress max="' + siap.length + '" value="0"></progress><p id="prgT">0 dari ' + angka(siap.length) + ' siswa</p><small>Jangan tutup halaman ini. Bila terhenti, proses aman diulang.</small></div>', 'kecil'); d.dataset.kunci = '1';
    var H = { ok: 0, lewati: 0, gagal: [] }, i = 0;
    var langkah = function () {
      if (i >= siap.length) return Promise.resolve();
      var p = siap.slice(i, i + 500); i += p.length;
      return API.tulis('kelas.naik', { tingkat: tk, tahun: tahun, daftar: p.map(function (x) { return [x.s.ID_Siswa, x.tujuan]; }) }, { diam: true }).then(function (x) {
        var o = x.data; tambalNaik(x, tahun);
        H.ok += o.berhasil.length; H.lewati += o.lewati.length; H.gagal = H.gagal.concat(o.gagal);
        $('progress', d).value = i; $('#prgT', d).textContent = angka(i) + ' dari ' + angka(siap.length) + ' siswa'; return langkah();
      });
    };
    langkah().then(function () { return null; }, function (e) { return e; }).then(function (e) {
      if (!Sesi.boot) return; var k = Data.c.kelas.d; n.lihat = '';          // siswa yang dikecualikan tetap dikecualikan
      buka(kepalaDialog(e ? 'Proses terhenti' : 'Naik kelas selesai') + '<div class="di">' + (e ? '<div class="awas">' + ik('awas') + '<span>' + E(e.message) + ' Tekan Terapkan sekali lagi untuk melanjutkan. Siswa yang sudah naik akan dilewati.</span></div>' : '') + '<div class="rk"><div><b>' + angka(H.ok) + '</b><span class="chip hijau">Berhasil</span></div><div><b>' + angka(H.lewati) + '</b><span class="chip abu">Dilewati</span></div><div><b>' + angka(H.gagal.length) + '</b><span class="chip merah">Gagal</span></div></div>' + (H.gagal.length ? '<ul class="gg">' + H.gagal.slice(0, 50).map(function (g) { var o = orang('Siswa', g[0]); return '<li><b>' + E(o ? o.Nama_Lengkap : g[0]) + '</b> ' + E(g[1]) + '</li>'; }).join('') + '</ul>' : '') + (!e && tahun !== k.tahun ? '<p>Setelah semua tingkat selesai, jadikan <b>' + E(tahun) + '</b> tahun berjalan lewat tab Daftar Kelas.</p>' : '') + '</div><footer class="df"><button class="tb utama" data-a="tutup">Selesai</button></footer>', 'kecil');
      Router.gambar(false);
    });
  });
};

/* ---------- Pindah kelas ---------- */
function segarPindah() {
  var s = HST.pindah, r = saring(siswaSemua(), s, ['Nama_Lengkap', 'NISN', 'ID_Siswa']).filter(function (x) { return !s.kelas || x.Kelas === s.kelas; });
  $('#tbl').innerHTML = tabel([['NISN', function (x) { return '<span class="sb">' + E(x.NISN) + '</span>'; }], ['Nama Lengkap', function (x) { return '<b class="nm">' + E(x.Nama_Lengkap) + '</b>'; }, 'ut'], ['Kelas', function (x) { return E(x.Kelas) || '–'; }], ['Status', function (x) { return chip(x.Status_Aktif); }], ['Aksi', function (x) { return '<div class="ak"><button class="tb kc" data-a="pindah" data-id="' + E(x.ID_Siswa) + '"' + (x.Status_Aktif === 'Aktif' ? '' : ' disabled title="Siswa nonaktif tidak dapat dipindahkan"') + '>' + ik('reposisi') + 'Pindahkan</button></div>'; }, 'kn']], r, { st: s, id: 'pindah', nama: 'siswa' });
}
Aksi.pindah = function (b) {
  var id = b.dataset.id;
  if (!Data.c.kelas) return sibuk(b, Data.ambil(['kelas']).then(function () { Aksi.pindah(b); }, gagal));
  var r = orang('Siswa', id), th = Data.c.kelas.d.tahun, tk = tingkatDari(r.Kelas), jml = {}, grup = {};
  siswaSemua().forEach(function (s) { if (s.Status_Aktif === 'Aktif') jml[s.Kelas] = (jml[s.Kelas] || 0) + 1; });
  kelasAktif(th).filter(function (k) { return k !== r.Kelas; }).forEach(function (k) { var t = tingkatDari(k); (grup[t] = grup[t] || []).push(k); });
  var urut = Object.keys(grup).map(Number).sort(function (a, b) { return (b === tk) - (a === tk) || a - b; });
  buka(kepalaDialog('Pindah kelas', r.Nama_Lengkap + ' · ' + id) + (urut.length ? '<form data-s="pindahSimpan" data-id="' + E(id) + '"><div class="di"><div class="asal"><span>Kelas asal</span><b>' + (E(r.Kelas) || '–') + '</b></div>' + urut.map(function (t) { return '<fieldset><legend>Tingkat ' + t + '</legend><div class="kls">' + grup[t].map(function (k) { return '<label><input type="radio" name="kelas" value="' + E(k) + '" required><span><b>' + E(k) + '</b><small>' + (jml[k] || 0) + ' siswa</small></span></label>'; }).join('') + '</div></fieldset>'; }).join('') + '<div class="fd"><label for="pc">Catatan (opsional)</label><input id="pc" name="catatan" maxlength="200" placeholder="Misalnya: permintaan orang tua"></div></div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>' : '<div class="di"><div class="kosong"><b>Belum ada kelas lain di ' + E(th) + '</b><p>Tambahkan kelas lewat Reposisi Siswa, tab Daftar Kelas.</p></div></div>'));
};
Aksi.pindahSimpan = function (f) {
  var id = f.dataset.id, r = orang('Siswa', id), asal = r.Kelas, kelas = f.kelas.value, cat = f.catatan.value.trim();
  var tambal = function (o) { o.ID_Siswa = id; Data.ubahOrang('siswa', o); Router.dataBerubah(['siswa']); };
  tutupLapis(true); tambal({ Kelas: kelas }); toast('Memindahkan ke ' + kelas + '…', 'proses');
  API.tulis('kelas.pindah', { id: id, asal: asal, kelas: kelas, catatan: cat }, { diam: true }).then(function (x) {
    Data.tambahBaris('log', x.data.log); Data.tambahBaris('riwayat', x.data.riwayat); Data.setelahTulis(x, ['siswa', 'log', 'riwayat']); tambal(x.data.rec); toast(r.Nama_Lengkap + ' dipindah ke ' + kelas);
  }, function (e) { if (!Sesi.boot) return; tambal({ Kelas: asal }); Data.c.siswa.basi = true; Data.segarkan(true); gagal(e); });
};

/* ---------- Riwayat ---------- */
function segarRiwayat() {
  var s = HST.riw, r = Data.c.riwayat.d.obj.map(function (x) { var o = orang('Siswa', x.ID_Siswa); return Object.assign({ Nama: o ? o.Nama_Lengkap : '' }, x); });
  r = saring(r, s, ['Nama', 'ID_Siswa', 'Kelas_Asal', 'Kelas_Tujuan']).filter(function (x) { return (!s.jenis || x.Jenis === s.jenis) && (!s.tahun || x.Tahun_Ajaran === s.tahun); });
  $('#tbl').innerHTML = tabel([['Waktu', function (x) { return tgl(x.Waktu) + '<small>' + x.Waktu.slice(11, 16) + ' WIB</small>'; }], ['Siswa', function (x) { return '<b class="nm">' + E(x.Nama || x.ID_Siswa) + '</b><small>' + E(x.ID_Siswa) + '</small>'; }, 'ut'], ['Perpindahan', function (x) { return '<span class="ph">' + (E(x.Kelas_Asal) || '–') + ik('panah') + '<b>' + E(x.Kelas_Tujuan) + '</b></span>'; }], ['Jenis', function (x) { return '<span class="chip ' + (x.Jenis === 'Naik Kelas' ? 'hijau' : 'ungu') + '">' + E(x.Jenis) + '</span>'; }], ['Tahun Ajaran', function (x) { return E(x.Tahun_Ajaran); }], ['Admin', function (x) { return '<span class="em">' + E(x.Admin) + '</span>'; }], ['Catatan', function (x) { return E(x.Catatan) || '–'; }]], r, { st: s, id: 'riw', nama: 'perpindahan', kosong: 'Belum ada perpindahan kelas', bantu: 'Riwayat muncul setelah siswa pindah atau naik kelas.' });
}

/* ---------- Daftar kelas ---------- */
function segarKelas() {
  var k = Data.c.kelas.d, th = HST.kls.tahun, jml = {}, ini = th === k.tahun;
  siswaSemua().forEach(function (s) { if (s.Status_Aktif === 'Aktif') jml[s.Kelas] = (jml[s.Kelas] || 0) + 1; });
  $('#klsA').innerHTML = ini ? '<button class="tb" data-a="kelasSalin" data-ke="' + tahunNaik(k.tahun) + '">' + ik('salin') + 'Salin ke ' + tahunNaik(k.tahun) + '</button>' : '<button class="tb" data-a="tahunJalan" data-th="' + E(th) + '">' + ik('cek') + 'Jadikan tahun berjalan</button>';
  $('#tbl').innerHTML = tabel([['Kelas', function (x) { return '<b class="nm">' + E(x.nama) + '</b>'; }, 'ut'], ['Tingkat', function (x) { return x.tingkat; }], ['Unit', pilihUnit], ['Tahun Ajaran', function (x) { return E(x.tahun); }], ['Siswa Aktif', function (x) { return ini ? angka(jml[x.nama]) : '–'; }], ['Status', function (x) { return chip(x.status); }], ['Aksi', function (x) { var a = x.status === 'Aktif'; return '<div class="ak"><button class="tb kc' + (a ? ' tepi' : '') + '" data-a="kelasStatus" data-id="' + E(x.id) + '" data-v="' + (a ? '' : '1') + '">' + (a ? 'Nonaktifkan' : 'Aktifkan') + '</button></div>'; }, 'kn']], k.kelas.filter(function (x) { return x.tahun === th; }).sort(function (a, b) { return urutKelas(a.nama, b.nama); }), { st: HST.kls, id: 'kls', nama: 'kelas', per: 60, kosong: 'Belum ada kelas di ' + th, bantu: 'Tambahkan lewat formulir di atas.' });
}
/* Unit tiap kelas: dasar filter dan perbandingan unit di dashboard */
function pilihUnit(x) {
  var o = {}; unitDipakai().concat(unitResmi(), Data.c.kelas.d.kelas.map(function (k) { return k.unit; })).forEach(function (u) { if (u) o[u] = 1; });
  return '<select class="ku" data-id="' + E(x.id) + '" aria-label="Unit kelas ' + E(x.nama) + '">' + opsi([['', 'Otomatis: ' + (x.oto || '–')]].concat(Object.keys(o).sort(), [['+', '+ Unit baru…']]), x.unit || '') + '</select>';
}
function simpanUnit(id, unit) {
  var k = Data.c.kelas.d.kelas.filter(function (x) { return x.id === id; })[0], lama = k.unit; k.unit = unit; segarKelas(); toast('Menyimpan…', 'proses');
  API.tulis('kelas.unit', { id: id, unit: unit }, { diam: true }).then(function (x) { terapkanKelas(x); if (Router.kini.id === 'reposisi' && HST.rep.tab === 'kelas') segarKelas(); toast('Unit kelas ' + k.nama + ' tersimpan'); }, function (e) { if (!Sesi.boot) return; k.unit = lama; if (Router.kini.id === 'reposisi' && HST.rep.tab === 'kelas') segarKelas(); gagal(e); });
}
document.addEventListener('change', function (e) {
  var t = e.target; if (!t.matches('.ku')) return; var id = t.dataset.id;
  if (t.value !== '+') return simpanUnit(id, t.value);
  segarKelas(); buka(kepalaDialog('Unit baru') + '<form data-s="unitBaru" data-id="' + E(id) + '"><div class="di"><div class="fd"><label for="ub">Nama unit</label><input id="ub" name="unit" maxlength="100" placeholder="Contoh: SMAIT" required></div></div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>', 'kecil'); $('#ub').focus();
});
Aksi.unitBaru = function (f) { var u = f.unit.value.trim(); if (!u) return; tutupLapis(true); simpanUnit(f.dataset.id, u); };
function terapkanKelas(x) { Data.isi('kelas', x.data, x.versi ? x.versi.b.kelas : ''); Data.setelahTulis(x, ['kelas']); }
Aksi.kelasTambah = function (f, b) { sibuk(b, API.tulis('kelas.tambah', { nama: f.nama.value, tahun: f.tahun.value.trim() }).then(function (x) { terapkanKelas(x); HST.kls.tahun = f.tahun.value.trim(); toast('Kelas ' + f.nama.value.trim() + ' ditambahkan'); Router.gambar(false); $('#kn').focus(); }).catch(gagal)); };
Aksi.kelasStatus = function (b) { sibuk(b, API.tulis('kelas.status', { id: b.dataset.id, aktif: !!b.dataset.v }).then(function (x) { terapkanKelas(x); segarKelas(); toast('Status kelas diperbarui'); }).catch(gagal)); };
Aksi.kelasSalin = function (b) { var ke = b.dataset.ke; sibuk(b, API.tulis('kelas.salin', { dari: Data.c.kelas.d.tahun, ke: ke }).then(function (x) { terapkanKelas(x); HST.kls.tahun = ke; Router.gambar(false); toast('Daftar kelas ' + ke + ' siap'); }).catch(gagal)); };
Aksi.tahunJalan = function (b) {
  var th = b.dataset.th;
  konfirmasi({ judul: 'Jadikan ' + th + ' tahun berjalan?', isi: 'Pindah kelas akan memakai daftar kelas ' + E(th) + '. Lakukan ini setelah proses naik kelas selesai.', ya: 'Ya, ganti' }).then(function (ok) {
    if (ok) API.tulis('setelan.simpan', { tahun: th }).then(function (x) { Sesi.terapkan(x.data); Data.c.kelas.d.tahun = th; HST.naik.tahun = ''; Data.setelahTulis(x, []); Router.gambar(false); toast('Tahun ajaran berjalan: ' + th); }).catch(gagal);
  });
};
