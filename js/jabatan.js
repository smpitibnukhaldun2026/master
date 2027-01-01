/* jabatan.js — ketentuan JP tiap jabatan, jabatan yang dipegang pegawai, dan rekap total JP di yayasan. */
HST.jabatan = { tab: 'rekap', q: '', unit: '', jab: '', urut: '', hal: 1 };
function jabD() { return Data.c.jabatan ? Data.c.jabatan.d : { daftar: [], tugas: [] }; }
function jabUrut() { return jabD().daftar.slice().sort(function (a, b) { return b.jp - a.jp || (a.nama < b.nama ? -1 : 1); }); }
function jabCari(id) { return jabD().daftar.filter(function (j) { return j.id === id; })[0]; }
function jpTeks(n) { var s = String(Math.round(n * 10) / 10).split('.'); return angka(s[0]) + (s[1] ? ',' + s[1] : ''); }
/* Jabatan satu pegawai; unit dan JP yang kosong mengikuti pegawai dan ketentuan */
function jabPegawai(r) {
  return jabD().tugas.filter(function (t) { return t[1] === r.ID_Pegawai; }).map(function (t) { var j = jabCari(t[2]) || { nama: '?', jp: 0 }; return { jab: t[2], nama: j.nama, unit: t[3] || r.Unit_Kerja, unitAsli: t[3], jp: t[4] === '' ? j.jp : +t[4], khusus: t[4] !== '', baku: j.jp }; }).sort(function (a, b) { return b.jp - a.jp; });
}
function jpTotal(l) { return l.reduce(function (n, x) { return n + x.jp; }, 0); }
function tabPegawai(aktif) {
  return '<div class="tab" role="tablist"><a role="tab" href="#/pegawai" aria-selected="' + (aktif === 'daftar') + '">' + ik('pegawai') + 'Daftar Pegawai</a>' + [['rekap', 'Rekap JP', 'laporan'], ['aturan', 'Ketentuan Jabatan', 'setelan']].map(function (x) { return '<button role="tab" data-a="jpTab" data-t="' + x[0] + '" aria-selected="' + (x[0] === aktif) + '">' + ik(x[2]) + x[1] + '</button>'; }).join('') + '</div>';
}
Aksi.jpTab = function (b) { HST.jabatan.tab = b.dataset.t; HST.jabatan.hal = 1; if (Router.kini.id === 'jabatan') Router.gambar(false); else location.hash = '#/jabatan'; };
/* Jabatan tulisan bebas milik pegawai yang belum terhubung ke ketentuan */
function jabLain() {
  var punya = {}, o = {}; jabD().tugas.forEach(function (t) { punya[t[1]] = 1; });
  pegawaiSemua().forEach(function (r) { if (r.Jabatan && !punya[r.ID_Pegawai]) o[r.Jabatan] = (o[r.Jabatan] || 0) + 1; });
  return Object.keys(o).sort().map(function (k) { return { nama: k, n: o[k] }; });
}
function rekapJP() {
  return pegawaiSemua().filter(function (r) { return r.Status_Kerja === 'Aktif'; }).map(function (r) { var l = jabPegawai(r); return { id: r.ID_Pegawai, nip: r.NIP, nama: r.Nama_Lengkap, unit: r.Unit_Kerja, teks: r.Jabatan, l: l, total: jpTotal(l), cari: l.map(function (x) { return x.nama; }).join(' ') + ' ' + r.Jabatan }; });
}
function rekapTersaring() {
  var s = HST.jabatan, L = rekapJP().filter(function (r) { return (!s.unit || r.unit === s.unit || r.l.some(function (x) { return x.unit === s.unit; })) && (!s.jab || (s.jab === '-' ? !r.l.length : r.l.some(function (x) { return x.jab === s.jab; }))); });
  return saring(L, s, ['nama', 'nip', 'cari']).sort(function (a, b) { return (s.urut === 'banyak' ? b.total - a.total : s.urut === 'sedikit' ? a.total - b.total : 0) || (a.nama < b.nama ? -1 : 1); });
}
Hal.jabatan = {
  judul: 'Jabatan & JP', data: ['pegawai', 'jabatan', 'unit'],
  render: function () {
    var s = HST.jabatan, d = jabD();
    if (s.tab === 'aturan') return kepala('Ketentuan Jabatan', 'Jumlah JP tiap jabatan menurut ketentuan yayasan. Mengubahnya langsung memperbarui total semua pemegangnya.', '<button class="tb utama" data-a="jabForm">' + ik('tambah') + 'Tambah Jabatan</button>') + tabPegawai('aturan') + '<div id="jpI" class="kol"></div>';
    if (s.jab !== '-' && !jabCari(s.jab)) s.jab = '';
    return kepala('Rekap JP', 'Total jam pelajaran (JP) tiap pegawai aktif dari semua jabatan dan unit di yayasan.', d.tugas.length ? '<button class="tb" data-a="jpUnduh">' + ik('excel', 'ij') + 'Unduh Excel</button>' : '') + tabPegawai('rekap') +
      (d.daftar.length ? '' : '<div class="awas">' + ik('info') + '<span>Belum ada ketentuan jabatan. <button class="tl" data-a="jpTab" data-t="aturan">Atur JP tiap jabatan dulu</button></span></div>') + '<div class="jpk" id="jpK"></div>' +
      '<div class="kartu flt fp">' + cariKotak('jabatan.q', 'Cari nama, NIP, atau jabatan...') + pilihKotak('jabatan.unit', unitDipakai(), 'Semua Unit') + pilihKotak('jabatan.jab', [['-', 'Belum diatur']].concat(jabUrut().map(function (j) { return [j.id, j.nama]; })), 'Semua Jabatan') + pilihKotak('jabatan.urut', [['banyak', 'JP terbanyak'], ['sedikit', 'JP paling sedikit']], 'Urut nama') + '</div><div class="kartu rapat" id="tbl"></div><div id="jpU"></div>';
  },
  segar: function () { if (HST.jabatan.tab === 'aturan') segarAturan(); else segarRekap(); }
};
function segarRekap() {
  var s = HST.jabatan, semua = rekapJP(), isi = semua.filter(function (r) { return r.l.length; }), U = {};
  var K = function (l, v, k) { return '<div class="kartu"><small>' + l + '</small><b>' + v + '</b><span class="sb">' + k + '</span></div>'; };
  $('#jpK').innerHTML = K('Total JP Yayasan', jpTeks(isi.reduce(function (n, r) { return n + r.total; }, 0)), 'semua unit dan jabatan') + K('Sudah Diatur', angka(isi.length), 'dari ' + angka(semua.length) + ' pegawai aktif') + K('Belum Diatur', angka(semua.length - isi.length), semua.length > isi.length ? '<button class="tl" data-a="jpBelum">Lihat daftarnya</button>' : 'sudah lengkap');
  $('#tbl').innerHTML = tabel([['Pegawai', function (r) { return '<b class="nm">' + E(r.nama) + '</b><small>' + (E(r.unit) || 'Belum ada unit') + '</small>'; }, 'ut'], ['Jabatan dan JP', function (r) {
    return r.l.length ? '<div class="tgs">' + r.l.map(function (x) { return '<span' + (x.khusus ? ' title="Diatur khusus, ketentuan ' + jpTeks(x.baku) + ' JP"' : '') + '><b>' + E(x.nama) + '</b> ' + jpTeks(x.jp) + ' JP' + (x.khusus ? '*' : '') + (x.unitAsli ? ' · ' + E(x.unit) : '') + '</span>'; }).join('') + '</div>' : '<span class="sb">Belum diatur' + (r.teks ? '. Tertulis: ' + E(r.teks) : '') + '</span>';
  }], ['Total JP', function (r) { return r.l.length ? '<b class="jpt">' + jpTeks(r.total) + '</b>' : '–'; }], ['Aksi', function (r) { return '<button class="tb kc" data-a="jpAtur" data-id="' + E(r.id) + '">' + ik('pensil') + 'Atur</button>'; }, 'kn']], rekapTersaring(), { st: s, id: 'jabatan', nama: 'pegawai', kosong: s.jab === '-' ? 'Semua pegawai sudah diatur' : 'Pegawai tidak ditemukan', bantu: ' ' });
  isi.forEach(function (r) { r.l.forEach(function (x) { var k = x.unit || 'Belum ada unit', u = U[k] = U[k] || { nama: k, jp: 0, o: {} }; u.jp += x.jp; u.o[r.id] = 1; }); });
  var L = Object.keys(U).sort().map(function (k) { return U[k]; });
  $('#jpU').innerHTML = (isi.some(function (r) { return r.l.some(function (x) { return x.khusus; }); }) ? '<p class="ket">' + ik('info') + '<span>Tanda * berarti JP-nya diatur khusus untuk pegawai itu, tidak mengikuti ketentuan.</span></p>' : '') + (L.length > 1 ? '<div class="kartu rapat"><div class="kj ps"><div><h2>Total per Unit</h2><p>Pegawai yang bertugas di dua unit dihitung di keduanya, JP-nya terpisah.</p></div></div>' + tabel([['Unit', function (u) { return '<b class="nm">' + E(u.nama) + '</b>'; }, 'ut'], ['Pegawai', function (u) { return angka(Object.keys(u.o).length); }], ['Total JP', function (u) { return '<b class="jpt">' + jpTeks(u.jp) + '</b>'; }]], L, { st: { hal: 1 }, per: 100, nama: 'unit' }) + '</div>' : '');
}
function segarAturan() {
  var d = jabD(), n = {}, L = jabLain(); d.tugas.forEach(function (t) { var g = orang('Pegawai', t[1]); if (g && g.Status_Kerja === 'Aktif') (n[t[2]] = n[t[2]] || {})[t[1]] = 1; });
  var tb = function (a, j, i, t, k) { return '<button class="tb kc' + (k || '') + '" data-a="' + a + '" data-id="' + E(j.id) + '">' + ik(i) + t + '</button>'; };
  $('#jpI').innerHTML = '<div class="kartu rapat">' + tabel([['Jabatan', function (j) { return '<b class="nm">' + E(j.nama) + '</b>'; }, 'ut'], ['JP', function (j) { return '<b class="jpt">' + jpTeks(j.jp) + '</b>'; }], ['Pemegang', function (j) { return angka(Object.keys(n[j.id] || {}).length) + ' pegawai'; }], ['Aksi', function (j) { return '<div class="ak">' + tb('jabPegawai', j, 'pegawai', 'Pegawai') + tb('jabForm', j, 'pensil', 'Ubah') + tb('jabHapus', j, 'hapus', 'Hapus', ' tepi') + '</div>'; }, 'kn']], jabUrut(), { st: { hal: 1 }, per: 200, nama: 'jabatan', kosong: 'Belum ada ketentuan jabatan', bantu: 'Klik Tambah Jabatan, misalnya Guru 24 JP, lalu Kesiswaan 2 JP.' }) + '</div>' +
    (L.length ? '<div class="kartu rapat"><div class="kj ps"><div><h2>Jabatan Lama yang Belum Terhubung</h2><p>Sudah tertulis di data pegawai, tetapi belum punya JP. Hubungkan supaya ikut dihitung.</p></div></div>' + tabel([['Jabatan', function (x) { return '<b class="nm">' + E(x.nama) + '</b>'; }, 'ut'], ['Pegawai', function (x) { return angka(x.n); }], ['Aksi', function (x) { return '<button class="tb kc" data-a="jabHubung" data-n="' + E(x.nama) + '">' + ik('tambah') + 'Hubungkan</button>'; }, 'kn']], L, { st: { hal: 1 }, per: 200, nama: 'jabatan' }) + '</div>' : '');
}
Aksi.jpBelum = function () { Object.assign(HST.jabatan, { jab: '-', q: '', unit: '', hal: 1 }); Router.gambar(false); };
function simpanJab(aksi, p, b, pesan) {
  return sibuk(b, API.tulis(aksi, p).then(function (x) {
    (x.data.pegawai || []).forEach(function (r) { Data.ubahOrang('pegawai', r); Bio.rec(r.ID_Pegawai, orang('Pegawai', r.ID_Pegawai)); });
    Data.isi('jabatan', { daftar: x.data.daftar, tugas: x.data.tugas }, x.versi ? x.versi.b.jabatan : ''); Data.setelahTulis(x, ['jabatan', 'pegawai']); tutupLapis(true); if (Router.kini.id === 'jabatan') Router.gambar(false); toast(pesan);
  }).catch(gagal));
}
var KAKI_SIMPAN = '<button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama" type="submit">Simpan</button></footer></form>';
function jpSah(v, wajib) { v = v.trim(); return v ? /^\d{1,3}([.,]\d)?$/.test(v) && parseFloat(v.replace(',', '.')) <= 100 : !wajib; }

