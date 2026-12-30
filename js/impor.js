/* impor.js — impor siswa lewat template Excel. Berkas dibaca di browser (.xlsx atau .csv), lalu server memeriksa dan menulis. */
var KOLOM_IMPOR = [
  ['NISN', 14, 'Wajib. 10 digit angka. Angka 0 di depan boleh hilang, akan dilengkapi otomatis.', '0091234567'],
  ['NIS', 14, 'Nomor induk siswa di sekolah ini. Boleh dikosongkan.', '2627001'],
  ['Nama Lengkap', 32, 'Wajib. 3–100 karakter.', 'Aisyah Putri Lestari'],
  ['Jenis Kelamin', 14, 'L atau P.', 'P'],
  ['Tempat Lahir', 18, 'Nama kota atau kabupaten.', 'Bandung'],
  ['Tanggal Lahir', 15, 'Hari/bulan/tahun, contoh 14/05/2013. Bentuk 2013-05-14 juga bisa.', '14/05/2013'],
  ['Kelas', 12, 'Diawali tingkatnya, contoh 7A. Kelas yang belum terdaftar akan dibuat otomatis.', '7A'],
  ['Alamat', 40, 'Alamat lengkap, maksimal 500 karakter.', 'Jl. Melati No. 12, Bandung'],
  ['No HP Wali', 17, '10–13 digit, diawali 08 atau 628.', '081234567890'],
  ['Email', 30, 'Boleh dikosongkan.', 'aisyah@contoh.sch.id'],
  ['Status Aktif', 13, 'Aktif atau Nonaktif. Bila kosong dianggap Aktif.', 'Aktif']
];
Aksi.templateSiswa = function () {
  var k = Data.c.kelas ? kelasAktif(Data.c.kelas.d.tahun) : [], judul = KOLOM_IMPOR.map(function (x) { return x[0]; });
  var pilihan = [{ kolom: judul.indexOf('Jenis Kelamin'), daftar: ['L', 'P'], pesan: 'Isi dengan L atau P.' }, { kolom: judul.indexOf('Status Aktif'), daftar: ['Aktif', 'Nonaktif'], pesan: 'Isi dengan Aktif atau Nonaktif.' }];
  if (k.length) pilihan.push({ kolom: judul.indexOf('Kelas'), rumus: "'Daftar Kelas'!$A$2:$A$" + (k.length + 1), pesan: 'Kelas ini belum terdaftar. Lanjutkan hanya bila memang kelas baru.' });
  var lembar = [
    { nama: 'Siswa', head: judul, rows: [], lebar: KOLOM_IMPOR.map(function (x) { return x[1]; }), pilihan: pilihan },
    { nama: 'Petunjuk', head: ['Kolom', 'Cara mengisi', 'Contoh'], rows: KOLOM_IMPOR.map(function (x) { return [x[0], x[2], x[3]]; }).concat([['', '', ''], ['Catatan', 'Isi data di tab Siswa mulai baris 2. Jangan mengubah judul kolom.', ''], ['Catatan', 'Maksimal 3.000 siswa per berkas.', '']]), lebar: [18, 78, 30] }
  ];
  if (k.length) lembar.push({ nama: 'Daftar Kelas', head: ['Kelas'], rows: k.map(function (x) { return [x]; }), lebar: [14] });
  Ekspor.unduh(Ekspor.buku(lembar), 'Template Impor Siswa.xlsx'); toast('Template diunduh');
};

