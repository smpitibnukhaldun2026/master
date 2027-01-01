/* ekspor.js — membuat berkas .xlsx dan .pdf langsung di browser, tanpa pustaka luar dan tanpa menunggu server. */
var Ekspor = (function () {
  var enc = new TextEncoder(), T = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  function crc(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(berkas) {
    var bagian = [], pusat = [], pos = 0;
    var u = function (n, v) { var a = new Uint8Array(n); for (var i = 0; i < n; i++) a[i] = v >>> (8 * i) & 255; return a; };
    berkas.forEach(function (f) {
      var nm = enc.encode(f[0]), d = typeof f[1] === 'string' ? enc.encode(f[1]) : f[1], inti = [u(2, 20), u(2, 0x800), u(2, 0), u(2, 0), u(2, 0x5A21), u(4, crc(d)), u(4, d.length), u(4, d.length), u(2, nm.length), u(2, 0)];
      var kepala = [u(4, 0x04034b50)].concat(inti, [nm, d]);
      pusat.push([u(4, 0x02014b50), u(2, 20)].concat(inti, [u(2, 0), u(2, 0), u(2, 0), u(4, 0), u(4, pos), nm]));
      kepala.forEach(function (x) { bagian.push(x); pos += x.length; });
    });
    var awal = pos; pusat.forEach(function (p) { p.forEach(function (x) { bagian.push(x); pos += x.length; }); });
    [u(4, 0x06054b50), u(2, 0), u(2, 0), u(2, berkas.length), u(2, berkas.length), u(4, pos - awal), u(4, awal), u(2, 0)].forEach(function (x) { bagian.push(x); });
    return bagian;
  }
  function X(v) { return E(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''); }
  function huruf(i) { var s = ''; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; }
  /* lembar: [{nama, head, rows, lebar?, pilihan?: [{kolom, daftar|rumus}], saring?}] — semua sel berformat teks supaya angka 0 di depan tidak hilang */
  function buku(lembar) {
    var P = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/', R = M + 'officeDocument/2006/relationships', SS = M + 'spreadsheetml/2006/main', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    var isi = lembar.map(function (L) {
      var lebar = L.lebar || L.head.map(function (h, i) { return Math.min(45, Math.max(h.length, L.rows.slice(0, 300).reduce(function (m, r) { return Math.max(m, String(r[i]).length); }, 0)) + 3); });
      var brs = function (r, n, s) { return '<row r="' + n + '">' + r.map(function (v, i) { if (typeof v === 'number') return '<c r="' + huruf(i) + n + '" s="2"><v>' + v + '</v></c>'; return '<c r="' + huruf(i) + n + '" t="inlineStr" s="' + s + '"><is><t xml:space="preserve">' + X(v) + '</t></is></c>'; }).join('') + '</row>'; };
      var akhir = huruf(L.head.length - 1) + (L.rows.length + 1), pl = L.pilihan || [];
      return P + '<worksheet xmlns="' + SS + '"><dimension ref="A1:' + akhir + '"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + lebar.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" style="0" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + brs(L.head, 1, 1) + L.rows.map(function (r, i) { return brs(r, i + 2, 0); }).join('') + '</sheetData>' + (L.saring ? '<autoFilter ref="A1:' + akhir + '"/>' : '') +
        (pl.length ? '<dataValidations count="' + pl.length + '">' + pl.map(function (x) { return '<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorStyle="' + (x.rumus ? 'warning' : 'stop') + '" errorTitle="Periksa isian" error="' + X(x.pesan) + '" sqref="' + huruf(x.kolom) + '2:' + huruf(x.kolom) + '3001"><formula1>' + X(x.rumus || '"' + x.daftar.join(',') + '"') + '</formula1></dataValidation>'; }).join('') + '</dataValidations>' : '') + '</worksheet>';
    });
    return new Blob(zip([
      ['[Content_Types].xml', P + '<Types xmlns="' + M + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + T + 'sheet.main+xml"/>' + isi.map(function (x, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + T + 'worksheet+xml"/>'; }).join('') + '<Override PartName="/xl/styles.xml" ContentType="' + T + 'styles+xml"/></Types>'],
      ['_rels/.rels', P + '<Relationships xmlns="' + M + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', P + '<workbook xmlns="' + SS + '" xmlns:r="' + R + '"><sheets>' + lembar.map(function (L, i) { return '<sheet name="' + X(L.nama) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', P + '<Relationships xmlns="' + M + 'package/2006/relationships">' + isi.map(function (x, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (isi.length + 1) + '" Type="' + R + '/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', P + '<styleSheet xmlns="' + SS + '"><numFmts count="1"><numFmt numFmtId="164" formatCode="@"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']
    ].concat(isi.map(function (x, i) { return ['xl/worksheets/sheet' + (i + 1) + '.xml', x]; }))), { type: T + 'sheet' });
  }
  function xlsx(nama, head, rows) { return buku([{ nama: nama, head: head, rows: rows, saring: true }]); }
  /* PDF A4 mendatar, font Helvetica bawaan */
  var W = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
  function latin(s) { return String(s).replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/•/g, '-').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?'); }
  function lbr(s, z) { var t = 0; for (var i = 0; i < s.length; i++) t += W[s.charCodeAt(i) - 32]; return t * z / 1000; }
  function pas(s, l, z) { s = latin(s); if (lbr(s, z) <= l) return s; while (s && lbr(s + '...', z) > l) s = s.slice(0, -1); return s + '...'; }
  function pdf(judul, sub, head, rows) {
    var LB = 842, TG = 595, mg = 36, z = 8, tb = 17, lebar = LB - mg * 2;
    var bobot = head.map(function (h, i) { return Math.min(170, Math.max(lbr(latin(h), z) * 1.12, rows.slice(0, 400).reduce(function (m, r) { return Math.max(m, lbr(latin(r[i]), z)); }, 0)) + 10); });
    var jml = bobot.reduce(function (a, b) { return a + b; }, 0), kl = bobot.map(function (b) { return b * lebar / jml; });
    var teks = function (x, y, s, z, f, w) { return 'BT /' + f + ' ' + z + ' Tf ' + w + ' rg ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' Td (' + s.replace(/([\\()])/g, '\\$1') + ') Tj ET\n'; };
    var hal = [], i = 0;
    do {
      var y = TG - mg, s = '';
      if (!hal.length) { s += teks(mg, y - 14, pas(judul, lebar, 16), 16, 'B', '.12 .23 .54') + teks(mg, y - 30, pas(sub, lebar, 9), 9, 'F', '.42 .45 .5'); y -= 44; }
      s += '.12 .23 .54 rg ' + mg + ' ' + (y - tb) + ' ' + lebar + ' ' + tb + ' re f\n';
      var x = mg; head.forEach(function (h, j) { s += teks(x + 5, y - 11.5, pas(h, kl[j] - 8, z), z, 'B', '1 1 1'); x += kl[j]; }); y -= tb;
      while (i < rows.length && y - tb > mg + 12) {
        if (i % 2) s += '.955 .968 .99 rg ' + mg + ' ' + (y - tb).toFixed(1) + ' ' + lebar + ' ' + tb + ' re f\n';
        x = mg; rows[i].forEach(function (v, j) { s += teks(x + 5, y - 11.5, pas(v, kl[j] - 8, z), z, 'F', '.12 .16 .22'); x += kl[j]; }); y -= tb; i++;
      }
      hal.push(s);
    } while (i < rows.length);
    var ob = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[' + hal.map(function (h, i) { return (5 + i * 2) + ' 0 R'; }).join(' ') + ']/Count ' + hal.length + '>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'];
    hal.forEach(function (s, i) {
      s += teks(mg, 22, 'Master Data Sekolah', 8, 'F', '.42 .45 .5') + teks(LB - mg - 90, 22, 'Halaman ' + (i + 1) + ' dari ' + hal.length, 8, 'F', '.42 .45 .5');
      ob.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + LB + ' ' + TG + ']/Resources<</Font<</F 3 0 R/B 4 0 R>>>>/Contents ' + (6 + i * 2) + ' 0 R>>', '<</Length ' + s.length + '>>stream\n' + s + 'endstream');
    });
    var out = ['%PDF-1.4\n'], pos = out[0].length, off = [];
    ob.forEach(function (o, i) { var t = (i + 1) + ' 0 obj' + o + '\nendobj\n'; off.push(pos); pos += t.length; out.push(t); });
    out.push('xref\n0 ' + (ob.length + 1) + '\n0000000000 65535 f \n' + off.map(function (o) { return ('0000000000' + o).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer<</Size ' + (ob.length + 1) + '/Root 1 0 R>>\nstartxref\n' + pos + '\n%%EOF');
    return new Blob(out, { type: 'application/pdf' });
  }
  function unduh(blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 30000); }
  return { zip: function (l) { return new Blob(zip(l), { type: 'application/zip' }); }, xlsx: xlsx, buku: buku, pdf: pdf, unduh: unduh };
})();
