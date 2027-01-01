/* profil.js — profil lengkap guru/pegawai dan siswa, terbuka saat barisnya diklik.
   Identitas, JP, kelas, dan jadwal diambil dari memori jadi tampil seketika; biodata pribadi menyusul dari server. */
var Profil = {
  PERLU: { Pegawai: ['kelas', 'jabatan', 'ajar'], Siswa: ['kelas', 'ajar', 'riwayat'] }, jalan: {}, salah: {},
  /* Biodata satu pegawai; permintaan yang sama menumpang */
  bio: function (id) { var s = this; return this.jalan[id] || (this.jalan[id] = Bio.muat(id).then(function (b) { delete s.jalan[id]; delete s.salah[id]; return b; }, function (e) { delete s.jalan[id]; s.salah[id] = e.message; throw e; })); },
  segar: function (t, id) { var d = $('#lapis dialog.profil'); if (!d || d.dataset.id !== id) return; var w = $('.di', d), y = w.scrollTop; w.innerHTML = Profil.isi(t, id); w.scrollTop = y; Foto.pasang(t, id, $('.av', w)); },
  isi: function (t, id) { var r = orang(t, id); return r ? (t === 'Siswa' ? isiSiswa : isiPegawai)(r, id) : ''; }
};
function lamaSejak(s) { var a = s.split('-').map(Number), b = kiniWIB().slice(0, 10).split('-').map(Number), n = (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0); return n < 0 ? null : { th: Math.floor(n / 12), bl: n % 12 }; }
function umur(s) { var n = s && lamaSejak(s); return n ? n.th + ' tahun' : ''; }
function masaKerja(s) { var n = s && lamaSejak(s); return n ? [n.th && n.th + ' tahun', n.bl && n.bl + ' bulan'].filter(Boolean).join(' ') || 'kurang dari sebulan' : ''; }
function pfBagian(judul, isi, kanan, penuh) { return '<section class="pb' + (penuh ? ' pn' : '') + '"><header><h3>' + judul + '</h3>' + (kanan || '') + '</header>' + isi + '</section>'; }
function pfData(l) { return '<dl class="pd">' + l.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd' + (x[1] ? '' : ' class="ks"') + '>' + (E(x[1]) || 'Belum diisi') + (x[1] && x[2] ? ' <small>' + E(x[2]) + '</small>' : '') + '</dd></div>'; }).join('') + '</dl>'; }
function pfKosong(t) { return '<p class="sb">' + t + '</p>'; }
function pfTunggu(k) { return pfKosong(Data.gagal[k] ? 'Belum dapat dimuat. ' + E(Data.gagal[k].message) : 'Memuat…'); }
function pfKepala(r, sub, chips, kanan) { return '<div class="pk">' + avatar(r.Nama_Lengkap, 'gd') + '<div><h2>' + E(r.Nama_Lengkap) + '</h2><p>' + sub + '</p><div class="pc">' + chips + '</div></div>' + (kanan || '') + '</div>'; }
var JK = { L: 'Laki-laki', P: 'Perempuan' };
/* Jadwal seminggu; ket(j) = keterangan di bawah mapel */
function pfJadwal(J, ket) {
  return '<div class="pj">' + HARI_AJAR.filter(function (h) { return J.some(function (j) { return j[1] === h; }); }).map(function (h) {
    return '<div><b>' + h + '</b>' + J.filter(function (j) { return j[1] === h; }).sort(function (a, b) { return a[2] < b[2] ? -1 : 1; }).map(function (j) { return '<span><time>' + E(j[2]) + '–' + E(j[3]) + '</time> ' + E(mapelNama(j[5])) + '<small>' + E(ket(j)) + (j[7] ? ' · ' + E(j[7]) : '') + '</small></span>'; }).join('') + '</div>';
  }).join('') + '</div>';
}

/* ---------- Guru dan pegawai ---------- */
function isiPegawai(r, id) {
  var ada = function (k) { return Data.punya([k]); }, siapJP = ada('jabatan') && ada('ajar') && ada('kelas'), l = siapJP ? jabPegawai(r) : [], total = jpTotal(l), d = Bio.ada(id), b = d && d.bio, n = bioIsi(id), nt = bioTotal();
  var JN = { Mengajar: ['Mengajar', 'ungu'], Tambahan: ['Tugas tambahan', 'hijau'], '': ['Jabatan', 'abu'] };
  var wali = ada('kelas') ? Data.c.kelas.d.kelas.filter(function (k) { return k.wali === id && k.status === 'Aktif' && k.tahun === Data.c.kelas.d.tahun; }).map(function (k) { return k.nama; }) : [];
  var jp = !siapJP ? pfTunggu(['jabatan', 'ajar', 'kelas'].filter(function (k) { return !ada(k); })[0]) : (l.length ? '<ul class="pl">' + l.map(function (x) {
    return '<li><div><b>' + E(x.nama) + '</b> <span class="chip ' + JN[x.jenis][1] + '">' + JN[x.jenis][0] + '</span><small>' + E([x.unit || 'Tanpa unit'].concat(x.rinci || (x.nol ? ['belum ada tugas mengajar'] : []), x.khusus ? ['JP diisi khusus'] : []).join(' · ')) + '</small></div><b class="jpt">' + jpTeks(x.jp) + ' JP</b></li>';
  }).join('') + '</ul><p class="pt"><span>Total per minggu</span><b>' + jpTeks(total) + ' JP</b></p>' : pfKosong('Jabatan dan JP belum diatur.' + (r.Jabatan ? ' Tertulis: ' + E(r.Jabatan) + '.' : ''))) + (l.belum && l.belum.length ? '<small class="jpb2">' + ik('awas') + '<span>Belum terhitung: ' + E(l.belum.join('; ')) + '</span></small>' : '');
  var tg = ada('ajar') ? tugasGuru(id) : [], J = ada('ajar') ? ajar().jadwal.filter(function (j) { return j[6] === id; }) : [];
  var bioK = function (f) { return b ? f() : pfKosong(Profil.salah[id] ? 'Belum dapat dimuat. ' + E(Profil.salah[id]) + ' <button class="tl" data-a="profilUlang" data-id="' + E(id) + '">Coba lagi</button>' : 'Memuat…'); };
  return pfKepala(r, E(r.Jabatan || 'Jabatan belum diisi'), chip(r.Status_Kerja) + (r.Unit_Kerja ? '<span class="chip ungu">' + E(r.Unit_Kerja) + '</span>' : '') + (ada('biodata') ? '<span class="chip ' + (n >= nt ? 'hijau' : 'kuning') + '">' + (n >= nt ? 'Biodata lengkap' : 'Biodata ' + n + ' dari ' + nt) + '</span>' : ''),
    siapJP && l.length ? '<div class="pn2"><small>Total JP</small><b>' + jpTeks(total) + '</b>' + jpChip({ guru: jpGuru(l), total: total }) + '</div>' : '') + '<div class="pg">' +
    pfBagian('Jabatan dan JP', jp, '', 1) +
    pfBagian('Mapel dan Kelas', !ada('ajar') ? pfTunggu('ajar') : (tg.length ? '<div class="tgs">' + tg.map(function (t) { return '<span><b>' + E(t.mapel) + '</b> ' + (E(t.kelas.join(', ')) || '<em>kelas belum diisi</em>') + '</span>'; }).join('') + '</div>' : pfKosong('Tidak ada tugas mengajar tahun ini.')) + (wali.length ? '<p class="pw">' + ik('pintu') + 'Wali kelas ' + E(wali.sort(urutKelas).join(', ')) + '</p>' : '') + (J.length ? pfJadwal(J, function (j) { return 'Kelas ' + j[4]; }) : ''), '', 1) +
    pfBagian('Kepegawaian', pfData([['NIP', r.NIP], ['Unit Kerja', r.Unit_Kerja], ['Email', r.Email], ['No. HP', r.No_HP]].concat(b ? [['NUPTK', b.NUPTK], ['Mulai Bertugas', tgl(b.TMT_Tugas), masaKerja(b.TMT_Tugas)]] : []))) +
    pfBagian('Pendidikan', bioK(function () { return pfData([['Pendidikan Terakhir', b.Pendidikan_Terakhir], ['Jurusan', b.Jurusan], ['Sekolah / Perguruan Tinggi', b.Perguruan_Tinggi], ['Tahun Lulus', b.Tahun_Lulus]]); })) +
    pfBagian('Data Pribadi', bioK(function () { return pfData((d.terbatas ? [] : [['NIK', b.NIK], ['No. Kartu Keluarga', b.No_KK]]).concat([['Jenis Kelamin', JK[b.Jenis_Kelamin]], ['Tempat, Tanggal Lahir', [b.Tempat_Lahir, tgl(b.Tanggal_Lahir)].filter(Boolean).join(', '), umur(b.Tanggal_Lahir)], ['Agama', b.Agama], ['Status Perkawinan', b.Status_Perkawinan], ['Alamat', b.Alamat]]).concat(d.isian.filter(function (x) { return x.jenis !== 'Berkas'; }).map(function (x) { var v = d.tambahan[x.id]; return [E(x.nama), x.jenis === 'Tanggal' ? tgl(v) : v]; }))); })) +
    pfBagian('Berkas', bioK(function () { return d.terbatas ? pfKosong('NIK, No. KK, dan berkas pegawai tidak ditampilkan untuk akun ini. Admin dapat membukanya bila diperlukan.') : '<ul class="pl">' + Bio.berkas(d).map(function (x) { return '<li><div>' + E(x[1]) + '</div>' + (b.dok[x[0]] ? '<button class="tb kc" data-a="unduhDok" data-id="' + E(id) + '" data-j="' + E(x[0]) + '">' + ik('unduh') + 'Unduh</button>' : '<span class="chip abu">Belum ada</span>') + '</li>'; }).join('') + '</ul>'; })) +
    '</div>' + pfKosong('Data identitas diperbarui ' + (tglJam(r.Updated_At) || '–'));
}

/* ---------- Siswa dan alumni ---------- */
function isiSiswa(r, id) {
  var ada = function (k) { return Data.punya([k]); }, al = r.Jenis_Keluar, u = ada('kelas') ? petaUnit()(r.Kelas) : '', K = ada('kelas') && !al ? Data.c.kelas.d.kelas.filter(function (k) { return k.nama === r.Kelas && k.status === 'Aktif' && k.tahun === Data.c.kelas.d.tahun; })[0] : null;
  var T = {}, J = []; if (ada('ajar') && r.Kelas && !al) { ajar().tugas.forEach(function (t) { if (t[3] === r.Kelas) { var m = mapelNama(t[2]); (T[m] = T[m] || []).push(namaGuru(t[1])); } }); J = ajar().jadwal.filter(function (j) { return j[4] === r.Kelas; }); }
  var mp = Object.keys(T).sort(), R = ada('riwayat') ? Data.c.riwayat.d.obj.filter(function (x) { return x.ID_Siswa === id; }) : [];
  return pfKepala(r, al ? 'Kelas terakhir ' + (E(r.Kelas) || '–') : r.Kelas ? 'Kelas ' + E(r.Kelas) : 'Belum punya kelas', (al ? '<span class="chip ungu">' + E(al) + '</span>' : chip(r.Status_Aktif)) + (u && u !== 'Belum diatur' ? '<span class="chip ungu">' + E(u) + '</span>' : '')) + '<div class="pg">' +
    (al ? pfBagian('Kelulusan / Keluar', pfData([['Keluar sebagai', al], ['Tanggal', tgl(r.Tanggal_Keluar)], ['Angkatan', r.Angkatan], ['Keterangan', r.Keterangan_Keluar]]), '', 1) : '') +
    pfBagian('Data Siswa', pfData([['NIS', r.NIS], ['NISN', r.NISN], ['Jenis Kelamin', JK[r.Jenis_Kelamin]], ['Tempat, Tanggal Lahir', [r.Tempat_Lahir, tgl(r.Tanggal_Lahir)].filter(Boolean).join(', '), umur(r.Tanggal_Lahir)]])) +
    pfBagian('Kontak dan Alamat', pfData([['No. HP Wali', r.No_HP_Wali], ['Email', r.Email], ['Alamat', r.Alamat]])) +
    (al ? '' : pfBagian('Kelas Sekarang', ada('kelas') ? pfData([['Kelas', r.Kelas], ['Unit', u === 'Belum diatur' ? '' : u], ['Wali Kelas', K && K.wali ? namaGuru(K.wali) : ''], ['Tahun Ajaran', Data.c.kelas.d.tahun]]) : pfTunggu('kelas'))) +
    pfBagian('Riwayat Kelas', !ada('riwayat') ? pfTunggu('riwayat') : R.length ? '<ul class="pl">' + R.map(function (x) { return '<li><div><b>' + (E(x.Kelas_Asal) || '–') + ' → ' + (E(x.Kelas_Tujuan) || '–') + '</b><small>' + E([x.Jenis, x.Tahun_Ajaran, x.Catatan].filter(Boolean).join(' · ')) + '</small></div><small>' + tgl(x.Waktu) + '</small></li>'; }).join('') + '</ul>' : pfKosong('Belum pernah pindah atau naik kelas di aplikasi ini.'), '', al) +
    (al ? '' : pfBagian('Mapel dan Guru', !ada('ajar') ? pfTunggu('ajar') : (mp.length ? '<div class="tgs">' + mp.map(function (m) { return '<span><b>' + E(m) + '</b><small>' + E(T[m].join(', ')) + '</small></span>'; }).join('') + '</div>' : pfKosong('Guru untuk kelas ini belum diisi di Mapel & Jadwal.')) + (J.length ? pfJadwal(J, function (j) { return namaGuru(j[6]); }) : ''), '', 1)) +
    '</div>' + pfKosong('Data diperbarui ' + (tglJam(r.Updated_At) || '–'));
}

Aksi.lihat = function (b) {
  var t = b.dataset.t, id = b.dataset.id, r = orang(t, id), s = t === 'Siswa'; if (!r) return;
  var T = function (a, i, n) { return '<button class="tb" data-a="' + a + '" data-id="' + E(id) + '">' + ik(i) + n + '</button>'; };
  var d = buka(kepalaDialog('Profil ' + (r.Jenis_Keluar ? 'Alumni' : t)) + '<div class="di">' + Profil.isi(t, id) + '</div>' + (yayasan() ? '' : '<footer class="df">' +
    (s ? (r.Status_Aktif === 'Aktif' ? T('pindah', 'reposisi', 'Reposisi') : '') + (r.Jenis_Keluar ? T('kembalikan', 'sinkron', 'Aktifkan lagi') : T('keluarkan', 'alumni', 'Jadikan Alumni')) : T('jpKe', 'setelan', 'Atur Jabatan dan JP') + '<a class="tb" href="#/biodata/' + E(id) + '">' + ik('biodata') + 'Lengkapi Biodata</a>') +
    '<a class="tb utama" href="#/' + t.toLowerCase() + '/' + E(id) + '">' + ik('pensil') + 'Edit Identitas</a></footer>'), 'profil');
  d.dataset.id = id; Foto.pasang(t, id, $('.av', d));
  var lagi = function () { Profil.segar(t, id); }, kurang = Profil.PERLU[t].filter(function (k) { return !Data.c[k]; });
  if (kurang.length) Data.ambil(kurang, true).then(lagi, function (e) { kurang.forEach(function (k) { if (!Data.c[k] && !Data.gagal[k]) Data.gagal[k] = e; }); lagi(); });
  if (!s) Profil.bio(id).then(function (beda) { if (beda) lagi(); }, lagi);
};
Aksi.profilUlang = function (b) { var id = b.dataset.id; delete Profil.salah[id]; Profil.segar('Pegawai', id); var f = function () { Profil.segar('Pegawai', id); }; Profil.bio(id).then(f, f); };
/* Kursor berhenti sebentar di satu baris pegawai: biodatanya diambil lebih dulu supaya saat diklik sudah siap */
var tNiat; document.addEventListener('mouseover', function (e) {
  clearTimeout(tNiat); var b = e.target.closest && e.target.closest('tr[data-a=lihat][data-t=Pegawai]'); if (!b || guru()) return; var id = b.dataset.id; if (Bio.c[id]) return;
  tNiat = setTimeout(function () { if (Sesi.boot && !Bio.c[id]) Profil.bio(id).catch(function () { }); }, 160);
});