/* ---------- Pembaca berkas ---------- */
var Baca = {
  berkas: function (f) {
    if (/\.xls$/i.test(f.name)) return Promise.reject(new Galat('BERKAS', 'Format .xls lama tidak didukung. Simpan ulang sebagai .xlsx.'));
    if (f.size > 8 * 1024 * 1024) return Promise.reject(new Galat('BERKAS', 'Berkas terlalu besar. Maksimal 8 MB.'));
    if (/\.csv$/i.test(f.name)) return f.text().then(Baca.csv);
    if (!/\.xlsx$/i.test(f.name)) return Promise.reject(new Galat('BERKAS', 'Gunakan berkas .xlsx atau .csv.'));
    return f.arrayBuffer().then(Baca.xlsx).catch(function (e) { throw e instanceof Galat ? e : new Galat('BERKAS', 'Berkas Excel tidak dapat dibaca. Simpan ulang sebagai .xlsx, dan pastikan tidak diberi kata sandi.'); });
  },
  csv: function (t) {
    t = t.replace(/^\ufeff/, ''); var b1 = t.split('\n')[0], p = b1.split(';').length > b1.split(',').length ? ';' : b1.indexOf('\t') >= 0 ? '\t' : ',';
    var o = [[]], s = '', q = false;
    for (var i = 0; i < t.length; i++) { var c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { s += '"'; i++; } else q = false; } else s += c; } else if (c === '"' && !s) q = true; else if (c === p) { o[o.length - 1].push(s); s = ''; } else if (c === '\n') { o[o.length - 1].push(s.replace(/\r$/, '')); s = ''; o.push([]); } else s += c; }
    o[o.length - 1].push(s); return o;
  },
  xlsx: function (buf) {
    var d = new DataView(buf), u = new Uint8Array(buf), n = u.length, e = n - 22, isi = {}, td = new TextDecoder();
    while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip'); var jml = d.getUint16(e + 10, true), p = d.getUint32(e + 16, true);
    for (var i = 0; i < jml; i++) { var ln = d.getUint16(p + 28, true); isi[td.decode(u.subarray(p + 46, p + 46 + ln))] = [d.getUint16(p + 10, true), d.getUint32(p + 20, true), d.getUint32(p + 42, true), d.getUint32(p + 24, true)]; p += 46 + ln + d.getUint16(p + 30, true) + d.getUint16(p + 32, true); }
    var ambil = function (nama) {
      var f = isi[nama]; if (!f) return Promise.resolve(null); if (f[3] > 60 * 1024 * 1024) throw new Galat('BERKAS', 'Isi berkas terlalu besar.');
      var a = f[2] + 30 + d.getUint16(f[2] + 26, true) + d.getUint16(f[2] + 28, true), b = u.subarray(a, a + f[1]);
      return (f[0] ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : Promise.resolve(td.decode(b))).then(function (t) { return new DOMParser().parseFromString(t, 'application/xml'); });
    };
    var T = function (x, n) { return Array.prototype.slice.call(x.getElementsByTagNameNS('*', n)); };
    return Promise.all(['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml', 'xl/styles.xml'].map(ambil)).then(function (r) {
      var sh = T(r[0], 'sheet'), s = sh.filter(function (x) { return x.getAttribute('name').trim().toLowerCase() === 'siswa'; })[0] || sh[0], rid = Array.prototype.slice.call(s.attributes).filter(function (a) { return a.localName === 'id' && a.name !== 'id'; })[0].value;
      var tj = T(r[1], 'Relationship').filter(function (x) { return x.getAttribute('Id') === rid; })[0].getAttribute('Target'), teks = function (x) { return T(x, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); };
      var str = r[2] ? T(r[2], 'si').map(teks) : [], fmt = {}, tglS = [];
      if (r[3]) { T(r[3], 'numFmt').forEach(function (x) { fmt[x.getAttribute('numFmtId')] = x.getAttribute('formatCode'); }); var cx = T(r[3], 'cellXfs')[0]; if (cx) tglS = T(cx, 'xf').map(function (x) { var id = +x.getAttribute('numFmtId'); return id >= 14 && id <= 22 || !!fmt[id] && /[dy]/i.test(fmt[id].replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')); }); }
      var geser = T(r[0], 'workbookPr')[0], d1904 = geser && /^(1|true)$/.test(geser.getAttribute('date1904')) ? 1462 : 0;
      return ambil(tj.charAt(0) === '/' ? tj.slice(1) : 'xl/' + tj).then(function (x) {
        var out = [];
        T(x, 'row').forEach(function (b, i) {
          var no = +b.getAttribute('r') || i + 1, br = []; if (no > 20000) return; while (out.length < no - 1) out.push([]);
          T(b, 'c').forEach(function (c, j) {
            var ref = /^[A-Z]+/.exec(c.getAttribute('r') || ''), k = ref ? ref[0].split('').reduce(function (a, h) { return a * 26 + h.charCodeAt(0) - 64; }, 0) - 1 : j, t = c.getAttribute('t'), v = T(c, 'v')[0]; if (k > 60) return;
            v = v ? v.textContent : ''; if (t === 's') v = str[+v] || ''; else if (t === 'inlineStr') v = teks(c); else if (t === 'e') v = '';
            else if (v && t !== 'str' && t !== 'b') { if (tglS[+c.getAttribute('s')] && +v > 366) v = new Date(Math.round((+v + d1904 - 25569) * 864e5)).toISOString().slice(0, 10); else if (/e/i.test(v)) v = Number(v).toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 0 }); }
            while (br.length < k) br.push(''); br[k] = v;
          });
          out[no - 1] = br;
        });
        return out;
      });
    });
  }
};

/* ---------- Dialog impor ---------- */
var IS = null;      // { nama, nilai, hasil, timpa }
function daftarBaris(l, judul) { return l && l.length ? (judul ? '<h3>' + judul + '</h3>' : '') + '<ul class="gg">' + l.map(function (x) { return '<li><b>Baris ' + x[0] + '</b> ' + E(x[1]) + (x[1] ? ': ' : '') + E(x[2]) + '</li>'; }).join('') + '</ul>' : ''; }
Aksi.imporSiswa = function () { IS = null; Data.ambil(['kelas', 'siswa'].filter(function (k) { return !Data.c[k]; }), true).catch(function () { }); dialogImpor(); };
function dialogImpor() {
  var h = IS && IS.hasil, d;
  if (!h) {
    d = buka(kepalaDialog('Impor Siswa', 'Masukkan banyak siswa sekaligus lewat template Excel.') + '<div class="di"><div class="lk"><div><i>1</i><div><b>Unduh template</b><p>Berisi kolom yang sudah disiapkan, pilihan kelas, dan tab petunjuk.</p><button class="tb" data-a="templateSiswa">' + ik('excel', 'ij') + 'Unduh Template Excel</button></div></div><div><i>2</i><div><b>Isi lalu unggah</b><p>Isi tab Siswa mulai baris 2, simpan, lalu unggah di sini. Belum ada yang disimpan sebelum Anda menekan Impor.</p><label class="jt" id="jtI"><input type="file" id="fI" accept=".xlsx,.csv">' + ik('unggah') + '<b>Pilih atau seret berkas</b><span>.xlsx atau .csv, maksimal 3.000 siswa</span></label></div></div></div></div>');
    $('#fI', d).addEventListener('change', function () { periksaBerkas(this.files[0]); });
    var j = $('#jtI', d); ['dragover', 'dragleave', 'drop'].forEach(function (ev) { j.addEventListener(ev, function (e) { e.preventDefault(); j.classList.toggle('atas2', ev === 'dragover'); if (ev === 'drop') periksaBerkas(e.dataTransfer.files[0]); }); });
    return;
  }
  var K = function (n, t, w) { return '<div><b>' + angka(n) + '</b><span class="chip ' + w + '">' + t + '</span></div>'; }, jml = h.baru + h.ubah, ada = h.ubah + h.sama;
  d = buka(kepalaDialog('Hasil pemeriksaan', IS.nama) + '<div class="di"><div class="rk">' + K(h.baru, 'Siswa baru', 'hijau') + K(h.ubah, 'Diperbarui', 'ungu') + K(h.sama, 'Tidak berubah', 'abu') + K(h.jumlah_tolak, 'Dilewati', 'merah') + '</div>' +
    (h.daftar_kelas_baru.length ? '<div class="awas">' + ik('awas') + '<span>Kelas baru yang akan dibuat: <b>' + E(h.daftar_kelas_baru.join(', ')) + '</b>. Pastikan bukan salah ketik.</span></div>' : '') +
    (ada || IS.timpa ? '<label class="cb"><input type="checkbox" id="tmp"' + (IS.timpa ? ' checked' : '') + '><span>Timpa identitas siswa yang sudah terdaftar dengan isi berkas<small>Bila tidak dicentang, hanya isian yang masih kosong yang dilengkapi. Kelas tidak pernah ditimpa, gunakan Reposisi Siswa.</small></span></label>' : '') +
    daftarBaris(h.tolak, 'Dilewati, perbaiki di berkas lalu unggah lagi') + daftarBaris(h.catat, 'Perlu diketahui') +
    '</div><footer class="df"><button class="tb" data-a="imporUlang">Ganti berkas</button><button class="tb utama" data-a="imporJalan"' + (jml ? '' : ' disabled') + '>' + ik('unggah') + (jml ? 'Impor ' + angka(jml) + ' siswa' : 'Tidak ada yang diimpor') + '</button></footer>');
  var t = $('#tmp', d); if (t) t.addEventListener('change', function () { IS.timpa = t.checked; $('[data-a=imporJalan]', d).disabled = t.disabled = true; pindaiSiswa(); });
}
Aksi.imporUlang = function () { IS = null; dialogImpor(); };
function periksaBerkas(f) {
  if (!f) return; toast('Membaca ' + f.name + '…', 'proses');
  Baca.berkas(f).then(function (v) {
    while (v.length && !v[v.length - 1].join('').trim()) v.pop();
    if (v.length < 2) throw new Galat('BERKAS', 'Berkas belum berisi data siswa. Isi tab Siswa mulai baris 2.');
    if (v.length > 3010) throw new Galat('BERKAS', 'Maksimal 3.000 siswa per berkas. Bagi menjadi beberapa berkas.');
    IS = { nama: f.name, nilai: v, timpa: false }; return pindaiSiswa();
  }).catch(function (e) { gagal(e); var i = $('#fI'); if (i) i.value = ''; });
}
function pindaiSiswa() {
  var s = IS; toast('Memeriksa ' + angka(s.nilai.length - 1) + ' baris…', 'proses');
  return API.tulis('siswa.impor', { nilai: s.nilai, pindai: true, timpa: s.timpa }, { diam: true, batasMs: 180000 }).then(function (x) { if (s !== IS || !$('#lapis dialog')) return; s.hasil = x.data; dialogImpor(); toast('Pemeriksaan selesai'); }, function (e) { gagal(e); if (s === IS && s.hasil && $('#lapis dialog')) { s.timpa = !s.timpa; dialogImpor(); } });
}
Aksi.imporJalan = function (b) {
  var s = IS, d = $('#lapis dialog'); d.dataset.kunci = '1'; $$('button,input', d).forEach(function (x) { x.disabled = true; }); b.classList.add('sibuk'); toast('Mengimpor siswa…', 'proses');
  API.tulis('siswa.impor', { nilai: s.nilai, timpa: s.timpa }, { diam: true, batasMs: 300000 }).then(function (x) {
    IS = null; Data.setelahTulis(x, []);
    return Data.segarkan(true).then(function () { tutupLapis(true); HST.siswa = { q: '', unit: '', kelas: '', status: '', hal: 1 }; Router.tertunda = false; if (Router.kini.id === 'siswa') Router.gambar(false); toast(angka(x.data.baru) + ' siswa baru, ' + angka(x.data.ubah) + ' diperbarui'); });
  }, function (e) { gagal(e); if (Sesi.boot) { dialogImpor(); Data.segarkan(true); } });
};