/* ---------- Ketentuan ---------- */
Aksi.jabForm = function (b) {
  var j = jabCari(b.dataset.id) || { id: '', nama: '', jp: '' };
  buka(kepalaDialog(j.id ? 'Ubah Jabatan' : 'Tambah Jabatan') + '<form data-s="jabSimpan" data-id="' + E(j.id) + '" novalidate><div class="di"><div class="fd"><label for="jn">Nama jabatan</label><input id="jn" name="nama" maxlength="60" value="' + E(j.nama) + '" placeholder="Contoh: Kesiswaan" autocomplete="off"></div><div class="fd"><label for="jj">Jumlah JP</label><input id="jj" name="jp" inputmode="decimal" maxlength="5" value="' + E(String(j.jp).replace('.', ',')) + '" placeholder="Contoh: 2" autocomplete="off"><p class="sb">Dipakai semua pemegang jabatan ini, kecuali yang JP-nya diatur khusus.</p></div></div><footer class="df">' + KAKI_SIMPAN, 'kecil'); $('#jn').focus();
};
Aksi.jabSimpan = function (f, b) {
  if (f.nama.value.trim().length < 2) { f.nama.focus(); return toast('Nama jabatan minimal 2 karakter.', 'galat'); } if (!jpSah(f.jp.value, true)) { f.jp.focus(); return toast('Isi JP dengan angka 0 sampai 100.', 'galat'); }
  simpanJab('jabatan.simpan', { id: f.dataset.id, nama: f.nama.value, jp: f.jp.value }, b, 'Jabatan tersimpan');
};
Aksi.jabHapus = function (b) {
  var j = jabCari(b.dataset.id), n = jabD().tugas.filter(function (t) { return t[2] === j.id; }).length;
  buka(kepalaDialog('Hapus ' + j.nama) + '<form data-s="jabBuang" data-id="' + E(j.id) + '"><div class="di"><p>' + (n ? 'Dipegang <b>' + angka(n) + '</b> pegawai. Pilih jabatan penggantinya, atau lepaskan jabatan ini dari mereka.' : 'Jabatan ini belum dipegang siapa pun.') + '</p>' + (n ? '<div class="fd"><label for="jg">Ganti dengan</label><select id="jg" name="ke">' + opsi(jabUrut().filter(function (x) { return x.id !== j.id; }).map(function (x) { return [x.id, x.nama + ' (' + jpTeks(x.jp) + ' JP)']; }), '', 'Lepaskan saja') + '</select></div>' : '') + '</div><footer class="df"><button type="button" class="tb" data-a="tutup">Batal</button><button class="tb bahaya" type="submit">Hapus</button></footer></form>', 'kecil');
};
Aksi.jabBuang = function (f, b) { simpanJab('jabatan.hapus', { id: f.dataset.id, ke: f.ke ? f.ke.value : '' }, b, 'Jabatan dihapus'); };
Aksi.jabHubung = function (b) {
  var t = b.dataset.n, tebak = jabD().daftar.filter(function (j) { return t.toLowerCase().indexOf(j.nama.toLowerCase()) === 0; })[0];
  buka(kepalaDialog('Hubungkan jabatan', 'Semua pegawai berjabatan "' + t + '" mendapat jabatan ini.') + '<form data-s="jabHubungkan" data-n="' + E(t) + '" novalidate><div class="di"><div class="fd"><label for="jh">Jabatan resmi</label><input id="jh" name="nama" maxlength="60" list="dlB" value="' + E(tebak ? tebak.nama : t) + '" autocomplete="off"><datalist id="dlB">' + jabUrut().map(function (j) { return '<option value="' + E(j.nama) + '">'; }).join('') + '</datalist><p class="sb">Pilih yang sudah ada, atau tulis nama baru. Tulisan jabatan di data pegawai ikut berganti menjadi nama ini.</p></div><div class="fd"><label for="jk">Jumlah JP</label><input id="jk" name="jp" inputmode="decimal" maxlength="5" autocomplete="off"></div></div><footer class="df">' + KAKI_SIMPAN, 'kecil');
  var n = $('#jh'), p = $('#jk'), cek = function () { var j = jabD().daftar.filter(function (x) { return x.nama.toLowerCase() === n.value.trim().toLowerCase(); })[0]; if (j) p.value = String(j.jp).replace('.', ','); else if (p.disabled) p.value = ''; p.disabled = !!j; }; n.addEventListener('input', cek); cek();
};
Aksi.jabHubungkan = function (f, b) { if (f.nama.value.trim().length < 2) { f.nama.focus(); return toast('Nama jabatan minimal 2 karakter.', 'galat'); } if (!jpSah(f.jp.value, true)) { f.jp.focus(); return toast('Isi JP dengan angka 0 sampai 100.', 'galat'); } simpanJab('jabatan.daftar', { teks: f.dataset.n, nama: f.nama.value, jp: f.jp.value }, b, f.dataset.n + ' dihubungkan'); };

