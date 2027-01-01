/* biodata.js — biodata guru/pegawai dan berkas KK, KTP, ijazah.
   Guru membuka miliknya sendiri; admin membuka lewat daftar pegawai. */
Object.assign(LABEL, { NIK: 'NIK', No_KK: 'No. Kartu Keluarga', NUPTK: 'NUPTK (bila ada)', Agama: 'Agama', Status_Perkawinan: 'Status Perkawinan', Pendidikan_Terakhir: 'Pendidikan Terakhir', Jurusan: 'Jurusan', Perguruan_Tinggi: 'Sekolah / Perguruan Tinggi', Tahun_Lulus: 'Tahun Lulus', TMT_Tugas: 'Mulai Bertugas' });
var PILIHAN_BIO = { Jenis_Kelamin: [['L', 'Laki-laki'], ['P', 'Perempuan']], Agama: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Kepercayaan'], Status_Perkawinan: ['Belum kawin', 'Kawin', 'Cerai hidup', 'Cerai mati'], Pendidikan_Terakhir: ['SMA/SMK', 'D1', 'D2', 'D3', 'D4/S1', 'S2', 'S3'] };
var BERKAS = [['KK', 'Kartu Keluarga'], ['KTP', 'KTP'], ['Ijazah', 'Ijazah Terakhir']];
/* Biodata milik orang lain hanya disimpan di memori, tidak di penyimpanan browser */
var Bio = {
  c: {},
  def: function (k) { var b = this.ada(guru() ? '' : Router.kini.arg); return b && (b.isian || []).filter(function (x) { return x.id === k; })[0]; },
  berkas: function (d) { return BERKAS.concat((d.isian || []).filter(function (x) { return x.jenis === 'Berkas'; }).map(function (x) { return [x.id, x.nama, x.wajib]; })); },
  nama: function (id, j) { var x = this.berkas(this.ada(id)).filter(function (b) { return b[0] === j; })[0]; return x ? x[1] : j; },
  ada: function (id) { return guru() ? Data.c.saya && Data.c.saya.d : this.c[id]; },
  rec: function (id, r) { var b = this.ada(id); if (b) Object.assign(b.rec, r); },
  taruh: function (id, d) { var o = { rec: d.rec, bio: d.bio, terisi: d.terisi, total: d.total, isian: d.isian || [], tambahan: d.tambahan || {}, wajib: d.wajib || [], jabatan: d.jabatan, terbatas: d.terbatas }; if (guru()) Data.c.saya.d = o; else this.c[id] = o; },
  muat: function (id) { return API.panggil('biodata.data', { id: id }, { diam: true }).then(function (x) { var l = Bio.c[id], sama = l && JSON.stringify(l) === JSON.stringify(x.data); Bio.taruh(id, x.data); return !sama; }); },
  terapkan: function (id, x) {
    var d = x.data; this.taruh(id, d); if (Data.c.biodata) Data.c.biodata.d.isi[id] = d.terisi; if (Data.c.pegawai) Data.ubahOrang('pegawai', d.rec);
    Data.tambahBaris('log', d.log); Data.setelahTulis(x, ['log', 'pegawai', 'biodata', 'saya']);
  }
};
Hal.biodata = {
  judul: 'Biodata', get data() { return guru() ? ['saya'] : ['pegawai']; },
  sedangIsi: function () { var f = $('#fbio'); return f && f.dataset.kotor === '1'; },
  render: function (id) {
    var d = Bio.ada(id), g = guru(), kp = g ? tabGuru('biodata') + kepala('Biodata Saya', 'Lengkapi data diri dan unggah berkas Anda. Hanya Anda dan admin sekolah yang dapat melihatnya.') : '<nav class="remah"><a href="#/pegawai">Daftar Pegawai</a>' + ik('kanan') + '<span>Biodata & Berkas</span></nav>' + kepala('Biodata & Berkas Pegawai', 'Anda dapat mengisikan data dan mengunggah berkas untuk pegawai ini. Tidak dikirim ke aplikasi lain.', '<a class="tb" href="#/pegawai/' + E(id) + '">' + ik('pensil') + 'Edit Identitas</a>');
    if (!d) return orang('Pegawai', id) ? kp + '<div class="kartu tunggu">Memuat biodata ' + E(orang('Pegawai', id).Nama_Lengkap) + '…</div>' : '<div class="kartu kosong">' + ik('cari') + '<b>Pegawai ' + E(id) + ' tidak ditemukan</b><a class="tb" href="#/pegawai">Kembali ke daftar</a></div>';
    var wj = d.wajib || [], isian = d.isian || [], tmb = d.tambahan || {}, bks = Bio.berkas(d), bt = '<i class="bt" title="Wajib">*</i>';
    var r = d.rec, b = d.bio, v = function (k) { return k === 'No_HP' ? r.No_HP : b[k]; };
    var F = function (k, attr, pn) { var a = 'id="f_' + k + '" name="' + k + '" aria-describedby="g_' + k + '" ' + (attr || ''); return '<div class="fd' + (pn ? ' pn' : '') + '"><label for="f_' + k + '">' + LABEL[k] + (wj.indexOf(k) >= 0 ? bt : '') + '</label>' + (PILIHAN_BIO[k] ? '<select ' + a + '>' + opsi(PILIHAN_BIO[k], v(k), 'Pilih') + '</select>' : k === 'Alamat' ? '<textarea rows="2" ' + a + '>' + E(v(k)) + '</textarea>' : '<input value="' + E(v(k)) + '" ' + a + '>') + '<p class="gl" id="g_' + k + '"></p></div>'; };
    var K = function (l, x) { return '<div class="fd"><label>' + l + '</label><div class="ip kc"><output>' + (E(x) || '–') + '</output>' + ik('gembok') + '</div></div>'; };
    var X = function (x) { var a = 'id="f_' + x.id + '" name="' + x.id + '" aria-describedby="g_' + x.id + '"', n = tmb[x.id] || ''; return '<div class="fd"><label for="f_' + x.id + '">' + E(x.nama) + (x.wajib ? bt : '') + '</label>' + (x.jenis === 'Pilihan' ? '<select ' + a + '>' + opsi(x.pilihan, n, 'Pilih') + '</select>' : '<input ' + a + ' value="' + E(n) + '" ' + (x.jenis === 'Tanggal' ? 'type="date"' : x.jenis === 'Angka' ? 'inputmode="numeric" maxlength="30"' : 'maxlength="300"') + '>') + '<p class="gl" id="g_' + x.id + '"></p></div>'; };
    var lain = isian.filter(function (x) { return x.jenis !== 'Berkas'; }), ada = bks.filter(function (x) { return b.dok[x[0]]; }).length, sisa = d.total - d.terisi, hr = 'max="' + kiniWIB().slice(0, 10) + '"', dg = 'inputmode="numeric" maxlength="16" autocomplete="off"';
    return kp + '<form id="fbio" data-s="simpanBio" data-id="' + E(id) + '" novalidate autocomplete="off"><div class="det"><div class="kartu ft">' + avatar(r.Nama_Lengkap, 'xl') + '<b>' + E(r.Nama_Lengkap) + '</b><small>' + E(r.Jabatan) + '</small><div class="klg"><div><b>Kelengkapan</b><span>' + d.terisi + ' dari ' + d.total + '</span></div><progress max="' + d.total + '" value="' + d.terisi + '"></progress><p>' + (sisa ? sisa + ' isian atau berkas belum dilengkapi.' : 'Semua data wajib sudah lengkap.') + '</p></div><label class="jt" id="jatuh"><input type="file" accept="image/jpeg,image/png" id="fFoto">' + ik('kamera') + '<b>Ganti foto profil</b><span>JPG/PNG maks. 2 MB</span></label></div><div class="kol">' +
      '<div class="kartu"><div class="kj gr"><div><h2>Data Kepegawaian</h2><p>' + (g ? 'NIP, unit, dan email dikelola sekolah. Hubungi admin bila ada yang salah.' : 'Diubah lewat tombol Edit Identitas.') + '</p></div></div><div class="fg">' + K('NIP', r.NIP) + K('Unit Kerja', r.Unit_Kerja) + K('Email', r.Email) + '</div>' + kotakJabatan(id, d) + '</div>' +
      '<div class="kartu"><div class="kj gr"><div><h2>Berkas</h2><p>Foto (JPG/PNG) atau PDF, maksimal 5 MB per berkas. Tanda * wajib diisi.</p></div>' + (ada > 1 ? '<button type="button" class="tb" data-a="unduhSemuaDok" data-id="' + E(id) + '">' + ik('unduh') + 'Unduh Semua</button>' : '') + '</div><div class="bks">' + bks.map(function (x) {
        var w = x.length > 2 ? x[2] : wj.indexOf('File_' + x[0]) >= 0;
        var a = b.dok[x[0]], in_ = '<input type="file" accept="application/pdf,image/jpeg,image/png" data-dok="' + x[0] + '" aria-label="Unggah ' + E(x[1]) + '">';
        return '<div class="bk' + (a ? '' : ' kosongan') + '"><div><b>' + E(x[1]) + (w ? bt : '') + '</b><span class="chip ' + (a ? 'hijau' : 'abu') + '">' + (a ? 'Ada' : 'Belum ada') + '</span></div>' + (a ? '<button type="button" class="tb utama" data-a="unduhDok" data-id="' + E(id) + '" data-j="' + x[0] + '">' + ik('unduh') + 'Unduh</button><div class="ak"><label class="tb kc">' + in_ + ik('unggah') + 'Ganti</label><button type="button" class="tb kc tepi" data-a="hapusDok" data-id="' + E(id) + '" data-j="' + x[0] + '">' + ik('hapus') + 'Hapus</button></div>' : '<label class="tb">' + in_ + ik('unggah') + 'Unggah</label>') + '</div>';
      }).join('') + '</div></div>' +
      '<div class="kartu"><div class="kj gr"><h2>Data Pribadi</h2></div><div class="fg">' + F('NIK', dg) + F('No_KK', dg) + F('Jenis_Kelamin') + F('Agama') + F('Tempat_Lahir', 'maxlength="100"') + F('Tanggal_Lahir', 'type="date" ' + hr) + F('Status_Perkawinan') + F('No_HP', 'inputmode="numeric" maxlength="13"') + F('Alamat', 'maxlength="500"', 1) + '</div></div>' +
      '<div class="kartu"><div class="kj gr"><h2>Pendidikan & Tugas</h2></div><div class="fg">' + F('Pendidikan_Terakhir') + F('Jurusan', 'maxlength="120"') + F('Perguruan_Tinggi', 'maxlength="120"') + F('Tahun_Lulus', 'inputmode="numeric" maxlength="4"') + F('NUPTK', dg) + F('TMT_Tugas', 'type="date" ' + hr) + '</div></div>' +
      (lain.length ? '<div class="kartu"><div class="kj gr"><h2>Data Tambahan</h2></div><div class="fg">' + lain.map(X).join('') + '</div></div>' : '') +
      '</div></div><div class="lkt"><button class="tb utama" type="submit">Simpan Biodata</button></div></form>';
  },
  pasang: function (id) {
    if (!guru()) Bio.muat(id).then(function (beda) { var k = Router.kini; if (beda && k.id === 'biodata' && k.arg === id && !Hal.biodata.sedangIsi() && !$('#lapis dialog')) { var y = scrollY; bioGambar(id); scrollTo(0, y); } }, function (e) { var t = $('.tunggu'); if (t && Router.kini.arg === id) t.innerHTML = '<div class="kosong">' + ik('awas') + '<b>Biodata belum dapat dimuat</b><p>' + E(e.message) + '</p><button class="tb utama" data-a="cobaLagi">Coba lagi</button></div>'; });
    bioPasang(id);
  }
};
/* Jabatan memakai daftar resmi dari Ketentuan Jabatan, jadi yang dipilih guru langsung masuk Rekap JP */
function kotakJabatan(id, d) {
  var j = d.jabatan || { daftar: [], punya: [] }, P = j.daftar.filter(function (x) { return j.punya.indexOf(x.id) >= 0; }), pilih = guru() && j.boleh && j.daftar.length, t = d.rec.Jabatan;
  return '<div class="jbs"><div><small>Jabatan dan Tugas</small>' + (P.length ? '<div class="tgs">' + P.map(function (x) { return '<span class="' + (x.jenis === 'Tambahan' ? 'tm' : 'aj') + '"><b>' + E(x.nama) + '</b></span>'; }).join('') + '</div>' : '<p>' + (t ? E(t) + (pilih ? '. <b>Pilih yang sesuai dari daftar sekolah.</b>' : '') : pilih ? '<b>Belum dipilih.</b> Pilih jabatan dan tugas Anda.' : 'Belum diisi') + '</p>') + '</div>' +
    (pilih ? '<button type="button" class="tb' + (P.length ? '' : ' utama') + '" data-a="jabSaya">' + ik('pensil') + (P.length ? 'Ubah' : 'Pilih Jabatan') + '</button>' : guru() ? '' : '<button type="button" class="tb" data-a="jpKe" data-id="' + E(id) + '">' + ik('pensil') + 'Atur Jabatan dan JP</button>') + '</div>';
}
Aksi.jabSaya = function () {
  var j = Data.c.saya.d.jabatan, G = function (judul, ket, l) { return l.length ? '<fieldset><legend>' + judul + '</legend><p class="sb">' + ket + '</p><div class="upg jbp">' + l.map(function (x) { return '<label><input type="checkbox" value="' + E(x.id) + '"' + (j.punya.indexOf(x.id) >= 0 ? ' checked' : '') + '><span><b>' + E(x.nama) + '</b></span></label>'; }).join('') + '</div></fieldset>' : ''; }, urut = j.daftar.slice().sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  buka(kepalaDialog('Jabatan dan Tugas Saya', 'Centang semua yang Anda pegang. JP-nya dihitung sekolah.') + '<form data-s="jabSayaSimpan"><div class="di">' + G('Jabatan', 'Pekerjaan pokok Anda.', urut.filter(function (x) { return x.jenis !== 'Tambahan'; })) + G('Tugas tambahan', 'Kosongkan bila tidak ada.', urut.filter(function (x) { return x.jenis === 'Tambahan'; })) + '<p class="sb">Tidak ada di daftar? Hubungi admin supaya ditambahkan.</p></div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>');
};
Aksi.jabSayaSimpan = function (f, b) {
  var id = Data.c.saya.d.rec.ID_Pegawai, m = $$('input:checked', f).map(function (x) { return x.value; });
  sibuk(b, API.tulis('jabatan.saya', { pilih: m }).then(function (x) { Bio.terapkan(id, x); tutupLapis(true); if ($('#fbio')) bioUlang($('#fbio').dataset.id); toast('Jabatan tersimpan'); }).catch(gagal));
};
function bioGambar(id) { $('#isi').innerHTML = Hal.biodata.render(id); bioPasang(id); }
function bioPasang(id) {
  var f = $('#fbio'); if (!f) return; Foto.pasang('Pegawai', id, $('.ft .av'));
  f.addEventListener('input', function (e) { if (e.target.type === 'file') return; f.dataset.kotor = '1'; if (e.target.getAttribute('aria-invalid')) cekIsian(e.target); });
  f.addEventListener('focusout', function (e) { if (e.target.name) cekIsian(e.target); });
  f.addEventListener('change', function (e) { var t = e.target; if (t.type !== 'file') return; if (t.id === 'fFoto') unggahFoto('Pegawai', id, t.files[0]); else unggahDok(id, t.dataset.dok, t.files[0], t.closest('label')); t.value = ''; });
}
/* Isian yang belum disimpan tetap ada saat halaman digambar ulang karena unggah berkas */
function bioUlang(id) {
  var f = $('#fbio'); if (!f || f.dataset.id !== id) return; var isi = {}, kotor = f.dataset.kotor, y = scrollY; if (kotor) $$('[name]', f).forEach(function (e) { isi[e.name] = e.value; });
  bioGambar(id); if (kotor) { $('#fbio').dataset.kotor = '1'; Object.keys(isi).forEach(function (k) { $('#f_' + k).value = isi[k]; }); } scrollTo(0, y);
}
Aksi.simpanBio = function (f, b) {
  var id = f.dataset.id, d = Bio.ada(id), ubah = {}, sah = true;
  $$('[name]', f).forEach(function (el) { var v = el.value.trim(), l = (el.name === 'No_HP' ? d.rec : /^B-/.test(el.name) ? d.tambahan : d.bio)[el.name] || ''; if (v !== l) { ubah[el.name] = v; if (!cekIsian(el)) { if (sah) el.focus(); sah = false; } } });
  if (!sah) return toast('Periksa kembali isian yang ditandai.', 'galat'); if (!Object.keys(ubah).length) { f.dataset.kotor = ''; return toast('Tidak ada perubahan untuk disimpan'); }
  toast('Menyimpan biodata…', 'proses');
  sibuk(b, API.tulis('biodata.simpan', function () { return { id: id, dasar: Bio.ada(id).bio.Updated_At, ubah: ubah }; }, { diam: true }).then(function (x) { Bio.terapkan(id, x); if ($('#fbio')) { $('#fbio').dataset.kotor = ''; bioUlang(id); } toast('Biodata tersimpan'); }, function (e) { gagal(e); Object.keys(e.fields || {}).forEach(function (k) { var el = $('#f_' + k); if (el) { el.setAttribute('aria-invalid', 'true'); $('#g_' + k).textContent = e.fields[k]; } }); }));
};

/* ---------- Berkas ---------- */
function bacaDok(f) {
  if (f.type === 'application/pdf') {
    if (f.size > 5 * 1024 * 1024) return Promise.reject(new Galat('BERKAS', 'Ukuran PDF maksimal 5 MB. Kompres dulu berkasnya.'));
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(f); });
  }
  if (!/^image\/(jpeg|png)$/.test(f.type)) return Promise.reject(new Galat('BERKAS', 'Berkas harus PDF, JPG, atau PNG.'));
  return createImageBitmap(f, { imageOrientation: 'from-image' }).then(function (b) {          // foto HP diperkecil agar unggah cepat, tulisan tetap terbaca
    var s = Math.min(1, 2200 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s);
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85);
  });
}
function unggahDok(id, j, f, lb) {
  if (!f) return; if (lb) lb.classList.add('sibuk'); toast('Mengunggah ' + Bio.nama(id, j) + '…', 'proses');
  bacaDok(f).then(function (d) { return API.tulis('dokumen.simpan', { id: id, jenis: j, data: d }, { diam: true, batasMs: 180000 }); }).then(function (x) { Bio.terapkan(id, x); bioUlang(id); toast('Berkas ' + Bio.nama(id, j) + ' tersimpan'); }).catch(function (e) { if (lb) lb.classList.remove('sibuk'); toast(e instanceof Galat ? e.message : 'Berkas tidak dapat dibaca.', 'galat'); });
}
function ambilDok(id, j) {
  return API.panggil('dokumen.ambil', { id: id, jenis: j }, { diam: true, batasMs: 120000 }).then(function (x) {
    var b = atob(x.data.data), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    var t = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' }[x.data.tipe] || ''; return { isi: u, tipe: x.data.tipe, nama: x.data.nama.replace(/[^\w .,\-]/g, '').replace(/[ .]+$/, '') + t };
  });
}
Aksi.unduhDok = function (b) { toast('Mengambil berkas ' + Bio.nama(b.dataset.id, b.dataset.j) + '…', 'proses'); sibuk(b, ambilDok(b.dataset.id, b.dataset.j).then(function (d) { Ekspor.unduh(new Blob([d.isi], { type: d.tipe }), d.nama); toast(d.nama + ' diunduh'); }).catch(gagal)); };
Aksi.unduhSemuaDok = function (b) {
  var id = b.dataset.id, d = Bio.ada(id); toast('Mengambil semua berkas…', 'proses');
  sibuk(b, Promise.all(Bio.berkas(d).filter(function (x) { return d.bio.dok[x[0]]; }).map(function (x) { return ambilDok(id, x[0]); })).then(function (l) { Ekspor.unduh(Ekspor.zip(l.map(function (x) { return [x.nama, x.isi]; })), 'Berkas ' + d.rec.Nama_Lengkap.replace(/[^\w .,\-]/g, '').replace(/[ .]+$/, '') + '.zip'); toast(l.length + ' berkas diunduh'); }).catch(gagal));
};
Aksi.hapusDok = function (b) { var id = b.dataset.id, j = b.dataset.j; konfirmasi({ judul: 'Hapus berkas ' + Bio.nama(id, j) + '?', isi: 'Berkas dipindahkan ke Sampah Google Drive sekolah.', ya: 'Hapus', bahaya: 1 }).then(function (ok) { if (ok) API.tulis('dokumen.hapus', { id: id, jenis: j }).then(function (x) { Bio.terapkan(id, x); bioUlang(id); toast('Berkas ' + Bio.nama(id, j) + ' dihapus'); }).catch(gagal); }); };

