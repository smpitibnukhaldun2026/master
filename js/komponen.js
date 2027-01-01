/* komponen.js — router, kerangka, dialog, tabel, grafik SVG. */
var Hal = {}, Aksi = {}, HST = {};

/* ---------- Toast & dialog ---------- */
var tToast;
function toast(pesan, jenis, aksi) {
  var t = $('#toast'); t.className = 'tampil ' + (jenis || 'ok');
  t.innerHTML = ik(jenis === 'galat' ? 'awas' : jenis === 'proses' ? 'sinkron' : 'cek', jenis === 'proses' ? 'putar' : '') + '<span>' + E(pesan) + '</span>';
  if (aksi) { var b = document.createElement('button'); b.textContent = aksi[0]; b.onclick = function () { t.className = ''; aksi[1](); }; t.appendChild(b); }
  if (t.showPopover) { t.popover = 'manual'; try { t.hidePopover(); } catch (e) { } t.showPopover(); }     // selalu di atas dialog
  clearTimeout(tToast); if (jenis !== 'proses') tToast = setTimeout(function () { t.className = ''; }, jenis === 'galat' ? 7000 : 2800);
}
function gagal(e) { toast(e.message || 'Terjadi kesalahan.', 'galat'); }
var tolakLapis = null;
function buka(html, kelas) {
  tutupLapis(true); var d = document.createElement('dialog'); d.className = kelas || ''; d.innerHTML = html; $('#lapis').appendChild(d);
  d.addEventListener('cancel', function (e) { e.preventDefault(); if (!d.dataset.kunci) tutupLapis(); });
  d.addEventListener('mousedown', function (e) { if (e.target === d && !d.dataset.kunci) tutupLapis(); });
  d.showModal(); return d;
}
function tutupLapis(diam) { var d = $('#lapis dialog'); if (d) { d.close(); d.remove(); } if (tolakLapis) { var f = tolakLapis; tolakLapis = null; f(); } if (d && !diam) Router.susulan(); }
Aksi.tutup = function () { tutupLapis(); };
function kepalaDialog(judul, sub) { return '<header class="dk"><div><h2>' + E(judul) + '</h2>' + (sub ? '<p>' + E(sub) + '</p>' : '') + '</div><button class="ib" data-a="tutup" aria-label="Tutup">' + ik('tutup') + '</button></header>'; }
function konfirmasi(o) {
  return new Promise(function (ok) {
    var d = buka(kepalaDialog(o.judul) + '<div class="di"><p>' + o.isi + '</p></div><footer class="df"><button class="tb" data-a="tutup">Batal</button><button class="tb ' + (o.bahaya ? 'bahaya' : 'utama') + '" id="ya">' + E(o.ya) + '</button></footer>', 'kecil');
    tolakLapis = function () { ok(false); };
    $('#ya', d).onclick = function () { tolakLapis = null; tutupLapis(); ok(true); };
  });
}
function sibuk(b, p) { if (b) { b.disabled = true; b.classList.add('sibuk'); } var s = function () { if (b) { b.disabled = false; b.classList.remove('sibuk'); } }; p.then(s, s); return p; }
function salinTeks(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Tersalin'); }, function () { toast('Tidak bisa menyalin otomatis. Blok teksnya lalu tekan Ctrl+C.', 'galat'); }); }

/* ---------- Kerangka ---------- */
var MENU = [['dashboard', 'Dashboard'], ['siswa', 'Siswa'], ['reposisi', 'Reposisi Siswa'], ['pegawai', 'Pegawai'], ['ajar', 'Mapel & Jadwal'], ['alumni', 'Alumni'], ['laporan', 'Laporan'], ['log', 'Log Perubahan'], ['app', 'Aplikasi Konsumen'], ['setelan', 'Pengaturan']];
var HAL_YAYASAN = ['dashboard', 'siswa', 'pegawai', 'jabatan', 'alumni', 'laporan'];
function inisial(n) { return E(String(n || '?').replace(/^(drs?|h|hj|ir)\.\s*/i, '').split(/[\s,]+/).slice(0, 2).map(function (x) { return x.charAt(0); }).join('').toUpperCase()); }
function avatar(n, k) { var h = 0, s = String(n); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 5; return '<span class="av a' + h + ' ' + (k || '') + '" aria-hidden="true">' + inisial(n) + '</span>'; }
function menu() { return guru() ? [['jadwalku', 'Jadwal Saya'], ['biodata', 'Biodata Saya']] : yayasan() ? MENU.filter(function (m) { return HAL_YAYASAN.indexOf(m[0]) >= 0; }) : MENU; }
function kerangka() {
  var me = Sesi.boot.me; document.body.classList.toggle('guru', guru()); document.body.classList.toggle('yayasan', yayasan());
  $('#akar').innerHTML = '<a class="lompat" href="#isi">Lewati ke isi</a><div class="app"><aside id="sisi"><div class="prof">' + avatar(me.nama) + '<div><b>' + E(me.nama) + '</b><small>' + (guru() ? 'Guru / Pegawai' : yayasan() ? 'Yayasan, hanya melihat' : 'Status: Administrator') + '</small></div></div><nav aria-label="Menu utama">' +
    menu().map(function (m) { return '<a href="#/' + m[0] + '" data-m="' + m[0] + '">' + ik(m[0]) + '<span>' + m[1] + '</span></a>'; }).join('') +
    '</nav><div class="kaki"><button data-a="tema" role="switch" aria-checked="' + gelap() + '">' + ik('bulan') + '<span>Mode Gelap</span><i class="sk"></i></button><button data-a="keluar">' + ik('keluar') + '<span>Keluar</span></button></div></aside><div class="tirai" data-a="sisi"></div><div class="kanan"><header class="atas"><button class="ib" data-a="sisi" aria-label="Buka menu">' + ik('menu') + '</button><span class="lgw" id="kpL">' + Kepala.logo2(Kepala.data()) + '</span><div class="idt"><b id="kpN"></b><small id="kpI"></small><small id="judulAtas"></small></div><div class="jam" id="jam"><b></b><small class="pjg"></small><small class="pdk"></small></div></header>' +
    (DEMO ? '<div class="demo">' + ik('info') + '<span><b>Mode demo.</b> Data fiktif, tersimpan hanya di tab ini. Isi <code>js/config.js</code> untuk memakai data sekolah.</span></div>' : '') +
    '<main id="isi" tabindex="-1"></main></div>' + (guru() ? '</div>' : '<nav class="bawah" aria-label="Menu cepat">' +
    [0, 1, 2, 3].map(function (i) { var m = menu()[i]; return '<a href="#/' + m[0] + '" data-m="' + m[0] + '">' + ik(m[0]) + '<span>' + (m[0] === 'reposisi' ? 'Reposisi' : m[1]) + '</span></a>'; }).join('') + '<button data-a="sisi">' + ik('lain') + '<span>Lainnya</span></button></nav></div>');
}
/* ---------- Header: identitas sekolah + jam WIB yang berjalan ---------- */
var Kepala = {
  memo: null,
  nama: function (b) { return b && b.sekolah && b.sekolah !== 'Sekolah Saya' ? b.sekolah : ''; },
  tersimpan: function () { if (!this.memo) try { this.memo = JSON.parse(localStorage.getItem('mds_logo')) || {}; } catch (e) { } return this.memo || {}; },      // hanya logo & nama sekolah, bukan data pribadi
  simpan: function (o) { this.memo = Object.assign({}, this.tersimpan(), o); try { localStorage.setItem('mds_logo', JSON.stringify(this.memo)); } catch (e) { } },
  JENIS: { yayasan: 'logo_yayasan', sekolah: 'logo' }, muat: {}, tampil: {},
  gambarLogo: function (data, nama) { return '<img src="' + E(data) + '" alt="Logo ' + nama + '">'; },
  /* Yayasan di kiri, sekolah di kanannya; ikon bawaan hanya bila keduanya belum ada */
  logo2: function (o) { var h = ['yayasan', 'sekolah'].filter(function (j) { return /^data:image\/png;base64,/.test(o[j] || ''); }).map(function (j) { return '<span class="lgs isi">' + Kepala.gambarLogo(o[j], j) + '</span>'; }).join(''); return h || '<span class="lgs">' + ik('sekolah') + '</span>'; },
  data: function () { var s = this.tersimpan(), o = {}; Object.keys(this.JENIS).forEach(function (j) { o[j] = s[j] && s[j].data || ''; }); return o; },
  ingat: function (j, v, data) { var o = {}; o[j] = { v: v, data: data }; this.simpan(o); },
  segar: function () {
    var b = Sesi.boot, self = this; if (!b) return;
    if (this.tersimpan().nama !== this.nama(b)) this.simpan({ nama: this.nama(b) });
    if ($('#kpL')) { $('#kpN').textContent = this.nama(b) || 'Master Data Sekolah'; $('#kpI').textContent = [b.npsn && 'NPSN ' + b.npsn, b.alamat].filter(Boolean).join(' · ') || 'Data induk siswa dan pegawai'; }
    Object.keys(this.JENIS).forEach(function (j) {
      var v = b[self.JENIS[j]] || '', s = self.tersimpan()[j] || {};
      if (!v) { if (s.v) self.ingat(j, '', ''); return self.pasang(j, ''); }
      if (s.v === v) return self.pasang(j, s.data);
      if (self.muat[j] === v) return; self.muat[j] = v;
      API.panggil('logo.ambil', { jenis: j }, { diam: true }).then(function (r) { self.muat[j] = ''; if (r.data.data) { self.ingat(j, r.data.logo, r.data.data); self.pasang(j, r.data.data); } }, function () { self.muat[j] = ''; });
    });
  },
  pasang: function (j, d) {
    this.tampil[j] = d; if ($('#kpL')) $('#kpL').innerHTML = this.logo2(this.tampil);
    var p = $('[data-lg=' + j + ']'); if (p) { p.innerHTML = d ? this.gambarLogo(d, j) : ik('sekolah'); p.classList.toggle('isi', !!d); $('[data-a=logoHapus][data-j=' + j + ']').hidden = !d; }
  },
  jam: function () {
    var j = $('#jam'); if (j) { var w = kiniWIB(), h = HARI[new Date(w.slice(0, 10) + 'T00:00:00Z').getUTCDay()], t = +w.slice(8, 10), m = +w.slice(5, 7) - 1, y = w.slice(0, 4);
      $('b', j).textContent = w.slice(11).replace(/:/g, '.') + ' WIB'; var p = h + ', ' + t + ' ' + BULAN[m] + ' ' + y; if (j.dataset.t !== p) { j.dataset.t = p; $('.pjg', j).textContent = p; $('.pdk', j).textContent = h.slice(0, 3) + ', ' + t + ' ' + BLN[m] + ' ' + y; } }
    setTimeout(Kepala.jam, 1000 - Date.now() % 1000);
  }
};
function gelap() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
Aksi.tema = function () { var g = !gelap(); document.documentElement.setAttribute('data-theme', g ? 'dark' : 'light'); try { localStorage.setItem('mds_tema', g ? 'gelap' : 'terang'); } catch (e) { } $$('[data-a=tema]').forEach(function (b) { b.setAttribute('aria-checked', g); }); };
Aksi.sisi = function () { document.body.classList.toggle('sisi-buka'); };
Aksi.keluar = function () { Sesi.hapus(); location.hash = ''; layarMasuk(); };

/* ---------- Router: data ada di memori → digambar pada klik yang sama ---------- */
var Router = {
  kini: null, seq: 0, tergambar: false, tertunda: false, gulir: {},
  urai: function () { var h = location.hash.replace(/^#\/?/, '').split('/'); var id = h[0] || 'dashboard', arg = h[1] ? decodeURIComponent(h[1]) : ''; if (yayasan()) return { id: HAL_YAYASAN.indexOf(id) >= 0 ? id : 'dashboard', arg: '' }; if (arg && Hal[id + '-detail']) id += '-detail'; if (guru()) { if (id === 'jadwalku') arg = ''; else { id = 'biodata'; arg = Sesi.boot.me.id; } } else if (!Hal[id] || id === 'jadwalku' || id === 'biodata' && !arg) id = 'dashboard'; return { id: id, arg: arg }; },
  tampil: function () {
    if (!Sesi.boot) return;
    var self = this, r = this.urai(), h = Hal[r.id], seq = ++this.seq, el = $('#isi'); if (!el) return;
    if (this.kini) this.gulir[this.kini.id + this.kini.arg] = scrollY;
    var pindah = !this.kini || this.kini.id !== r.id || this.kini.arg !== r.arg;
    this.kini = r; this.tergambar = false; document.body.classList.remove('sisi-buka'); tutupLapis(true);
    var m = r.id === 'jabatan' || r.id === 'biodata' && !guru() ? 'pegawai' : r.id === 'siswa-detail' && (orang('Siswa', r.arg) || {}).Jenis_Keluar ? 'alumni' : r.id.replace('-detail', ''); $$('[data-m]').forEach(function (a) { if (a.dataset.m === m) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = h.judul + ' · Master Data Sekolah'; $('#judulAtas').textContent = h.judul;
    if (Data.punya(h.data)) { this.gambar(pindah); Data.segarkan(); return; }
    var t = setTimeout(function () { if (seq === self.seq) el.innerHTML = '<div class="rangka"><i class="r1"></i><i class="r2"></i><i class="r3"></i><i class="r3"></i><i class="r3"></i></div>'; }, 90);
    Data.ambil(h.data.filter(function (k) { return !Data.c[k]; })).then(function () { clearTimeout(t); if (seq === self.seq) self.gambar(pindah); }, function (e) {
      clearTimeout(t); if (seq === self.seq && Sesi.boot) el.innerHTML = '<div class="kartu kosong">' + ik('awas') + '<b>Data belum dapat dimuat</b><p>' + E(e.message) + '</p><button class="tb utama" data-a="cobaLagi">Coba lagi</button></div>';
    });
  },
  gambar: function (pindah) {
    var h = Hal[this.kini.id], el = $('#isi'); if (!Data.punya(h.data)) return; this.tergambar = true;
    el.innerHTML = h.render(this.kini.arg); if (h.segar) h.segar(this.kini.arg); if (h.pasang) h.pasang(this.kini.arg);
    gambarGrafik(); if (pindah) scrollTo(0, this.kini.arg ? 0 : this.gulir[this.kini.id + this.kini.arg] || 0);
  },
  /* Data baru dari latar: perbarui bagian yang berubah tanpa mengganggu ketikan atau dialog */
  dataBerubah: function (daftar) {
    if (!this.kini || !this.tergambar || !$('#isi')) return; var h = Hal[this.kini.id];
    if (!daftar.some(function (k) { return h.data.indexOf(k) >= 0; }) || !Data.punya(h.data)) return;
    if ($('#lapis dialog') || h.sedangIsi && h.sedangIsi()) { this.tertunda = true; return; }
    if (h.segar) { h.segar(this.kini.arg); gambarGrafik(); } else { var y = scrollY; this.gambar(false); scrollTo(0, y); }
  },
  susulan: function () { if (this.tertunda) { this.tertunda = false; this.dataBerubah(Hal[this.kini.id].data); } }
};
Aksi.cobaLagi = function () { Router.tampil(); };

/* ---------- Isian yang langsung menyaring: data-f="halaman.kolom" ---------- */
document.addEventListener('input', function (e) {
  var f = e.target.dataset && e.target.dataset.f; if (!f) return; var a = f.split('.');
  HST[a[0]][a[1]] = e.target.value; HST[a[0]].hal = 1; var h = Hal[Router.kini.id]; if (h.saring) h.saring(a[1]); h.segar(Router.kini.arg); gambarGrafik();
});
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-a]'); if (!b) return;
  var baris = e.target.closest('a,button,input,select,label'); if (b.tagName === 'TR' && baris && b.contains(baris)) return; if (!bolehAksi(b.dataset.a)) return;
  if (Aksi[b.dataset.a]) { if (b.tagName === 'A' && b.getAttribute('href') === '#') e.preventDefault(); Aksi[b.dataset.a](b, e); }
});
document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('tr[data-a]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('submit', function (e) { e.preventDefault(); var f = e.target; if (Sesi.boot && yayasan()) return; if (Aksi[f.dataset.s]) Aksi[f.dataset.s](f, $('[type=submit]', f)); });

/* ---------- Bagian kecil ---------- */
function chip(s) { return '<span class="chip ' + (s === 'Aktif' ? 'hijau' : 'abu') + '">' + E(s) + '</span>'; }
function opsi(daftar, pilih, semua) { return (semua ? '<option value="">' + E(semua) + '</option>' : '') + daftar.map(function (x) { var v = x.join ? x[0] : x, t = x.join ? x[1] : x; return '<option value="' + E(v) + '"' + (v === pilih ? ' selected' : '') + '>' + E(t) + '</option>'; }).join(''); }
function kepala(judul, sub, kanan) { return '<div class="kepala"><div><h1>' + E(judul) + '</h1><p>' + E(sub) + '</p></div>' + (kanan || '') + '</div>'; }
function cariKotak(f, ph) { var a = f.split('.'); return '<label class="cari">' + ik('cari') + '<input type="search" data-f="' + f + '" value="' + E(HST[a[0]][a[1]]) + '" placeholder="' + E(ph) + '" aria-label="' + E(ph) + '" autocomplete="off"></label>'; }
function pilihKotak(f, daftar, semua, label) { var a = f.split('.'); return '<select data-f="' + f + '" aria-label="' + E(label || semua) + '">' + opsi(daftar, HST[a[0]][a[1]], semua) + '</select>'; }
function urutKelas(a, b) { return tingkatDari(a) - tingkatDari(b) || (a < b ? -1 : a > b ? 1 : 0); }
function kelasDipakai() { var o = {}; siswaSemua().forEach(function (s) { if (s.Kelas) o[s.Kelas] = 1; }); return Object.keys(o).sort(urutKelas); }
function unitDipakai() { var o = {}; pegawaiSemua().forEach(function (s) { if (s.Unit_Kerja) o[s.Unit_Kerja] = 1; }); return Object.keys(o).sort(); }
function saring(rows, st, kunci) {
  var q = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return q.length ? rows.filter(function (r) { var t = kunci.map(function (k) { return r[k]; }).join(' ').toLowerCase(); return q.every(function (x) { return t.indexOf(x) >= 0; }); }) : rows;
}
/* kol: [judul, fn(baris) → html, kelas]; o: {st, per, klik(baris) → atribut, kosong} */
function tabel(kol, rows, o) {
  var per = o.per || 25, n = Math.max(1, Math.ceil(rows.length / per)), h = o.st.hal = Math.min(o.st.hal || 1, n), awal = (h - 1) * per;
  if (!rows.length) return '<div class="kosong">' + ik('cari') + '<b>' + E(o.kosong || 'Data tidak ditemukan') + '</b><p>' + E(o.bantu || 'Coba ubah kata kunci atau filter.') + '</p></div>';
  return '<div class="gulung"><table><thead><tr>' + kol.map(function (k) { return '<th class="' + (k[2] || '') + '">' + k[0] + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.slice(awal, awal + per).map(function (r) { return '<tr ' + (o.klik ? o.klik(r) : '') + '>' + kol.map(function (k) { return '<td class="' + (k[2] || '') + '" data-l="' + E(k[0].replace(/<[^>]+>/g, '')) + '">' + k[1](r) + '</td>'; }).join('') + '</tr>'; }).join('') +
    '</tbody></table></div><div class="hal"><span>Menampilkan <b>' + angka(awal + 1) + '–' + angka(Math.min(rows.length, awal + per)) + '</b> dari <b>' + angka(rows.length) + '</b> ' + E(o.nama || 'data') + '</span>' + (n > 1 ? nomor(h, n, o.id) : '') + '</div>';
}
function nomor(h, n, id) {
  var p = [1, h - 1, h, h + 1, n].filter(function (x, i, a) { return x >= 1 && x <= n && a.indexOf(x) === i; }), s = '', akhir = 0;
  p.forEach(function (x) { if (x - akhir > 1) s += '<i>…</i>'; s += '<button data-a="hal" data-id="' + id + '" data-n="' + x + '"' + (x === h ? ' aria-current="page"' : '') + '>' + x + '</button>'; akhir = x; });
  return '<div class="nom"><button data-a="hal" data-id="' + id + '" data-n="' + (h - 1) + '" aria-label="Sebelumnya"' + (h < 2 ? ' disabled' : '') + '>' + ik('kiri') + '</button>' + s + '<button data-a="hal" data-id="' + id + '" data-n="' + (h + 1) + '" aria-label="Berikutnya"' + (h >= n ? ' disabled' : '') + '>' + ik('kanan') + '</button></div>';
}
Aksi.hal = function (b) { var wadah = b.closest('.kartu'); HST[b.dataset.id].hal = +b.dataset.n; var hl = Hal[Router.kini.id]; if (hl.segar) hl.segar(Router.kini.arg); else Router.gambar(false); if (wadah && wadah.getBoundingClientRect().top < 0) scrollTo(0, scrollY + wadah.getBoundingClientRect().top - 76); };

/* ---------- Grafik SVG: <div data-g="nama"> digambar selebar wadahnya ---------- */
var Grafik = {};
function gambarGrafik() { $$('[data-g]').forEach(function (el) { var f = Grafik[el.dataset.g]; if (f && el.clientWidth) el.innerHTML = f(el.clientWidth, +el.dataset.t || 220); }); }
addEventListener('resize', tunda(gambarGrafik, 120));
function skala(m) { var p = Math.pow(10, Math.floor(Math.log10(Math.max(1, m)))), s = [1, 2, 2.5, 5, 10].map(function (x) { return x * p; }).filter(function (x) { return x * 4 >= m && x % 1 === 0; })[0] || p; for (var l = Math.ceil(Math.max(m, 1) / 4); s > 1 && s / 2 >= l && s / 2 % 1 === 0;) s /= 2; return s; }
function sumbu(w, t, s, kiri, bwh) { var o = ''; for (var i = 0; i <= 4; i++) { var y = 10 + (t - bwh - 10) * (1 - i / 4); o += '<line class="gs" x1="' + kiri + '" x2="' + w + '" y1="' + y + '" y2="' + y + '"/><text class="gt" x="' + (kiri - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + angka(s * i) + '</text>'; } return o; }
function gGaris(d, w, t) {
  if (!d.length) return ''; var kr = 40, bw = 26, m = Math.max.apply(null, d.map(function (x) { return x[1]; })), s = skala(m * 1.1), H = t - bw - 10, lb = (w - kr - 24) / Math.max(1, d.length - 1);
  var P = d.map(function (x, i) { return [kr + 12 + i * lb, 10 + H * (1 - x[1] / (s * 4))]; }), jalur = P.map(function (p, i) { if (!i) return 'M' + p; var a = P[i - 1], c = (p[0] - a[0]) / 2.6; return 'C' + (a[0] + c) + ',' + a[1] + ' ' + (p[0] - c) + ',' + p[1] + ' ' + p; }).join('');
  var lompat = Math.ceil(d.length * 38 / (w - kr));
  return '<svg width="' + w + '" height="' + t + '" role="img" aria-label="Grafik garis: ' + E(d.map(function (x) { return x[0] + ' ' + x[1]; }).join(', ')) + '"><defs><linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--utama)" stop-opacity=".28"/><stop offset="1" stop-color="var(--utama)" stop-opacity="0"/></linearGradient></defs>' + sumbu(w, t, s, kr, bw) +
    '<path d="' + jalur + 'L' + P[P.length - 1][0] + ',' + (10 + H) + 'L' + P[0][0] + ',' + (10 + H) + 'Z" fill="url(#gA)"/><path d="' + jalur + '" fill="none" stroke="var(--utama)" stroke-width="2.5"/>' +
    P.map(function (p, i) { var akhir = i === P.length - 1; return '<g class="ti"><rect x="' + (p[0] - lb / 2) + '" y="0" width="' + lb + '" height="' + (t - bw) + '" fill="transparent"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="4"/><text class="gv' + (akhir ? ' tetap' : '') + '" x="' + Math.min(w - 16, p[0]) + '" y="' + Math.max(12, p[1] - 11) + '" text-anchor="middle">' + angka(d[i][1]) + '</text></g>' + ((P.length - 1 - i) % lompat ? '' : '<text class="gt" x="' + p[0] + '" y="' + (t - 6) + '" text-anchor="middle">' + E(d[i][0]) + '</text>'); }).join('') + '</svg>';
}
/* d: [label, aktif, nonaktif?] */
function gBatang(d, w, t, warna) {
  if (!d.length) return '<div class="kosong"><p>Belum ada data.</p></div>'; var kr = 36, bw = 26; w = Math.max(w, kr + d.length * 42);
  var m = Math.max.apply(null, d.map(function (x) { return x[1] + (x[2] || 0); })), s = skala(m * 1.12), H = t - bw - 10, lb = (w - kr) / d.length, b = Math.min(34, lb * .56);
  return '<svg width="' + w + '" height="' + t + '" role="img" aria-label="Grafik batang: ' + E(d.map(function (x) { return x[0] + ' ' + x[1]; }).join(', ')) + '">' + sumbu(w, t, s, kr, bw) + d.map(function (x, i) {
    var cx = kr + lb * (i + .5), h1 = H * x[1] / (s * 4), h2 = H * (x[2] || 0) / (s * 4), y = 10 + H - h1;
    return '<rect x="' + (cx - b / 2) + '" y="' + y + '" width="' + b + '" height="' + h1 + '" rx="3" fill="' + (warna ? warna[i % warna.length] : 'var(--utama)') + '"/>' + (h2 ? '<rect x="' + (cx - b / 2) + '" y="' + (y - h2 - 2) + '" width="' + b + '" height="' + h2 + '" rx="2" fill="var(--redup2)"/>' : '') +
      '<text class="gv tetap" x="' + cx + '" y="' + (y - h2 - 7) + '" text-anchor="middle">' + angka(x[1]) + '</text><text class="gt" x="' + cx + '" y="' + (t - 6) + '" text-anchor="middle">' + E(x[0]) + '</text>';
  }).join('') + '</svg>';
}
function donat(a, total, uk, tebal, isi, wr, lat) { var r = (uk - tebal) / 2, k = 2 * Math.PI * r, p = total ? a / total : 0; return '<svg width="' + uk + '" height="' + uk + '" viewBox="0 0 ' + uk + ' ' + uk + '" role="img" aria-label="' + Math.round(p * 100) + ' persen aktif"><g fill="none" stroke-width="' + tebal + '" transform="rotate(-90 ' + uk / 2 + ' ' + uk / 2 + ')"><circle cx="' + uk / 2 + '" cy="' + uk / 2 + '" r="' + r + '" stroke="' + lat + '"/><circle cx="' + uk / 2 + '" cy="' + uk / 2 + '" r="' + r + '" stroke="' + wr + '" stroke-dasharray="' + k * p + ' ' + k + '"/></g>' + (isi || '') + '</svg>'; }
function kartuDonat(judul, aktif, total) {
  return '<h2>' + E(judul) + '</h2><div class="dn">' + donat(aktif, total, 128, 17, '<text class="dnA" x="64" y="66" text-anchor="middle">' + angka(total) + '</text><text class="gt" x="64" y="84" text-anchor="middle">Total</text>', 'var(--teal)', 'var(--redup2)') +
    '<dl><div><dt><i style="background:var(--teal)"></i>Aktif</dt><dd>' + angka(aktif) + '</dd></div><div><dt><i style="background:var(--redup2)"></i>Nonaktif</dt><dd>' + angka(total - aktif) + '</dd></div></dl></div>';
}
