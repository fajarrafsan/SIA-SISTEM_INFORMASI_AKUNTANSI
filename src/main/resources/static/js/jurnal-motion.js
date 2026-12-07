/**
 * Pencarian dan animasi halaman arsip dan laporan.
 */

(function () {
    'use strict';

    var GERAK = document.querySelectorAll('[data-gerak]');

    function bersihkan() {
        document.documentElement.classList.remove('js-motion');
        GERAK.forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; });
    }

    /* ------------------------------------------- pencarian periode pembukuan */

    function siapkanInteraksiJurnal() {
        // Pencarian arsip periode (fragments/periode-picker)
        document.querySelectorAll('[data-cari-periode]').forEach(function (input) {
            var kartu = input.closest('.periode-archive-card');
            if (!kartu) return;
            var baris = kartu.querySelectorAll('tbody tr');
            input.addEventListener('input', function () {
                var kata = input.value.trim().toLowerCase();
                baris.forEach(function (tr) {
                    var teks = tr.getAttribute('data-periode-teks') || tr.textContent.toLowerCase();
                    tr.hidden = Boolean(kata && teks.indexOf(kata) === -1);
                });
            });
        });

    }

    siapkanInteraksiJurnal();

    /* ------------------------------------------------------------- angka naik */

    function uraiAngka(teks) {
        var cocok = teks.match(/^([^\d]*)([\d.,]+)(.*)$/);
        if (!cocok) return null;
        var bersih = cocok[2].replace(/[.,]/g, '');
        if (!/^\d+$/.test(bersih)) return null;
        return { awalan: cocok[1], angka: parseInt(bersih, 10), akhiran: cocok[3] };
    }

    function formatRibu(n) {
        return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

    function hitungNaik(el, tunda) {
        var urai = uraiAngka(el.textContent.trim());
        if (!urai || urai.angka === 0) return;
        var durasi = 950;
        var mulai = null;

        el.dataset.nilaiAsli = el.textContent;
        setTimeout(function () {
            function bingkai(waktu) {
                if (mulai === null) mulai = waktu;
                var kemajuan = Math.min((waktu - mulai) / durasi, 1);
                var lunak = 1 - Math.pow(1 - kemajuan, 3);
                el.textContent = urai.awalan +
                    formatRibu(Math.round(urai.angka * lunak)) +
                    urai.akhiran;
                if (kemajuan < 1) requestAnimationFrame(bingkai);
                else el.textContent = el.dataset.nilaiAsli;
            }
            requestAnimationFrame(bingkai);
        }, tunda);
    }

    /* ---------------------------------------------------------------- gerakan */

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !GERAK.length) {
        bersihkan();
        return;
    }

    (async function () {
        var Motion = null;
        try {
            Motion = await import('https://cdn.jsdelivr.net/npm/motion@13.1.0/+esm');
        } catch (e) { /* pustaka gagal - fallback di bawah */ }

        if (!Motion || !Motion.animate) {
            bersihkan();
            return;
        }

        var EASE = [0.34, 1.56, 0.64, 1];
        try {
            var heading = document.querySelector('.page-heading');
            if (heading) {
                Motion.animate(heading,
                    { opacity: [0, 1], y: [-12, 0] },
                    { duration: 0.4, ease: 'easeOut' });
            }

            GERAK.forEach(function (kartu, i) {
                if (kartu === heading) return;
                Motion.animate(kartu,
                    { opacity: [0, 1], y: [20, 0], scale: [0.98, 1] },
                    { duration: 0.42, delay: 0.10 + Math.min(i, 10) * 0.065, ease: EASE });
                var nilai = kartu.querySelector('.stat-value');
                if (nilai && kartu.classList.contains('stat')) {
                    hitungNaik(nilai, (0.10 + Math.min(i, 10) * 0.065 + 0.2) * 1000);
                }
            });

            var baris = document.querySelectorAll('.entri .data tbody tr');
            baris.forEach(function (tr, i) {
                Motion.animate(tr,
                    { opacity: [0, 1], x: [-8, 0] },
                    { duration: 0.28, delay: 0.45 + Math.min(i, 16) * 0.02, ease: 'easeOut' });
            });
        } catch (e) {
            // jangan sampai halaman tak terlihat
        } finally {
            setTimeout(bersihkan, 2400);
        }
    })();
})();