/* ---------- Banyak pegawai untuk satu jabatan ---------- */
Aksi.jabPegawai = function (b) {
  var j = jabCari(b.dataset.id), punya = {}; jabD().tugas.forEach(function (t) { if (t[2] === j.id) punya[t[1]] = 1; });
  var P = pegawaiSemua().filter(function (r) { return r.Status_Kerja === 'Aktif' || punya[r.ID_Pegawai]; }).sort(function (a, c) { return (punya[c.ID_Pegawai] || 0) - (punya[a.ID_Pegawai] || 0) || (a.Nama_Lengkap < c.Nama_Lengkap ? -1 : 1); });
  var d = buka(kepalaDialog(j.nama + ', ' + jpTeks(j.jp) + ' JP', 'Centang pegawai yang memegang jabatan ini. Jabatan lain yang mereka pegang tidak berubah.') + '<form data-s="jabIsi" data-id="' + E(j.id) + '"><div class="di"><label class="cari">' + ik('cari') + '<input type="search" id="jq" placeholder="Cari nama, jabatan, atau unit..." aria-label="Cari pegawai" autocomplete="off"></label><label class="cb"><input type="checkbox" id="js"><span>Pilih semua yang tampil</span></label><div class="upg">' + P.map(function (r) { return '<label data-q="' + E((r.Nama_Lengkap + ' ' + r.Jabatan + ' ' + r.Unit_Kerja).toLowerCase()) + '"><input type="checkbox" value="' + E(r.ID_Pegawai) + '"' + (punya[r.ID_Pegawai] ? ' checked' : '') + '><span><b>' + E(r.Nama_Lengkap) + '</b><small>' + E([r.Jabatan || 'Belum ada jabatan', r.Unit_Kerja || 'Belum ada unit', r.Status_Kerja === 'Aktif' ? '' : 'Nonaktif'].filter(Boolean).join(' · ')) + '</small></span></label>'; }).join('') + '</div></div><footer class="df"><span class="sb" id="uh"></span>' + KAKI_SIMPAN);
  var L = $$('.upg label', d), tampak = function () { return L.filter(function (l) { return !l.hidden; }); }, hit = function () { $('#uh', d).textContent = $$('.upg :checked', d).length + ' pegawai dipilih'; var t = tampak(); $('#js', d).checked = t.length > 0 && t.every(function (l) { return l.firstChild.checked; }); }; hit();
  $('.upg', d).addEventListener('change', hit); $('#js', d).addEventListener('change', function () { var v = this.checked; tampak().forEach(function (l) { l.firstChild.checked = v; }); hit(); });
  $('#jq', d).addEventListener('input', function () { var q = this.value.trim().toLowerCase(); L.forEach(function (l) { l.hidden = l.dataset.q.indexOf(q) < 0; }); hit(); });
};
Aksi.jabIsi = function (f, b) { var m = [], k = []; $$('.upg input', f).forEach(function (c) { if (c.checked !== c.defaultChecked) (c.checked ? m : k).push(c.value); }); if (!m.length && !k.length) return tutupLapis(); simpanJab('jabatan.isi', { id: f.dataset.id, masuk: m, keluar: k }, b, 'Pemegang ' + jabCari(f.dataset.id).nama + ' diperbarui'); };

