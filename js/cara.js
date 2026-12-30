/* cara.js — panduan menghubungkan aplikasi konsumen, beserta kode siap tempel. */
function kodeKonsumen(ambil) {
  return `/* Penghubung ke Master Data Sekolah. Tidak perlu diedit.
   Isi dulu Properti skrip: URL_MASTER dan KUNCI_MASTER. */
var MASTER_DATA = ${JSON.stringify(ambil).replace(/"/g, "'").replace(/,/g, ', ')};   // data yang diambil

/* JALANKAN INI untuk mengambil data */
function sinkronMaster() {
  var kunci = LockService.getScriptLock();
  if (!kunci.tryLock(5000)) return;
  try { MASTER_DATA.forEach(masterAmbil_); } finally { kunci.releaseLock(); }
}

/* JALANKAN SEKALI supaya sinkron otomatis setiap hari sekitar jam 5 pagi */
function pasangJadwalHarian() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sinkronMaster') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sinkronMaster').timeBased().everyDays(1).atHour(5).create();
  console.log('Jadwal harian terpasang');
}

/* Jalankan bila kolom yang diizinkan berubah, atau ingin mengambil semua dari awal */
function sinkronUlangSemua() {
  var P = PropertiesService.getScriptProperties();
  MASTER_DATA.forEach(function (aksi) { P.deleteProperty('TERAKHIR_' + aksi); });
  sinkronMaster();
}

function masterAmbil_(aksi) {
  var P = PropertiesService.getScriptProperties(), url = P.getProperty('URL_MASTER'), key = P.getProperty('KUNCI_MASTER');
  if (!url || !key) throw new Error('Isi dulu URL_MASTER dan KUNCI_MASTER di Setelan proyek > Properti skrip.');
  var hal = 1, total = 1, waktu = '', data = [];
  do {
    var r = JSON.parse(UrlFetchApp.fetch(url + '?aksi=' + aksi + '&halaman=' + hal
      + '&kunci=' + encodeURIComponent(key)
      + '&updated_since=' + encodeURIComponent(P.getProperty('TERAKHIR_' + aksi) || '')).getContentText());
    if (r.status !== 'ok') throw new Error('Master Data: ' + r.pesan);
    if (hal === 1) waktu = r.server_time;
    data = data.concat(r.data); total = r.total_halaman; hal++;
  } while (hal <= total);
  if (data.length) masterSimpan_('Master_' + aksi, data);
  P.setProperty('TERAKHIR_' + aksi, waktu);
  console.log(aksi + ': ' + data.length + ' data diterima');
}

/* Data dengan ID yang sama ditimpa, ID baru ditambahkan */
function masterSimpan_(tab, data) {
  var id = PropertiesService.getScriptProperties().getProperty('ID_SPREADSHEET');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Isi ID_SPREADSHEET di Properti skrip dengan ID spreadsheet tujuan.');
  var sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
  var isi = sh.getLastRow() ? sh.getDataRange().getValues() : [[]], judul = isi[0].map(String), posisi = {};
  Object.keys(data[0]).forEach(function (k) { if (judul.indexOf(k) < 0) judul.push(k); });
  var kolomId = judul.indexOf(Object.keys(data[0])[0]);
  isi[0] = judul;
  for (var i = 1; i < isi.length; i++) posisi[isi[i][kolomId]] = i;
  data.forEach(function (d) {
    var n = posisi[d[judul[kolomId]]];
    if (n === undefined) { n = isi.length; isi.push([]); posisi[d[judul[kolomId]]] = n; }
    judul.forEach(function (k, j) { if (d[k] !== undefined) isi[n][j] = d[k]; });
  });
  isi = isi.map(function (b) { return judul.map(function (k, j) { return b[j] === undefined ? '' : b[j]; }); });
  if (isi.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), isi.length - sh.getMaxRows());
  sh.getRange(1, 1, isi.length, judul.length).setNumberFormat('@').setValues(isi);
}
`;
}
var KODE_LARAVEL = `// .env:  MASTER_URL="URL /exec"   MASTER_KEY="kunci API"
// config/services.php:
//   'master' => ['url' => env('MASTER_URL'), 'key' => env('MASTER_KEY')],
use Illuminate\\Support\\Facades\\{Cache, DB, Http};

$hal = 1; $waktu = null;
do {
    $r = Http::timeout(60)->get(config('services.master.url'), [
        'aksi' => 'siswa', 'kunci' => config('services.master.key'),
        'halaman' => $hal, 'updated_since' => Cache::get('master_siswa', ''),
    ])->json();
    if (($r['status'] ?? '') !== 'ok') throw new RuntimeException($r['pesan'] ?? 'Master Data tidak menjawab');
    $waktu ??= $r['server_time'];          // pakai waktu dari halaman pertama
    foreach ($r['data'] as $s) {           // ID sama ditimpa, ID baru ditambahkan
        DB::table('siswa')->updateOrInsert(['id_siswa' => $s['ID_Siswa']],
            ['nama' => $s['Nama_Lengkap'], 'kelas' => $s['Kelas']]);
    }
} while (++$hal <= $r['total_halaman']);
Cache::forever('master_siswa', $waktu);`;

