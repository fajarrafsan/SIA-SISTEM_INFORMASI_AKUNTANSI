/**
 * Koreografi halaman Bagan Akun SIA-Net.
 *
 * Pola sama dengan dashboard-motion:
 *  - html.js-motion menyembunyikan elemen [data-gerak] sejak awal;
 *  - Motion ditarik dinamis; kartu form muncul lebih dulu, kartu daftar
 *    menyusul, lalu baris tabel bergelombang singkat;
 *  - prefers-reduced-motion melewati semua gerakan.
 */

(function () {
    'use strict';

    var GERAK = document.querySelectorAll('[data-gerak]');

    function bersihkan() {
        document.documentElement.classList.remove('js-motion');
        GERAK.forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; });
    }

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
            // 1. Kepala halaman turun lembut.
            var heading = document.querySelector('.page-heading');
            if (heading) {
                Motion.animate(heading,
                    { opacity: [0, 1], y: [-12, 0] },
                    { duration: 0.4, ease: 'easeOut' });
            }

            // 2. Dua kartu utama muncul bergantian dari bawah.
            GERAK.forEach(function (kartu, i) {
                if (kartu === heading) return;
                Motion.animate(kartu,
                    { opacity: [0, 1], y: [22, 0], scale: [0.97, 1] },
                    { duration: 0.45, delay: 0.15 + i * 0.1, ease: EASE });
            });

            // 3. Baris tabel muncul berurutan cepat setelah kartunya tampak.
            var baris = document.querySelectorAll('.card .data tbody tr');
            baris.forEach(function (tr, i) {
                Motion.animate(tr,
                    { opacity: [0, 1], x: [-10, 0] },
                    { duration: 0.3, delay: 0.45 + Math.min(i, 14) * 0.03, ease: 'easeOut' });
            });
        } catch (e) {
            // apa pun yang gagal, jangan sampai halaman tak terlihat
        } finally {
            setTimeout(bersihkan, 2200); // pengaman waktu
        }
    })();
})();
