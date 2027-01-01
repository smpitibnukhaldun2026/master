/* ajar.js — mata pelajaran, tugas mengajar, jadwal, wali kelas, impornya, dan halaman Jadwal Saya untuk guru. */
HST.ajar = { tab: 'guru', q: '', unit: '', uk: '', isi: '', hal: 1, lihat: 'kelas', kelas: '', guru: '' };
var TAB_AJAR = [['guru', 'Tugas Guru', 'pegawai'], ['jadwal', 'Jadwal', 'ajar'], ['wali', 'Wali Kelas', 'pintu'], ['mapel', 'Mata Pelajaran', 'laporan']], HARI_AJAR = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
function ajar() { return Data.c.ajar.d; }
function mapelNama(id) { var m = ajar().mapel.filter(function (x) { return x.id === id; })[0]; return m ? m.nama : ''; }
function namaGuru(id) { var g = orang('Pegawai', id); return g ? g.Nama_Lengkap : 'Pegawai ' + id; }
function guruAktif() { return pegawaiSemua().filter(function (r) { return r.Status_Kerja === 'Aktif'; }).sort(function (a, b) { return a.Nama_Lengkap < b.Nama_Lengkap ? -1 : 1; }); }
function opsiGuru(pilih, kosong) { return opsi(guruAktif().map(function (r) { return [r.ID_Pegawai, r.Nama_Lengkap]; }), pilih, kosong); }
/* Tugas per guru: [{ mapel, kelas: [...] }] */
function tugasGuru(id) { var o = {}; ajar().tugas.forEach(function (t) { if (t[1] === id) { (o[t[2]] = o[t[2]] || []); if (t[3]) o[t[2]].push(t[3]); } }); return Object.keys(o).map(function (m) { return { mapel: mapelNama(m), kelas: o[m].sort(urutKelas) }; }).sort(function (a, b) { return a.mapel < b.mapel ? -1 : 1; }); }
/* Guru atau kelas yang sama pada jam yang beririsan */
function bentrok() {
  var J = ajar().jadwal, o = {}; J.forEach(function (a, i) { for (var k = i + 1; k < J.length; k++) { var b = J[k]; if (a[1] === b[1] && a[2] < b[3] && b[2] < a[3] && (a[6] === b[6] || a[4] === b[4])) { o[a[0]] = o[b[0]] = 1; } } }); return o;
}
function terapkanAjar(x) { Data.isi('ajar', x.data, x.versi ? x.versi.b.ajar : ''); Data.setelahTulis(x, ['ajar']); }
function simpanAjar(aksi, p, b, pesan) { return sibuk(b, API.tulis(aksi, p).then(function (x) { terapkanAjar(x); tutupLapis(true); if (Router.kini.id === 'ajar') Router.gambar(false); toast(pesan); }).catch(gagal)); }