/* k: kunci API yang baru dibuat; hanya ada di memori selama jendela ini terbuka */
Aksi.appCara = function (b, e, k) {
  var url = GAS || 'https://script.google.com/macros/s/ID_ANDA/exec', app = Data.c.app ? Data.c.app.d : [], jenis = 'gas', pilih = ['siswa'];
  var S = function (n, j, isi) { return '<div><i>' + n + '</i><div><b>' + j + '</b>' + isi + '</div></div>'; };
  var salin = function (id, t) { return '<div class="kode"><code id="' + id + '">' + E(t) + '</code><button class="tb kc" data-a="salinDari" data-dari="' + id + '">' + ik('salin') + 'Salin</button></div>'; };
  var d = buka(kepalaDialog('Cara menghubungkan aplikasi', 'Sekali pasang, lalu data mengalir otomatis setiap hari.') + '<div class="di" id="caraI"></div>', 'lebar');
  var gambar = function () {
    var kunci = S(1, 'Siapkan kunci API', k ? '<p>Kunci untuk aplikasi ini sudah dibuat. Salin sekarang karena tidak akan ditampilkan lagi.</p>' + salin('cK', k) : '<p>Klik <b>Tambah Aplikasi</b>, beri nama, pilih kolom yang dibutuhkan, lalu salin kuncinya.' + (app.length ? ' Kunci lama hilang? Pakai <b>Rotasi Kunci</b>.' : '') + '</p>');
    var alamat = (GAS ? '' : '<p class="ket">' + ik('info') + '<span>Ini mode demo, jadi alamatnya hanya contoh. Di aplikasi yang sudah terpasang, alamat asli Anda muncul otomatis di sini.</span></p>');
    var langkah = jenis === 'gas' ?
      kunci +
      S(2, 'Tempel kode di aplikasi tujuan', '<p>Buka spreadsheet aplikasi yang akan <b>menerima</b> data (misalnya Absensi) → <b>Ekstensi</b> → <b>Apps Script</b>. Klik <b>+</b> → <b>Skrip</b>, beri nama <code>Master</code>, hapus isinya, lalu tempel kode ini.</p><div class="cks">' + [['siswa', 'Siswa'], ['pegawai', 'Pegawai'], ['riwayat_kelas', 'Riwayat kelas']].map(function (x) { return '<label><input type="checkbox" name="amb" value="' + x[0] + '"' + (pilih.indexOf(x[0]) >= 0 ? ' checked' : '') + '>' + x[1] + '</label>'; }).join('') + '</div><pre id="cG">' + E(kodeKonsumen(pilih)) + '</pre><button class="tb utama" data-a="salinDari" data-dari="cG">' + ik('salin') + 'Salin Kode</button>') +
      S(3, 'Isi alamat dan kunci', '<p>Masih di Apps Script itu: ikon roda gigi <b>Setelan proyek</b> → paling bawah <b>Properti skrip</b> → <b>Tambahkan properti skrip</b>. Buat dua baris ini, lalu <b>Simpan</b>.</p><div class="pr"><span>Properti</span><code>URL_MASTER</code><span>Nilai</span>' + salin('cU', url) + '</div><div class="pr"><span>Properti</span><code>KUNCI_MASTER</code><span>Nilai</span><div>Kunci API dari langkah 1</div></div>' + alamat) +
      S(4, 'Jalankan dan periksa', '<p>Kembali ke editor, pilih fungsi <code>sinkronMaster</code> di samping tombol <b>Jalankan</b>, lalu klik <b>Jalankan</b> dan beri izin. Buka spreadsheetnya: akan muncul tab baru <code>Master_siswa</code> berisi data.</p>') +
      S(5, 'Jadwalkan otomatis', '<p>Pilih fungsi <code>pasangJadwalHarian</code>, klik <b>Jalankan</b> sekali. Setelah itu data diperbarui sendiri setiap pagi.</p>')
      : kunci +
      S(2, 'Simpan alamat dan kunci di server', '<p>Simpan di berkas <code>.env</code> atau setelan server, jangan di kode yang tampil di browser.</p>' + salin('cU', url) + alamat) +
      S(3, 'Panggil dengan metode GET', '<table class="pm"><tr><td><code>aksi</code></td><td><code>siswa</code>, <code>pegawai</code>, <code>kelas</code>, <code>mapel</code>, <code>mengajar</code>, <code>jadwal</code>, atau <code>riwayat_kelas</code>. Kelas, mengajar, dan jadwal berisi tahun ajaran berjalan dan selalu dikirim utuh.</td></tr><tr><td><code>kunci</code></td><td>Kunci API</td></tr><tr><td><code>updated_since</code></td><td>Kosongkan saat pertama. Berikutnya isi dengan <code>server_time</code> dari pengambilan sebelumnya, agar hanya perubahan yang dikirim.</td></tr><tr><td><code>halaman</code></td><td>Mulai 1, ulangi sampai <code>total_halaman</code></td></tr></table>') +
      S(4, 'Contoh untuk Laravel', '<p>Sesuaikan nama tabel dan kolom dengan database Anda, lalu jalankan lewat scheduler harian.</p><pre id="cL">' + E(KODE_LARAVEL) + '</pre><button class="tb utama" data-a="salinDari" data-dari="cL">' + ik('salin') + 'Salin Kode</button>');
    $('#caraI', d).innerHTML = '<p>Aplikasi lain <b>mengambil</b> data dari sini memakai kunci API. Aplikasi itu hanya bisa membaca, tidak bisa mengubah apa pun.</p><div class="seg"><button aria-pressed="' + (jenis === 'gas') + '" data-j="gas">Google Apps Script</button><button aria-pressed="' + (jenis !== 'gas') + '" data-j="lain">Laravel / lainnya</button></div><div class="lk">' + langkah + '</div>' +
      '<details class="mslh"><summary>Muncul pesan galat?</summary><table class="pm"><tr><td>Kunci API tidak valid</td><td>Kunci salah salin atau sudah dirotasi. Isi ulang kuncinya.</td></tr><tr><td>Sedang dinonaktifkan</td><td>Aktifkan aplikasinya di halaman ini.</td></tr><tr><td>Tidak diizinkan membaca tabel</td><td>Klik <b>Kolom</b> pada aplikasi itu, lalu centang kolom tabel tersebut.</td></tr><tr><td>Kolom baru tidak muncul</td><td>Jalankan <code>sinkronUlangSemua</code>, atau kosongkan <code>updated_since</code> sekali.</td></tr></table></details>';
  };
  d.addEventListener('click', function (e) { var t = e.target.closest('[data-j]'); if (t) { jenis = t.dataset.j; gambar(); } });
  d.addEventListener('change', function (e) { if (e.target.name !== 'amb') return; var p = $$('[name=amb]:checked', d).map(function (x) { return x.value; }); if (!p.length) { e.target.checked = true; return toast('Pilih minimal satu data.', 'galat'); } pilih = p; $('#cG', d).textContent = kodeKonsumen(p); });
  gambar();
};
Aksi.salinDari = function (b) { salinTeks($('#' + b.dataset.dari).textContent); };