/* ---------- Tambah pegawai manual ---------- */
Aksi.pegawaiBaru = function () {
  var F = function (k, attr, pn, ket) { return '<div class="fd' + (pn ? ' pn' : '') + '"><label for="f_' + k + '">' + LABEL[k] + (k === 'Nama_Lengkap' ? '<i class="bt">*</i>' : '') + '</label><input id="f_' + k + '" name="' + k + '" aria-describedby="g_' + k + '" autocomplete="off" ' + attr + '>' + (ket ? '<p class="sb">' + ket + '</p>' : '') + '<p class="gl" id="g_' + k + '"></p></div>'; };
  buka(kepalaDialog('Tambah Pegawai', 'Biodata dan berkas bisa dilengkapi setelahnya, oleh Anda atau pegawai itu sendiri.') + '<form data-s="pegawaiSimpan" novalidate><div class="di"><div class="fg">' + F('Nama_Lengkap', 'maxlength="100"', 1) + F('NIP', 'inputmode="numeric" maxlength="20"') + F('No_HP', 'inputmode="numeric" maxlength="13" placeholder="08..."') + F('Email', 'type="email"', 1, 'Akun Google yang akan dipakai pegawai ini untuk masuk. Tanpa email, ia belum bisa login.') + (jabD().daftar.length ? '<div class="fd"><label for="f_Jabatan">Jabatan</label><select id="f_Jabatan" name="Jabatan" aria-describedby="g_Jabatan">' + opsiJabatan('') + '</select><p class="sb">Jabatan lain dan tugas tambahan bisa diatur di Rekap JP.</p><p class="gl" id="g_Jabatan"></p></div>' : F('Jabatan', 'maxlength="100" list="dlJ"')) + '<div class="fd"><label for="f_Unit_Kerja">Unit Kerja</label><select id="f_Unit_Kerja" name="Unit_Kerja" aria-describedby="g_Unit_Kerja">' + opsiUnit('') + '</select><p class="gl" id="g_Unit_Kerja"></p></div></div>' + saranIsi('dlJ', 'Jabatan') + '</div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">' + ik('tambah') + 'Tambah Pegawai</button></footer></form>');
  var f = $('#lapis form'); f.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) cekIsian(e.target); }); f.addEventListener('focusout', function (e) { if (e.target.name && e.target.value) cekIsian(e.target); });
  $('#f_Nama_Lengkap').focus();
};
Aksi.pegawaiSimpan = function (f, b) {
  var o = {}, sah = true; $$('[name]', f).forEach(function (el) { o[el.name] = el.value.trim(); if (!cekIsian(el)) { if (sah) el.focus(); sah = false; } }); if (!sah) return;
  sibuk(b, API.tulis('pegawai.tambah', { isi: o }).then(function (x) {
    var r = x.data.rec; Data.tambahOrang('pegawai', r); Data.tambahBaris('log', x.data.log); Data.setelahTulis(x, ['pegawai', 'log']); tutupLapis(true); HST.pegawai = { q: '', unit: '', status: '', bio: '', hal: 1e6 }; Router.gambar(false);
    toast(r.Nama_Lengkap + ' ditambahkan', 'ok', ['Isi biodata', function () { location.hash = '#/biodata/' + r.ID_Pegawai; }]);
  }, function (e) { gagal(e); Object.keys(e.fields || {}).forEach(function (k) { var el = $('#f_' + k, f); if (el) { el.setAttribute('aria-invalid', 'true'); $('#g_' + k, f).textContent = e.fields[k]; } }); }));
};

