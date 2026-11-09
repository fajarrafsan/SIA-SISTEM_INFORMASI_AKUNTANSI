/**
 * Koreografi dashboard SIA-Net.
 *
 * Pola yang sama dengan auth-motion:
 *  - html.js-motion menyembunyikan elemen [data-gerak] sejak awal;
 *  - Motion ditarik dinamis lalu kartu dimunculkan berurutan dengan
 *    easing back.out agar terasa memantul lembut;
 *  - angka pada kartu statistik dihitung naik dari nol ke nilai akhir,
 *    sehingga mata tertuju pada perubahan, bukan sekadar teks;
 *  - prefers-reduced-motion melewati semua gerakan dan langsung
 *    menampilkan nilai akhir dari server.
 */

(function () {
    'use strict';

    var GERAK = document.querySelectorAll('[data-gerak]');

    function bersihkan() {
        document.documentElement.classList.remove('js-motion');
        GERAK.forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; });
    }

    /* ------------------------------------------------------------- angka naik */

    /**
     * Ubah "Rp1.234.567" menjadi bagian terurai { awalan:'Rp', angka:1234567 }.
     * Mengembalikan null bila isi bukan angka (misalnya "Seimbang").
     */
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
        if (!urai || urai.angka === 0) return; // nol tidak perlu dianimasikan
        var durasi = 950;
        var mulai = null;

        el.dataset.nilaiAsli = el.textContent;
        setTimeout(function () {
            function bingkai(waktu) {
                if (mulai === null) mulai = waktu;
                var kemajuan = Math.min((waktu - mulai) / durasi, 1);
                // easeOutCubic: cepat di awal, melambat mendekati nilai akhir.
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

    var kurangiGerak = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (kurangiGerak || !GERAK.length) {
        bersihkan();
        return; // angka biarkan apa adanya dari server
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
            // 1. Kepala halaman turun perlahan dari atas.
            var heading = document.querySelector('.page-heading');
            if (heading) {
                Motion.animate(heading,
                    { opacity: [0, 1], y: [-14, 0] },
                    { duration: 0.45, ease: 'easeOut' });
            }

            // 2. Kartu statistik muncul bergelombang, lalu angkanya berhitung.
            var statistik = document.querySelectorAll('.card-grid .stat');
            statistik.forEach(function (kartu, i) {
                var tunda = 0.12 + i * 0.08;
                Motion.animate(kartu,
                    { opacity: [0, 1], y: [20, 0], scale: [0.96, 1] },
                    { duration: 0.45, delay: tunda, ease: EASE });
                var nilai = kartu.querySelector('.stat-value');
                if (nilai) hitungNaik(nilai, (tunda + 0.2) * 1000);
            });

            // 3. Peringatan menyelinap masuk setelah statistik.
            document.querySelectorAll('.main-content > .flash').forEach(function (f, i) {
                Motion.animate(f,
                    { opacity: [0, 1], x: [-12, 0] },
                    { duration: 0.35, delay: 0.45 + i * 0.07, ease: 'easeOut' });
            });

            // 3b. Panel analisis eksekutif.
            var panelEksekutif = document.querySelector('.dash-exec-card');
            if (panelEksekutif) {
                Motion.animate(panelEksekutif,
                    { opacity: [0, 1], y: [20, 0], scale: [0.98, 1] },
                    { duration: 0.45, delay: 0.48, ease: EASE });
            }

            // 4. Dua kartu besar (siklus & bagan akun) menutup rangkaian.
            document.querySelectorAll('.grid-2 > .card').forEach(function (kartu, i) {
                Motion.animate(kartu,
                    { opacity: [0, 1], y: [26, 0], scale: [0.97, 1] },
                    { duration: 0.5, delay: 0.56 + i * 0.1, ease: EASE });
            });
        } catch (e) {
            // apa pun yang gagal, jangan sampai halaman tak terlihat
        } finally {
            setTimeout(bersihkan, 2200); // pengaman waktu
        }
    })();
})();