/* Unit yang punya kelas aktif di tahun ini */
function unitKelasAjar(th) { var u = petaUnit(), o = {}; kelasAktif(th).forEach(function (k) { o[u(k)] = 1; }); return Object.keys(o).sort(); }
Hal.ajar = {
  judul: 'Mapel & Jadwal', data: ['ajar', 'pegawai', 'kelas', 'unit'],
  render: function () {
    var s = HST.ajar, d = ajar(), un = unitDipakai(), uks = unitKelasAjar(d.tahun), puk, kosong = !d.tugas.length && !d.jadwal.length, isi = {
      guru: function () { return '<div class="kartu flt f3">' + cariKotak('ajar.q', 'Cari guru, mapel, atau kelas...') + pilihKotak('ajar.unit', un, 'Semua Unit') + pilihKotak('ajar.isi', [['belum', 'Belum ada tugas'], ['semua', 'Tampilkan semua pegawai']], 'Guru saja') + '</div><div class="kartu rapat" id="tbl"></div>'; },
      jadwal: function () {
        var kl = kelasAktif(d.tahun).filter(function (k) { return !s.uk || puk(k) === s.uk; }), gr = guruAktif().filter(function (g) { return d.tugas.some(function (t) { return t[1] === g.ID_Pegawai && (!s.uk || t[3] && puk(t[3]) === s.uk); }); }); if (kl.indexOf(s.kelas) < 0) s.kelas = kl.filter(function (k) { return d.jadwal.some(function (j) { return j[4] === k; }); })[0] || kl[0] || ''; if (!gr.some(function (g) { return g.ID_Pegawai === s.guru; })) s.guru = gr[0] ? gr[0].ID_Pegawai : '';
        return '<div class="kartu flt fjd">' + pilihKotak('ajar.uk', uks, 'Semua Unit') + pilihKotak('ajar.lihat', [['kelas', 'Lihat per kelas'], ['guru', 'Lihat per guru']], '', 'Cara melihat') + (s.lihat === 'guru' ? pilihKotak('ajar.guru', gr.map(function (g) { return [g.ID_Pegawai, g.Nama_Lengkap]; }), '', 'Guru') : pilihKotak('ajar.kelas', kl, '', 'Kelas')) + '<button class="tb utama" data-a="jadwalForm">' + ik('tambah') + 'Tambah Jadwal</button></div><div id="jdw"></div>';
      },
      wali: function () { return '<p class="ket">' + ik('info') + '<span>Pilih nama guru, langsung tersimpan. Wali kelas bisa melihat daftar siswa kelasnya di halaman Jadwal Saya.</span></p><div class="kartu flt f1">' + pilihKotak('ajar.uk', uks, 'Semua Unit') + '</div><div class="kartu rapat" id="tbl"></div>'; },
      mapel: function () { return saringMapel('<button class="tb utama" data-a="mapelForm">' + ik('tambah') + 'Tambah Mapel</button>') + '<div class="kartu rapat" id="tbl"></div>'; }
    };
    if (uks.indexOf(s.uk) < 0) s.uk = ''; puk = petaUnit(); isi = isi[s.tab]();
    return kepala('Mapel & Jadwal', 'Tahun ajaran ' + d.tahun + '. Siapa mengajar apa, di kelas mana, dan jam berapa. Aplikasi lain ikut memakai data ini.', '<button class="tb utama" data-a="imporAjar">' + ik('unggah') + 'Impor Excel</button>') +
      (kosong ? '<div class="awas">' + ik('info') + '<span>Belum ada data tahun ini. Paling cepat lewat <b>Impor Excel</b>: satu berkas untuk mapel, tugas guru, jadwal, dan wali kelas.' + (d.lalu ? ' Atau <button class="tl" data-a="ajarSalin">salin ' + angka(d.lalu.n) + ' tugas dari ' + E(d.lalu.tahun) + '</button>' : '') + '</span></div>' : '') +
      '<div class="tab" role="tablist">' + TAB_AJAR.map(function (x) { return '<button role="tab" data-a="ajarTab" data-t="' + x[0] + '" aria-selected="' + (x[0] === s.tab) + '">' + ik(x[2]) + x[1] + '</button>'; }).join('') + '</div>' + isi;
  },
  saring: function (k) { if (k === 'lihat' || k === 'uk' && HST.ajar.tab === 'jadwal') Router.gambar(false); },
  segar: function () {
    var s = HST.ajar, d = ajar(), wali = {}; Data.c.kelas.d.kelas.forEach(function (k) { if (k.tahun === d.tahun && k.status === 'Aktif' && k.wali) (wali[k.wali] = wali[k.wali] || []).push(k.nama); });
    if (s.tab === 'jadwal') { $('#jdw').innerHTML = papanJadwal(d, s); return; }
    if (s.tab === 'guru') {
      var L = pegawaiSemua().filter(function (r) { return r.Status_Kerja === 'Aktif' && (!s.unit || r.Unit_Kerja === s.unit); }).map(function (r) { var t = tugasGuru(r.ID_Pegawai); return { id: r.ID_Pegawai, nama: r.Nama_Lengkap, jab: r.Jabatan, unit: r.Unit_Kerja, t: t, w: wali[r.ID_Pegawai] || [], cari: t.map(function (x) { return x.mapel + ' ' + x.kelas.join(' '); }).join(' ') }; });
      L = L.filter(function (r) { var g = /guru|pengajar|ustad/i.test(r.jab) || r.t.length || r.w.length; return s.isi === 'semua' || (s.isi === 'belum' ? g && !r.t.length : g); });
      L = saring(L, s, ['nama', 'jab', 'cari']).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
      $('#tbl').innerHTML = tabel([['Guru', function (r) { return '<b class="nm">' + E(r.nama) + '</b><small>' + E([r.jab, r.unit].filter(Boolean).join(' · ')) + '</small>'; }, 'ut'], ['Mapel dan Kelas', function (r) { return r.t.length ? '<div class="tgs">' + r.t.map(function (x) { return '<span><b>' + E(x.mapel) + '</b> ' + (x.kelas.length ? E(x.kelas.join(', ')) : '<em>kelas belum diisi</em>') + '</span>'; }).join('') + '</div>' : '<span class="sb">Belum ada tugas</span>'; }], ['Wali Kelas', function (r) { return E(r.w.join(', ')) || '–'; }], ['Aksi', function (r) { return '<button class="tb kc" data-a="tugasForm" data-id="' + E(r.id) + '">' + ik('pensil') + 'Atur</button>'; }, 'kn']], L, { st: s, id: 'ajar', nama: 'guru', kosong: s.isi === 'belum' ? 'Semua guru sudah punya tugas' : 'Guru tidak ditemukan', bantu: s.isi === 'belum' ? ' ' : 'Pegawai dengan jabatan guru tampil di sini. Pilih Tampilkan semua pegawai untuk melihat yang lain.' });
    } else if (s.tab === 'wali') {
      var K = Data.c.kelas.d.kelas.filter(function (k) { return k.tahun === d.tahun && k.status === 'Aktif' && (!s.uk || (k.unit || k.oto) === s.uk); }).sort(function (a, b) { return urutKelas(a.nama, b.nama); });
      $('#tbl').innerHTML = tabel([['Kelas', function (k) { return '<b class="nm">' + E(k.nama) + '</b>'; }, 'ut'], ['Unit', function (k) { return E(k.unit || k.oto); }], ['Wali Kelas', function (k) { return '<select class="wl" data-wali="' + E(k.id) + '" aria-label="Wali kelas ' + E(k.nama) + '">' + opsiGuru(k.wali, 'Belum ada') + '</select>'; }]], K, { st: { hal: 1 }, per: 200, nama: 'kelas', kosong: 'Belum ada kelas', bantu: 'Tambahkan di Reposisi Siswa, tab Daftar Kelas.' });
    } else {
      var hit = function (i, l) { var o = {}; l.forEach(function (t) { (o[t[i]] = o[t[i]] || []).push(t); }); return o; }, F = mapelTersaring(), T = hit(2, d.tugas.filter(function (t) { return !t[3] || F.di(t[3]); })), J = hit(5, d.jadwal.filter(function (j) { return F.di(j[4]); }));
      $('#tbl').innerHTML = tabel([['Mata Pelajaran', function (m) { return '<b class="nm">' + E(m.nama) + '</b>'; }, 'ut'], F.kolom, ['Kode', function (m) { return E(m.kode) || '–'; }], ['Guru', function (m) { return angka((T[m.id] || []).map(function (t) { return t[1]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).length); }], ['Jadwal per minggu', function (m) { return angka((J[m.id] || []).length); }], ['Aksi', function (m) { return '<div class="ak"><button class="tb kc" data-a="mapelForm" data-id="' + E(m.id) + '">' + ik('pensil') + 'Ubah</button><button class="tb kc tepi" data-a="mapelHapus" data-id="' + E(m.id) + '">' + ik('hapus') + 'Hapus</button></div>'; }, 'kn']], F.daftar, { st: { hal: 1 }, per: 300, nama: 'mapel', kosong: F.kosong, bantu: F.unit ? F.bantu : d.mapel.length ? ' ' : 'Mapel dibuat otomatis saat impor atau saat mengatur tugas guru.' });
    }
  }
};
function papanJadwal(d, s) {
  var perGuru = s.lihat === 'guru', J = d.jadwal.filter(function (j) { return perGuru ? j[6] === s.guru : j[4] === s.kelas; }), b = bentrok(), nb = Object.keys(b).length;
  var hari = HARI_AJAR.filter(function (h, i) { return i < 5 || d.jadwal.some(function (j) { return j[1] === h; }); });
  return (nb ? '<div class="awas">' + ik('awas') + '<span>' + nb + ' jadwal beririsan (guru atau kelas yang sama di jam yang sama), ditandai merah. Abaikan bila memang kelas gabungan.</span></div>' : '') + '<div class="papan">' + hari.map(function (h) {
    var l = J.filter(function (j) { return j[1] === h; }).sort(function (x, y) { return x[2] < y[2] ? -1 : 1; });
    return '<section><h3>' + h + '</h3>' + (l.length ? l.map(function (j) { return '<button class="jd' + (b[j[0]] ? ' bn' : '') + '" data-a="jadwalForm" data-id="' + E(j[0]) + '"><time>' + E(j[2]) + '–' + E(j[3]) + '</time><b>' + E(mapelNama(j[5])) + '</b><small>' + E((perGuru ? 'Kelas ' + j[4] : namaGuru(j[6])) + (j[7] ? ' · ' + j[7] : '')) + '</small></button>'; }).join('') : '<p class="sb">Kosong</p>') + '</section>';
  }).join('') + '</div>';
}
Aksi.ajarTab = function (b) { HST.ajar.tab = b.dataset.t; HST.ajar.hal = 1; Router.gambar(false); };
Aksi.ajarSalin = function (b) { simpanAjar('ajar.salin', {}, b, 'Tugas mengajar tahun lalu disalin'); };

/* ---------- Tugas satu guru ---------- */
function daftarMapel() { return '<datalist id="dlM">' + ajar().mapel.map(function (m) { return '<option value="' + E(m.nama) + '">'; }).join('') + '</datalist>'; }
function barisTugas(t) {
  var punya = t.kelas, kl = kelasAktif(ajar().tahun);
  return '<fieldset class="tgb"><legend>Mata pelajaran</legend><div class="tgm"><input name="mapel" list="dlM" value="' + E(t.mapel) + '" placeholder="Ketik atau pilih, contoh Matematika" aria-label="Mata pelajaran" maxlength="80" autocomplete="off"><button type="button" class="ib" data-a="tugasBuang" aria-label="Hapus mapel ini">' + ik('hapus') + '</button></div><div class="kls">' + kl.map(function (k) { return '<label><input type="checkbox" value="' + E(k) + '"' + (punya.indexOf(k) >= 0 ? ' checked' : '') + '><span><b>' + E(k) + '</b></span></label>'; }).join('') + '</div></fieldset>';
}
Aksi.tugasForm = function (b) {
  var id = b.dataset.id, t = tugasGuru(id); if (!t.length) t = [{ mapel: '', kelas: [] }];
  buka(kepalaDialog('Tugas mengajar', namaGuru(id)) + '<form data-s="tugasSimpan" data-id="' + E(id) + '" novalidate><div class="di"><div id="tgL">' + t.map(barisTugas).join('') + '</div><button type="button" class="tb" data-a="tugasTambah">' + ik('tambah') + 'Tambah mapel</button>' + daftarMapel() + '</div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>');
};
Aksi.tugasTambah = function () { $('#tgL').insertAdjacentHTML('beforeend', barisTugas({ mapel: '', kelas: [] })); var i = $$('#tgL [name=mapel]').pop(); i.focus(); i.scrollIntoView({ block: 'nearest' }); };
Aksi.tugasBuang = function (b) { b.closest('fieldset').remove(); };
Aksi.tugasSimpan = function (f, b) {
  var salah = null, l = $$('fieldset', f).map(function (x) { var m = $('[name=mapel]', x).value.trim(), k = $$(':checked', x).map(function (c) { return c.value; }); if (!m && k.length) salah = $('[name=mapel]', x); return { mapel: m, kelas: k }; }).filter(function (x) { return x.mapel; });
  if (salah) { salah.focus(); return toast('Isi nama mata pelajarannya.', 'galat'); } simpanAjar('ajar.guru', { id: f.dataset.id, daftar: l }, b, 'Tugas mengajar tersimpan');
};

/* ---------- Jadwal ---------- */
Aksi.jadwalForm = function (b) {
  var s = HST.ajar, j = ajar().jadwal.filter(function (x) { return x[0] === b.dataset.id; })[0], v = j || ['', 'Senin', '07:00', '08:20', s.lihat === 'kelas' ? s.kelas : '', '', s.lihat === 'guru' ? s.guru : '', ''], F = function (id, l, i) { return '<div class="fd"><label for="' + id + '">' + l + '</label>' + i + '</div>'; };
  buka(kepalaDialog(j ? 'Ubah jadwal' : 'Tambah jadwal') + '<form data-s="jadwalSimpan" data-id="' + E(v[0]) + '" novalidate><div class="di"><div class="fg t3">' + F('jh', 'Hari', '<select id="jh" name="hari">' + opsi(HARI_AJAR, v[1]) + '</select>') + F('jm', 'Mulai', '<input id="jm" name="mulai" type="time" value="' + E(v[2]) + '">') + F('js', 'Selesai', '<input id="js" name="selesai" type="time" value="' + E(v[3]) + '">') + '</div><div class="fg">' + F('jg', 'Guru', '<select id="jg" name="pegawai">' + opsiGuru(v[6], 'Pilih guru') + '</select>') + F('jk', 'Kelas', '<select id="jk" name="kelas">' + opsi(kelasAktif(ajar().tahun), v[4], 'Pilih kelas') + '</select>') + F('jp', 'Mata pelajaran', '<input id="jp" name="mapel" list="dlM" value="' + E(j ? mapelNama(v[5]) : '') + '" maxlength="80" autocomplete="off">') + F('jr', 'Ruang', '<input id="jr" name="ruang" value="' + E(v[7]) + '" maxlength="40" placeholder="Boleh kosong">') + '</div>' + daftarMapel() + '</div><footer class="df">' + (j ? '<button type="button" class="tb tepi" data-a="jadwalHapus" data-id="' + E(v[0]) + '">' + ik('hapus') + 'Hapus</button>' : '') + '<button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>');
  /* Guru yang hanya mengampu satu mapel langsung terisi */
  $('#jg').addEventListener('change', function () { var t = tugasGuru(this.value); if (!$('#jp').value && t.length === 1) $('#jp').value = t[0].mapel; });
};
Aksi.jadwalSimpan = function (f, b) {
  var p = { id: f.dataset.id }; ['hari', 'mulai', 'selesai', 'pegawai', 'kelas', 'mapel', 'ruang'].forEach(function (k) { p[k] = f[k].value.trim(); });
  var k = !p.pegawai ? 'pegawai' : !p.kelas ? 'kelas' : !p.mapel ? 'mapel' : p.mulai >= p.selesai ? 'selesai' : ''; if (k) { f[k].focus(); return toast({ pegawai: 'Pilih guru.', kelas: 'Pilih kelas.', mapel: 'Isi mata pelajaran.', selesai: 'Jam selesai harus setelah jam mulai.' }[k], 'galat'); }
  simpanAjar('jadwal.simpan', p, b, 'Jadwal tersimpan');
};
Aksi.jadwalHapus = function (b) { simpanAjar('jadwal.hapus', { id: b.dataset.id }, b, 'Jadwal dihapus'); };

/* ---------- Mapel & wali kelas ---------- */
Aksi.mapelForm = function (b) {
  var m = ajar().mapel.filter(function (x) { return x.id === b.dataset.id; })[0] || { id: '', nama: '', kode: '' };
  buka(kepalaDialog(m.id ? 'Ubah mapel' : 'Tambah mapel') + '<form data-s="mapelSimpan" data-id="' + E(m.id) + '" novalidate><div class="di"><div class="fd"><label for="mn">Nama mata pelajaran</label><input id="mn" name="nama" value="' + E(m.nama) + '" maxlength="80" autocomplete="off"></div><div class="fd"><label for="mk">Kode</label><input id="mk" name="kode" value="' + E(m.kode) + '" maxlength="12" placeholder="Boleh kosong"></div></div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>', 'kecil'); $('#mn').focus();
};
Aksi.mapelSimpan = function (f, b) { if (f.nama.value.trim().length < 2) { f.nama.focus(); return toast('Nama mapel minimal 2 karakter.', 'galat'); }
  var u = HST.jabatan.mu, lama = {}; ajar().mapel.forEach(function (m) { lama[m.id] = 1; });
  /* Mapel baru yang dibuat saat satu unit dipilih langsung masuk unit itu, supaya tidak hilang dari daftar */
  if (!f.dataset.id && u && u !== '-' && mapelBisaUnit()) return sibuk(b, API.tulis('mapel.simpan', { nama: f.nama.value, kode: f.kode.value }).then(function (x) { terapkanAjar(x); return API.tulis('mapel.unit', { unit: u, masuk: x.data.mapel.filter(function (m) { return !lama[m.id]; }).map(function (m) { return m.id; }) }); }).then(function (x) { terapkanAjar(x); tutupLapis(true); if (Router.kini.id === 'ajar') Router.gambar(false); toast('Mapel tersimpan untuk ' + u); }).catch(gagal));
  simpanAjar('mapel.simpan', { id: f.dataset.id, nama: f.nama.value, kode: f.kode.value }, b, 'Mapel tersimpan'); };
Aksi.mapelHapus = function (b) {
  var id = b.dataset.id, d = ajar(), n = d.tugas.filter(function (t) { return t[2] === id; }).length + d.jadwal.filter(function (t) { return t[5] === id; }).length, lain = d.mapel.filter(function (m) { return m.id !== id; }).map(function (m) { return [m.id, m.nama]; });
  buka(kepalaDialog('Hapus ' + mapelNama(id)) + '<form data-s="mapelBuang" data-id="' + E(id) + '"><div class="di"><p>' + (n ? 'Masih dipakai ' + angka(n) + ' tugas dan jadwal. Pilih mapel penggantinya, semuanya akan dipindahkan ke sana.' : 'Mapel ini belum dipakai. Aman dihapus.') + '</p>' + (n ? '<div class="fd"><label for="mg">Gabungkan ke</label><select id="mg" name="ke">' + opsi(lain, '', 'Pilih mapel') + '</select></div>' : '') + '</div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb bahaya" type="submit">' + (n ? 'Gabungkan' : 'Hapus') + '</button></footer></form>', 'kecil');
};
Aksi.mapelBuang = function (f, b) { if (f.ke && !f.ke.value) return toast('Pilih mapel penggantinya.', 'galat'); simpanAjar('mapel.hapus', { id: f.dataset.id, ke: f.ke ? f.ke.value : '' }, b, f.ke ? 'Mapel digabungkan' : 'Mapel dihapus'); };
document.addEventListener('change', function (e) {
  var id = e.target.dataset && e.target.dataset.wali; if (!id) return; var k = Data.c.kelas.d.kelas.filter(function (x) { return x.id === id; })[0], lama = k.wali; k.wali = e.target.value;
  API.tulis('kelas.wali', { id: id, pegawai: k.wali }, { diam: true }).then(function (x) { terapkanKelas(x); toast('Wali kelas ' + k.nama + ' tersimpan'); }, function (er) { if (!Sesi.boot) return; k.wali = lama; if (Router.kini.id === 'ajar') Hal.ajar.segar(); gagal(er); });
});

/* ---------- Impor Excel: satu berkas untuk semuanya ---------- */
var IA = null;
Aksi.imporAjar = function () { IA = null; dialogAjar(); };
Aksi.templateAjar = function () {
  var d = ajar(), kl = kelasAktif(d.tahun), gr = guruAktif(), judul = ['Nama Guru', 'Mata Pelajaran', 'Kelas', 'Hari', 'Mulai', 'Selesai', 'Ruang', 'Wali Kelas'];
  var kelola = [['Nama Guru', 'Wajib. Pilih dari daftar, atau tulis NIP atau emailnya.', gr[0] ? gr[0].Nama_Lengkap : 'Budi Santoso, S.Pd.'], ['Mata Pelajaran', 'Wajib. Mapel baru dibuat otomatis.', 'Matematika'], ['Kelas', 'Boleh beberapa, pisahkan dengan koma.', '7A, 7B'], ['Hari', 'Kosongkan bila hanya mengisi tugas mengajar.', 'Senin'], ['Mulai', 'Jam mulai.', '07.00'], ['Selesai', 'Jam selesai.', '08.20'], ['Ruang', 'Boleh kosong.', 'Lab IPA'], ['Wali Kelas', 'Tulis Ya bila guru ini wali kelas tersebut. Mata Pelajaran boleh kosong di baris ini.', 'Ya'], ['', '', ''], ['Catatan', 'Satu baris per jam pelajaran. Belum punya jadwal? Isi tiga kolom pertama saja.', ''], ['Catatan', 'Isi tab Mengajar mulai baris 2. Jangan mengubah judul kolom.', '']];
  var pilihan = [{ kolom: 3, daftar: HARI_AJAR, pesan: 'Pilih nama hari.' }]; if (gr.length) pilihan.push({ kolom: 0, rumus: "'Daftar Guru'!$A$2:$A$" + (gr.length + 1), pesan: 'Nama ini tidak ada di daftar. Lanjutkan hanya bila memakai NIP atau email.' });
  Ekspor.unduh(Ekspor.buku([{ nama: 'Mengajar', head: judul, rows: tugasUntukBerkas(), lebar: [34, 24, 16, 11, 10, 10, 14, 12], pilihan: pilihan }, { nama: 'Petunjuk', head: ['Kolom', 'Cara mengisi', 'Contoh'], rows: kelola, lebar: [18, 74, 30] }, { nama: 'Daftar Guru', head: ['Nama Guru', 'NIP', 'Email'], rows: gr.map(function (r) { return [r.Nama_Lengkap, r.NIP, r.Email]; }), lebar: [36, 24, 34] }, { nama: 'Daftar Kelas', head: ['Kelas'], rows: kl.map(function (k) { return [k]; }), lebar: [14] }]), 'Template Mapel dan Jadwal.xlsx'); toast('Template diunduh');
};
/* Template berisi data yang sudah ada, jadi sekaligus menjadi ekspor yang bisa disunting */
function tugasUntukBerkas() {
  var d = ajar(), ada = {}, o = d.jadwal.slice().sort(function (a, b) { return HARI_AJAR.indexOf(a[1]) - HARI_AJAR.indexOf(b[1]) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0); }).map(function (j) { ada[[j[6], j[5], j[4]]] = 1; return [namaGuru(j[6]), mapelNama(j[5]), j[4], j[1], j[2].replace(':', '.'), j[3].replace(':', '.'), j[7], '']; });
  d.tugas.forEach(function (t) { if (!ada[[t[1], t[2], t[3]]]) o.push([namaGuru(t[1]), mapelNama(t[2]), t[3], '', '', '', '', '']); });
  Data.c.kelas.d.kelas.forEach(function (k) { if (k.tahun === d.tahun && k.status === 'Aktif' && k.wali) o.push([namaGuru(k.wali), '', k.nama, '', '', '', '', 'Ya']); }); return o;
}
function dialogAjar() {
  var h = IA && IA.hasil, d;
  if (!h) {
    d = buka(kepalaDialog('Impor mapel dan jadwal', 'Satu berkas Excel untuk mapel, tugas guru, jadwal, dan wali kelas.') + '<div class="di"><div class="lk"><div><i>1</i><div><b>Unduh template</b><p>Sudah berisi daftar guru dan kelas untuk dipilih' + (ajar().tugas.length ? ', serta data yang sudah ada' : '') + '.</p><button class="tb" data-a="templateAjar">' + ik('excel', 'ij') + 'Unduh Template Excel</button></div></div><div><i>2</i><div><b>Isi lalu unggah</b><p>Belum punya jadwal? Cukup isi guru, mapel, dan kelas. Belum ada yang disimpan sebelum Anda menekan Impor.</p><label class="jt" id="jtA"><input type="file" id="fA" accept=".xlsx,.csv">' + ik('unggah') + '<b>Pilih atau seret berkas</b><span>.xlsx atau .csv, maksimal 3.000 baris</span></label></div></div></div></div>');
    $('#fA', d).addEventListener('change', function () { periksaAjar(this.files[0]); }); var j = $('#jtA', d); ['dragover', 'dragleave', 'drop'].forEach(function (ev) { j.addEventListener(ev, function (e) { e.preventDefault(); j.classList.toggle('atas2', ev === 'dragover'); if (ev === 'drop') periksaAjar(e.dataTransfer.files[0]); }); }); return;
  }
  var K = function (n, t, w) { return '<div><b>' + angka(n) + '</b><span class="chip ' + w + '">' + t + '</span></div>'; }, jml = h.tugas + h.jadwal + h.wali + h.hapus;
  d = buka(kepalaDialog('Hasil pemeriksaan', IA.nama) + '<div class="di"><div class="rk">' + K(h.tugas, 'Tugas baru', 'hijau') + K(h.jadwal, 'Jadwal baru', 'ungu') + K(h.wali, 'Wali kelas', 'ungu') + K(h.sama, 'Sudah ada', 'abu') + K(h.jumlah_tolak, 'Dilewati', 'merah') + '</div>' + (h.mapel_baru.length ? '<div class="awas">' + ik('awas') + '<span>Mapel baru yang akan dibuat: <b>' + E(h.mapel_baru.join(', ')) + '</b>. Pastikan bukan salah ketik.</span></div>' : '') +
    (h.ada_jadwal && (h.jadwal || h.hapus || IA.ganti) ? '<label class="cb"><input type="checkbox" id="gnt"' + (IA.ganti ? ' checked' : '') + '><span>Ganti seluruh jadwal ' + E(h.tahun) + ' dengan isi berkas<small>' + angka(h.ada_jadwal) + ' jadwal yang sekarang dihapus dulu. Tugas mengajar dan wali kelas tidak dihapus.</small></span></label>' : '') + daftarBaris(h.tolak, 'Dilewati, perbaiki di berkas lalu unggah lagi') + '</div><footer class="df"><button class="tb" data-a="imporAjar">Ganti berkas</button><button class="tb utama" data-a="ajarJalan"' + (jml ? '' : ' disabled') + '>' + ik('unggah') + (jml ? 'Impor sekarang' : 'Tidak ada yang baru') + '</button></footer>');
  var g = $('#gnt', d); if (g) g.addEventListener('change', function () { IA.ganti = g.checked; g.disabled = true; pindaiAjar(); });
}
function periksaAjar(f) {
  if (!f) return; toast('Membaca ' + f.name + '…', 'proses');
  Baca.berkas(f).then(function (v) { while (v.length && !v[v.length - 1].join('').trim()) v.pop(); if (v.length < 2) throw new Galat('BERKAS', 'Berkas belum berisi data. Isi tab Mengajar mulai baris 2.'); IA = { nama: f.name, nilai: v, ganti: false }; return pindaiAjar(); }).catch(function (e) { gagal(e); var i = $('#fA'); if (i) i.value = ''; });
}
function pindaiAjar() { var s = IA; toast('Memeriksa…', 'proses'); return API.tulis('ajar.impor', { nilai: s.nilai, ganti: s.ganti, pindai: true }, { diam: true, batasMs: 180000 }).then(function (x) { if (s !== IA || !$('#lapis dialog')) return; s.hasil = x.data; dialogAjar(); toast('Pemeriksaan selesai'); }, function (e) { gagal(e); if (s === IA && s.hasil && $('#lapis dialog')) { s.ganti = !s.ganti; dialogAjar(); } }); }
Aksi.ajarJalan = function (b) {
  var s = IA, d = $('#lapis dialog'); d.dataset.kunci = '1'; $$('button,input', d).forEach(function (x) { x.disabled = true; }); b.classList.add('sibuk'); toast('Mengimpor…', 'proses');
  API.tulis('ajar.impor', { nilai: s.nilai, ganti: s.ganti }, { diam: true, batasMs: 300000, sesudah: [['ajar.list', {}], ['kelas.list', {}]] }).then(function (x) {
    IA = null; Data.setelahTulis(x, []); ['ajar', 'kelas'].forEach(function (k, i) { var r = x.sesudah[i]; if (r.ok) Data.isi(k, r.data, r.ver); }); tutupLapis(true); Router.tertunda = false; if (Router.kini.id === 'ajar') Router.gambar(false); toast(angka(x.data.tugas) + ' tugas dan ' + angka(x.data.jadwal) + ' jadwal masuk');
  }, function (e) { gagal(e); if (Sesi.boot) { dialogAjar(); Data.segarkan(true); } });
};