/* ---------- Pengaturan: isian biodata ---------- */
var BAWAAN_BIO = ['NIK', 'No_KK', 'Jenis_Kelamin', 'Tempat_Lahir', 'Tanggal_Lahir', 'Agama', 'Status_Perkawinan', 'No_HP', 'Alamat', 'Pendidikan_Terakhir', 'Jurusan', 'Perguruan_Tinggi', 'Tahun_Lulus', 'NUPTK', 'TMT_Tugas', 'File_KK', 'File_KTP', 'File_Ijazah'];
var JENIS_ISIAN = { Berkas: 'Berkas / foto', Teks: 'Teks', Angka: 'Angka', Tanggal: 'Tanggal', Pilihan: 'Pilihan' };
function saklarKecil(aksi, id, a, l) { return '<button type="button" class="skt" role="switch" aria-checked="' + a + '" data-a="' + aksi + '" data-id="' + E(id) + '" aria-label="' + E(l) + '"><i class="sk"></i></button>'; }
function isiIsian(K) {
  var d = Data.c.isian.d;
  return K('Isian Tambahan', 'Tambahkan data atau berkas lain yang perlu dilengkapi pegawai.', tabel([['Nama Isian', function (x) { return '<b class="nm">' + E(x.nama) + '</b>' + (x.pilihan ? '<small>' + E(x.pilihan) + '</small>' : ''); }, 'ut'], ['Jenis', function (x) { return JENIS_ISIAN[x.jenis]; }], ['Sifat', function (x) { return '<span class="chip ' + (x.wajib ? 'ungu' : 'abu') + '">' + (x.wajib ? 'Wajib' : 'Tidak wajib') + '</span>'; }], ['Status', function (x) { return chip(x.aktif ? 'Aktif' : 'Nonaktif'); }], ['Aksi', function (x) { return '<div class="ak"><button class="tb kc" data-a="isianForm" data-id="' + x.id + '">' + ik('pensil') + 'Ubah</button><button class="tb kc' + (x.aktif ? ' tepi' : '') + '" data-a="isianStatus" data-id="' + x.id + '" data-v="' + (x.aktif ? '' : '1') + '">' + (x.aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button></div>'; }, 'kn']], d.isian, { st: { hal: 1 }, per: 200, nama: 'isian', kosong: 'Belum ada isian tambahan', bantu: 'Contoh: Sertifikat Pendidik, SK Mengajar, NPWP, Akta Kelahiran.' }), '<button class="tb utama" data-a="isianForm">' + ik('tambah') + 'Tambah Isian</button>') +
    K('Isian Bawaan', 'Nyalakan yang wajib diisi. Isian yang tidak wajib tetap tampil, tetapi tidak dihitung dalam kelengkapan.', '<ul class="bwn">' + BAWAAN_BIO.map(function (k) { var n = k.indexOf('File_') ? LABEL[k].replace(' (bila ada)', '') : 'Berkas ' + k.slice(5); return '<li><span>' + n + '</span>' + saklarKecil('isianWajib', k, d.wajib.indexOf(k) >= 0, n + ' wajib') + '</li>'; }).join('') + '</ul>');
}
function terapkanIsian(x, p) { Data.isi('isian', x.data, x.versi ? x.versi.b.isian : ''); Bio.c = {}; Data.setelahTulis(x, ['isian']); if (Router.kini.id === 'setelan' || Router.kini.id === 'jabatan') Router.gambar(false); toast(p); }
Aksi.isianForm = function (b) {
  var x = Data.c.isian.d.isian.filter(function (y) { return y.id === b.dataset.id; })[0] || { nama: '', jenis: 'Berkas', pilihan: '', wajib: true };
  var d = buka(kepalaDialog(x.id ? 'Ubah Isian' : 'Tambah Isian Biodata') + '<form data-s="isianSimpan" data-id="' + (x.id || '') + '" novalidate><div class="di"><div class="fd"><label for="in">Nama isian</label><input id="in" name="nama" maxlength="60" value="' + E(x.nama) + '" placeholder="Contoh: Sertifikat Pendidik" autocomplete="off"></div><fieldset><legend>Jenis isian</legend>' + (x.id ? '<p class="sb">' + JENIS_ISIAN[x.jenis] + '. Jenis tidak dapat diganti setelah dibuat.</p><input type="hidden" name="jenis" value="' + x.jenis + '">' : '<div class="kls jns">' + Object.keys(JENIS_ISIAN).map(function (j) { return '<label><input type="radio" name="jenis" value="' + j + '"' + (j === x.jenis ? ' checked' : '') + '><span><b>' + JENIS_ISIAN[j] + '</b></span></label>'; }).join('') + '</div>') + '</fieldset><div class="fd" id="pilW"' + (x.jenis === 'Pilihan' ? '' : ' hidden') + '><label for="ip">Pilihan jawaban</label><input id="ip" name="pilihan" value="' + E(x.pilihan) + '" placeholder="S; M; L; XL"><p class="sb">Pisahkan dengan titik koma.</p></div><label class="cb"><input type="checkbox" name="wajib"' + (x.wajib ? ' checked' : '') + '><span>Wajib diisi<small>Dihitung dalam kelengkapan biodata.</small></span></label></div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>', 'kecil');
  d.addEventListener('change', function (e) { if (e.target.name === 'jenis') $('#pilW', d).hidden = e.target.value !== 'Pilihan'; }); $('#in', d).focus();
};
Aksi.isianSimpan = function (f, b) {
  var n = f.nama.value.trim(); if (n.length < 2) { f.nama.focus(); return toast('Nama isian minimal 2 karakter.', 'galat'); }
  if (!f.dataset.id && isianDobel({ nama: n, jenis: f.jenis.value, aktif: true })) { f.nama.focus(); return toast('Jabatan dan tugas sudah ada di biodata, memakai daftar Ketentuan Jabatan. Tidak perlu isian baru.', 'galat'); }
  sibuk(b, API.tulis('isian.simpan', { id: f.dataset.id || undefined, nama: n, jenis: f.jenis.value, pilihan: f.pilihan.value, wajib: f.wajib.checked }).then(function (x) { tutupLapis(true); terapkanIsian(x, n + ' tersimpan'); }).catch(gagal));
};
Aksi.isianStatus = function (b) {
  var a = !!b.dataset.v, id = b.dataset.id, x = Data.c.isian.d.isian.filter(function (y) { return y.id === id; })[0], jalan = function () { return API.tulis('isian.status', { id: id, aktif: a }).then(function (r) { terapkanIsian(r, x.nama + (a ? ' diaktifkan' : ' dinonaktifkan')); }).catch(gagal); };
  if (a) return sibuk(b, jalan()); konfirmasi({ judul: 'Nonaktifkan ' + x.nama + '?', isi: 'Isian ini tidak tampil lagi di biodata. Data dan berkas yang sudah masuk tetap tersimpan.', ya: 'Nonaktifkan', bahaya: 1 }).then(function (ok) { if (ok) jalan(); });
};
Aksi.isianWajib = function (b) {
  var k = b.dataset.id, w = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', w);          // langsung berubah, server menyusul
  API.tulis('isian.wajib', { kolom: k, wajib: w }, { diam: true }).then(function (x) { Data.isi('isian', x.data, x.versi ? x.versi.b.isian : ''); Bio.c = {}; Data.setelahTulis(x, ['isian']); toast('Tersimpan'); }, function (e) { b.setAttribute('aria-checked', !w); gagal(e); });
};