/* ---------- Jabatan satu pegawai ---------- */
function barisJab(x, r) {
  var un = unitResmi(); if (!un.length) un = unitDipakai(); if (x.unitAsli && un.indexOf(x.unitAsli) < 0) un = un.concat(x.unitAsli);
  return '<fieldset class="jpb"><legend class="sr">Jabatan</legend><select name="jab" aria-label="Jabatan">' + opsi(jabUrut().map(function (j) { return [j.id, j.nama + ' (' + jpTeks(j.jp) + ' JP)']; }), x.jab, 'Pilih jabatan') + '</select><select name="unit" aria-label="Unit">' + opsi(un, x.unitAsli, 'Unit: ' + (r.Unit_Kerja || 'belum ada')) + '</select><input name="jp" inputmode="decimal" maxlength="5" aria-label="JP, kosong berarti ikut ketentuan" value="' + (x.khusus ? String(x.jp).replace('.', ',') : '') + '" autocomplete="off"><button type="button" class="ib" data-a="jpBuang" aria-label="Hapus jabatan ini">' + ik('hapus') + '</button></fieldset>';
}
function hitungJP() {
  var f = $('#fjp'); if (!f) return; var n = 0; $$('fieldset', f).forEach(function (x) { var j = jabCari($('[name=jab]', x).value), i = $('[name=jp]', x); i.placeholder = j ? jpTeks(j.jp) : 'JP'; if (j) n += i.value.trim() && jpSah(i.value) ? parseFloat(i.value.replace(',', '.')) : j.jp; }); $('#jpS').textContent = jpTeks(n) + ' JP';
}
Aksi.jpAtur = function (b) {
  if (!jabD().daftar.length) { Aksi.jpTab({ dataset: { t: 'aturan' } }); return toast('Tambahkan ketentuan jabatan dulu.', 'galat'); }
  var r = orang('Pegawai', b.dataset.id), l = jabPegawai(r); if (!l.length) l = [{ jab: '', unitAsli: '' }];
  var d = buka(kepalaDialog('Jabatan dan JP', r.Nama_Lengkap) + '<form id="fjp" data-s="jpSimpan" data-id="' + E(r.ID_Pegawai) + '" novalidate><div class="di"><div id="jpL">' + l.map(function (x) { return barisJab(x, r); }).join('') + '</div><button type="button" class="tb" data-a="jpTambah">' + ik('tambah') + 'Tambah jabatan</button><p class="sb">Kolom JP boleh kosong, artinya ikut ketentuan. Isi hanya bila JP pegawai ini berbeda.</p></div><footer class="df"><span class="jpj">Total <b id="jpS"></b></span>' + KAKI_SIMPAN);
  d.addEventListener('input', hitungJP); hitungJP();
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
  var L = rekapTersaring(), R = []; if (!L.length) return toast('Tidak ada data untuk diunduh.', 'galat');
  L.forEach(function (r) { r.l.forEach(function (x) { R.push([r.nip, r.nama, x.nama, x.unit, x.jp, x.khusus ? 'Khusus' : 'Ketentuan']); }); });
  Ekspor.unduh(Ekspor.buku([{ nama: 'Rekap JP', head: ['NIP', 'Nama', 'Unit Kerja', 'Jabatan', 'Total JP'], rows: L.map(function (r) { return [r.nip, r.nama, r.unit, r.l.map(function (x) { return x.nama + ' ' + jpTeks(x.jp); }).join(', ') || 'Belum diatur', r.l.length ? r.total : '']; }), lebar: [22, 36, 20, 48, 12] }, { nama: 'Rincian', head: ['NIP', 'Nama', 'Jabatan', 'Unit', 'JP', 'Dasar JP'], rows: R, lebar: [22, 36, 26, 20, 8, 14] }, { nama: 'Ketentuan', head: ['Jabatan', 'JP'], rows: jabUrut().map(function (j) { return [j.nama, j.jp]; }), lebar: [30, 8] }]), 'Rekap JP ' + kiniWIB().slice(0, 10) + '.xlsx'); toast(angka(L.length) + ' pegawai diunduh');
};
/* Dari halaman identitas ke rekap pegawai itu */
Aksi.jpKe = function (b) { Object.assign(HST.jabatan, { tab: 'rekap', q: orang('Pegawai', b.dataset.id).Nama_Lengkap, unit: '', jab: '', hal: 1 }); location.hash = '#/jabatan'; };