/* ================= HALAMAN GURU ================= */
function tabGuru(id) { return '<div class="tab" role="tablist">' + [['jadwalku', 'Jadwal Saya'], ['biodata', 'Biodata Saya']].map(function (x) { return '<a role="tab" href="#/' + x[0] + '" aria-selected="' + (x[0] === id) + '">' + ik(x[0]) + x[1] + '</a>'; }).join('') + '</div>'; }
Hal.jadwalku = {
  judul: 'Jadwal Saya', data: ['jadwalku'],
  render: function () {
    var d = Data.c.jadwalku.d, w = kiniWIB(), hr = HARI[new Date(w.slice(0, 10) + 'T00:00:00Z').getUTCDay()], jam = w.slice(11, 16), kini = d.jadwal.filter(function (j) { return j.hari === hr; }), urut = function (a, b) { return a.mulai < b.mulai ? -1 : 1; }, g = {};
    var kartu = function (j, hi) { var st = hi ? j.selesai <= jam ? ' lw' : j.mulai <= jam ? ' sk' : '' : ''; return '<div class="jd' + st + '"><time>' + E(j.mulai) + '–' + E(j.selesai) + '</time><b>' + E(j.mapel) + '</b><small>Kelas ' + E(j.kelas) + (j.ruang ? ' · ' + E(j.ruang) : '') + (st === ' sk' ? ' · sedang berlangsung' : '') + '</small></div>'; };
    d.tugas.forEach(function (t) { (g[t.mapel] = g[t.mapel] || []).push(t); });
    var hari = HARI_AJAR.filter(function (h, i) { return i < 5 || d.jadwal.some(function (j) { return j.hari === h; }); });
    return tabGuru('jadwalku') + kepala('Jadwal Saya', 'Tahun ajaran ' + d.tahun) + (!d.tugas.length && !d.wali.length ? '<div class="kartu kosong">' + ik('jadwalku') + '<b>Belum ada tugas mengajar</b><p>Admin sekolah yang mengisi mapel, kelas, dan jadwal Anda.</p></div>' :
      (d.jadwal.length ? '<div class="kartu"><div class="kj"><div><h2>Hari ini, ' + hr + '</h2></div></div><div class="hrn">' + (kini.length ? kini.sort(urut).map(function (j) { return kartu(j, 1); }).join('') : '<p class="sb">Tidak ada jadwal mengajar hari ini.</p>') + '</div></div>' : '') +
      (d.tugas.length ? '<div class="kartu"><div class="kj"><div><h2>Mapel dan kelas yang diampu</h2></div></div><div class="tgs bsr">' + Object.keys(g).sort().map(function (m) { return '<span><b>' + E(m) + '</b> ' + (g[m].filter(function (t) { return t.kelas; }).map(function (t) { return E(t.kelas) + ' (' + t.siswa + ' siswa)'; }).join(', ') || '<em>kelas belum diisi</em>') + '</span>'; }).join('') + '</div></div>' : '') +
      (d.jadwal.length ? '<div class="papan">' + hari.map(function (h) { var l = d.jadwal.filter(function (j) { return j.hari === h; }).sort(urut); return '<section><h3>' + h + '</h3>' + (l.map(function (j) { return kartu(j); }).join('') || '<p class="sb">Kosong</p>') + '</section>'; }).join('') + '</div>' : '') +
      d.wali.map(function (k) { var L = k.siswa.filter(function (s) { return s[2] === 'L'; }).length; return '<details class="kartu wls"' + (d.wali.length === 1 ? ' open' : '') + '><summary><b>Wali kelas ' + E(k.kelas) + '</b> <span class="sb">' + k.siswa.length + ' siswa, ' + L + ' laki-laki, ' + (k.siswa.length - L) + ' perempuan</span></summary><ol>' + k.siswa.map(function (s) { return '<li><b>' + E(s[0]) + '</b><small>' + E(s[1] || 'NIS belum diisi') + ' · ' + E(s[2]) + '</small></li>'; }).join('') + '</ol></details>'; }).join(''));
  }
};
/* Biodata yang belum disimpan tidak hilang begitu saja saat pindah ke jadwal */
document.addEventListener('click', function (e) {
  var a = e.target.closest('a[href="#/jadwalku"]'); if (!a || !Router.kini || Router.kini.id !== 'biodata' || !Hal.biodata.sedangIsi()) return;
  e.preventDefault(); konfirmasi({ judul: 'Biodata belum disimpan', isi: 'Isian yang belum disimpan akan hilang bila Anda pindah halaman.', ya: 'Pindah saja', bahaya: true }).then(function (y) { if (y) { var f = $('#fbio'); if (f) f.dataset.kotor = ''; location.hash = '#/jadwalku'; } });
});
