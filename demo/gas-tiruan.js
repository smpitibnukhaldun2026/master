/* gas-tiruan.js — tiruan layanan Google Apps Script di memori.
   Dipakai mode demo (GAS_URL kosong) dan pengujian di Node. Tidak dimuat saat aplikasi tersambung ke backend. */
(function (G) {
  'use strict';
  /* SHA-256 & HMAC sinkron */
  var K = [], H0 = []; (function () { var n = 2, i = 0, p; while (i < 64) { p = true; for (var j = 2; j * j <= n; j++) if (n % j === 0) { p = false; break; } if (p) { if (i < 8) H0[i] = (Math.sqrt(n) % 1 * 4294967296) | 0; K[i++] = (Math.cbrt(n) % 1 * 4294967296) | 0; } n++; } })();
  function sha(b) {
    var l = b.length, n = ((l + 8 >> 6) + 1) * 64, m = new Uint8Array(n), h = H0.slice(), w = new Int32Array(64); m.set(b); m[l] = 128;
    new DataView(m.buffer).setUint32(n - 4, l * 8); new DataView(m.buffer).setUint32(n - 8, Math.floor(l / 536870912));
    var dv = new DataView(m.buffer), r = function (x, c) { return x >>> c | x << 32 - c; };
    for (var o = 0; o < n; o += 64) {
      for (var i = 0; i < 64; i++) w[i] = i < 16 ? dv.getInt32(o + i * 4) : (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ w[i - 2] >>> 10)) | 0;
      var a = h.slice();
      for (i = 0; i < 64; i++) {
        var t1 = (a[7] + (r(a[4], 6) ^ r(a[4], 11) ^ r(a[4], 25)) + (a[4] & a[5] ^ ~a[4] & a[6]) + K[i] + w[i]) | 0, t2 = ((r(a[0], 2) ^ r(a[0], 13) ^ r(a[0], 22)) + (a[0] & a[1] ^ a[0] & a[2] ^ a[1] & a[2])) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) h[i] = (h[i] + a[i]) | 0;
    }
    var out = new Uint8Array(32); h.forEach(function (x, i) { new DataView(out.buffer).setInt32(i * 4, x); }); return out;
  }
  function utf(s) { return typeof s === 'string' ? new TextEncoder().encode(s) : Uint8Array.from(s, function (x) { return x & 255; }); }
  function gab(a, b) { var o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }
  function hmac(m, k) { k = utf(k); if (k.length > 64) k = sha(k); var i = new Uint8Array(64).fill(54), o = new Uint8Array(64).fill(92); k.forEach(function (x, j) { i[j] ^= x; o[j] ^= x; }); return sha(gab(o, sha(gab(i, utf(m))))); }
  function tanda(u) { return Array.from(u, function (x) { return x > 127 ? x - 256 : x; }); }
  function b64(d) { var u = utf(d), s = ''; for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
  function ub64(s) { var b = atob(s), a = new Array(b.length); for (var i = 0; i < b.length; i++) { var c = b.charCodeAt(i); a[i] = c > 127 ? c - 256 : c; } return a; }
  function uuid() { var u = crypto.getRandomValues(new Uint8Array(16)), s = Array.from(u, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); return s.slice(0, 8) + '-' + s.slice(8, 12) + '-4' + s.slice(13, 16) + '-a' + s.slice(17, 20) + '-' + s.slice(20); }
  function blob(d, tipe, nama) { return { getBytes: function () { return typeof d === 'string' ? tanda(utf(d)) : d; }, getDataAsString: function () { return typeof d === 'string' ? d : new TextDecoder().decode(utf(d)); }, getContentType: function () { return tipe; }, nama: nama, _d: d }; }
  G.Utilities = {
    DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, getUuid: uuid, newBlob: blob,
    computeDigest: function (a, s) { return tanda(sha(utf(s))); }, computeHmacSha256Signature: function (m, k) { return tanda(hmac(m, k)); },
    base64Encode: b64, base64Decode: ub64, base64EncodeWebSafe: function (d) { return b64(d).replace(/\+/g, '-').replace(/\//g, '_'); }, base64DecodeWebSafe: function (s) { return ub64(s.replace(/-/g, '+').replace(/_/g, '/')); },
    gzip: function (b) { return b; }, ungzip: function (b) { return b; },
    formatDate: function (d, z, f) { var t = new Date(d.getTime() + 7 * 3600e3).toISOString(); return f.replace('yyyy', t.slice(0, 4)).replace('MM', t.slice(5, 7)).replace('dd', t.slice(8, 10)).replace('HH', t.slice(11, 13)).replace('mm', t.slice(14, 16)).replace('ss', t.slice(17, 19)); }
  };
  /* Penyimpanan */
  var S = G.__tiruan = { props: {}, cache: {}, buku: {}, berkas: {}, baca: 0, tulis: 0, simpan: function () { }, id: 0 };
  var P = { getProperties: function () { return Object.assign({}, S.props); }, getProperty: function (k) { return S.props[k] || null; }, setProperties: function (o) { Object.keys(o).forEach(function (k) { S.props[k] = String(o[k]); }); S.simpan(); }, setProperty: function (k, v) { S.props[k] = String(v); S.simpan(); }, deleteProperty: function (k) { delete S.props[k]; S.simpan(); } };
  G.PropertiesService = { getScriptProperties: function () { return P; } };
  var C = {
    get: function (k) { var x = S.cache[k]; return x && x[1] > Date.now() ? x[0] : null; }, getAll: function (a) { var o = {}; a.forEach(function (k) { var v = C.get(k); if (v != null) o[k] = v; }); return o; },
    put: function (k, v, t) { if (String(v).length > 102400) throw new Error('Argument too large: value'); if (t > 21600) throw new Error('ttl'); S.cache[k] = [String(v), Date.now() + t * 1000]; }, putAll: function (o, t) { Object.keys(o).forEach(function (k) { C.put(k, o[k], t); }); }, remove: function (k) { delete S.cache[k]; }
  };
  G.CacheService = { getScriptCache: function () { return C; } };
  var terkunci = false;
  G.LockService = { getScriptLock: function () { var punya = false; return { tryLock: function () { if (terkunci) return false; return terkunci = punya = true; }, releaseLock: function () { if (punya) terkunci = punya = false; } }; } };
  function lembar(b, nama) {
    var d = b.tab[nama];
    var sh = {
      getName: function () { return nama; }, getLastRow: function () { return d.isi.length; }, getLastColumn: function () { return d.isi[0] ? d.isi[0].length : 0; }, getMaxRows: function () { return d.maks; },
      insertRowsAfter: function (a, n) { d.maks += n; }, setFrozenRows: function () { },
      getDataRange: function () { return sh.getRange(1, 1, Math.max(1, d.isi.length), Math.max(1, d.isi[0] ? d.isi[0].length : 1)); },
      getRange: function (r, c, nr, nc) {
        nr = nr || 1; nc = nc || 1; if (r + nr - 1 > d.maks) throw new Error('Rentang di luar lembar');
        var g = {
          getSheet: function () { return sh; }, getRow: function () { return r; }, getColumn: function () { return c; }, getLastRow: function () { return r + nr - 1; }, getLastColumn: function () { return c + nc - 1; },
          getValues: function () { S.baca++; var o = []; for (var i = 0; i < nr; i++) { var b = d.isi[r - 1 + i] || [], x = []; for (var j = 0; j < nc; j++) x.push(b[c - 1 + j] === undefined ? '' : b[c - 1 + j]); o.push(x); } return o; },
          setValues: function (v) { S.tulis++; b.t = Date.now(); if (v.length !== nr || v.some(function (x) { return x.length !== nc; })) throw new Error('Ukuran data tidak cocok dengan rentang'); v.forEach(function (x, i) { while (d.isi.length < r + i) d.isi.push([]); x.forEach(function (y, j) { if (y === undefined) throw new Error('undefined'); d.isi[r - 1 + i][c - 1 + j] = y; }); }); S.simpan(); return g; }
        };
        g.clearContent = function () { b.t = Date.now(); for (var i = 0; i < nr; i++) for (var j = 0; j < nc; j++) if (d.isi[r - 1 + i]) d.isi[r - 1 + i][c - 1 + j] = ''; while (d.isi.length > 1 && d.isi[d.isi.length - 1].every(function (x) { return x === '' || x === undefined; })) d.isi.pop(); S.simpan(); return g; };
        ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor'].forEach(function (k) { g[k] = function () { return g; }; });
        return g;
      }
    };
    return sh;
  }
  function buku(id) {
    var b = S.buku[id]; if (!b) throw new Error('Spreadsheet tidak ada');
    return { getId: function () { return id; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + id; }, getSheets: function () { return Object.keys(b.tab).map(function (n) { return lembar(b, n); }); }, getSheetByName: function (n) { return b.tab[n] ? lembar(b, n) : null; }, insertSheet: function (n) { b.tab[n] = { isi: [], maks: 1000 }; return lembar(b, n); }, deleteSheet: function (s) { delete b.tab[s.getName()]; } };
  }
  function idAcak() { return 'demo' + uuid().replace(/-/g, ''); }
  G.SpreadsheetApp = { openById: buku, create: function () { var id = idAcak(); S.buku[id] = { tab: { Sheet1: { isi: [], maks: 1000 } } }; return buku(id); }, flush: function () { } };
  var bagi = function (o, id) { o.getSharingAccess = function () { return (S.akses || {})[id] || 'PRIVATE'; }; o.getEditors = function () { return ((S.editor || {})[id] || []).map(function (e) { return { getEmail: function () { return e; } }; }); }; o.getViewers = function () { return []; }; return o; };
  function map(id) { return bagi({ getId: function () { return id; }, createFolder: function () { return map(idAcak()); }, createFile: function (b) { var f = idAcak(); S.berkas[f] = b; return berkas(f); } }, id); }
  function berkas(f) { return bagi({ getId: function () { return f; }, moveTo: function () { }, getBlob: function () { if (!S.berkas[f]) throw new Error('hilang'); return S.berkas[f]; }, setTrashed: function () { delete S.berkas[f]; delete S.buku[f]; }, getLastUpdated: function () { return new Date(S.buku[f].t || 0); }, makeCopy: function (n) { if (S.galatSalin) throw new Error('Drive sibuk'); var k = idAcak(); S.buku[k] = JSON.parse(JSON.stringify(S.buku[f])); S.buku[k].nama = n; S.simpan(); return berkas(k); } }, f); }
  G.DriveApp = { createFolder: function () { return map(idAcak()); }, getFolderById: map, getFileById: berkas };
  G.Session = { getEffectiveUser: function () { return { getEmail: function () { return 'admin@contoh.sch.id'; } }; } };
  var pem = function () { var o = {}; ['timeBased', 'everyMinutes', 'forSpreadsheet', 'onEdit', 'onChange', 'everyDays', 'atHour', 'create'].forEach(function (k) { o[k] = function () { return o; }; }); return o; };
  G.ScriptApp = { getProjectTriggers: function () { return []; }, newTrigger: pem, deleteTrigger: function () { } };
  G.ContentService = { MimeType: { JSON: 1 }, createTextOutput: function (s) { return { setMimeType: function () { return this; }, getContent: function () { return s; } }; } };
  G.UrlFetchApp = { fetch: function (u) { return S.fetch ? S.fetch(u) : { getResponseCode: function () { return 400; }, getContentText: function () { return '{}'; } }; } };
})(typeof window !== 'undefined' ? window : globalThis);
