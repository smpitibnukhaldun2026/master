/* tema.js — dipasang sebelum halaman digambar supaya tidak berkedip */
(function () { var t = ''; try { t = localStorage.getItem('mds_tema') || ''; } catch (e) { } document.documentElement.setAttribute('data-theme', t === 'gelap' ? 'dark' : 'light'); })();
