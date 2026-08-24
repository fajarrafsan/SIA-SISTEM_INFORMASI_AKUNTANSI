/**
 * Koreografi halaman autentikasi SIA-Net (login & register).
 *
 * Pola sama dengan dashboard/data-akun:
 *  - html.js-motion menyembunyikan elemen [data-gerak] sejak awal;
 *  - Motion ditarik dinamis, lalu tiap elemen dimunculkan berurutan
 *    memakai easing back.out agar terasa "memantul" lembut;
 *  - pengaman waktu memunculkan segalanya bila pustaka gagal dimuat,
 *    dan prefers-reduced-motion melewati animasi sepenuhnya.
 *
 * Juga menangani: lihat/sembunyikan sandi, status memuat pada tombol,
 * dan getar kartu ketika URL membawa pesan galat.
 */

(async function () {
    'use strict';

    var GERAK = document.querySelectorAll('[data-gerak]');
    var kartu = document.querySelector('.auth-card');

    function tampilkanSemua() {
        document.documentElement.classList.remove('js-motion');
        GERAK.forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; });
    }

    // Hormati preferensi pengguna: tanpa gerakan, langsung tampil.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        tampilkanSemua();
        siapkanInteraksi(null);
        return;
    }

    var Motion = null;
    try {
        Motion = await import('https://cdn.jsdelivr.net/npm/motion@13.1.0/+esm');
    } catch (e) { /* pustaka gagal — fallback di bawah yang menampilkan */ }

    if (!Motion || !Motion.animate) {
        setTimeout(tampilkanSemua, 60);
        siapkanInteraksi(null);
        return;
    }

    var EASE = [0.34, 1.56, 0.64, 1];

    try {
        // 1. Kartu naik dari bawah dengan sedikit pantulan.
        if (kartu) {
            Motion.animate(kartu,
                { opacity: [0, 1], y: [26, 0], scale: [0.97, 1] },
                { duration: 0.55, ease: EASE });
        }

        // 2. Isi kartu muncul bergelombang: merek -> judul -> flash -> form.
        var anak = [];
        ['auth-brand', 'auth-judul', 'auth-flash', 'form-group', 'btn-auth', 'auth-aksi']
            .forEach(function (kelas) {
                anak.push.apply(anak, document.querySelectorAll('.' + kelas));
            });

        anak.forEach(function (el, i) {
            Motion.animate(el,
                { opacity: [0, 1], y: [14, 0], scale: [0.96, 1] },
                { duration: 0.4, delay: 0.16 + i * 0.055, ease: EASE });
        });

        // 3. Getar singkat saat datang membawa pesan galat.
        var adaGalat = /[?&](error|verifikasi-gagal|belum-verifikasi)=/.test(window.location.search);
        if (adaGalat && kartu) {
            Motion.animate(kartu,
                { x: [0, -9, 8, -5, 3, -1, 0] },
                { duration: 0.45, delay: 0.55, ease: 'easeInOut' });
        }
    } catch (e) {
        // apa pun yang gagal, jangan sampai halaman tak terlihat
    } finally {
        setTimeout(tampilkanSemua, 1800); // pengaman
    }

    siapkanInteraksi(Motion);

    function siapkanInteraksi(M2) {
        try {
            // Lihat / sembunyikan sandi.
            document.querySelectorAll('[data-lihat]').forEach(function (tombol) {
                tombol.addEventListener('click', function () {
                    var input = tombol.parentElement.querySelector('input');
                    if (!input) return;
                    var terlihat = input.type === 'text';
                    input.type = terlihat ? 'password' : 'text';
                    var ikon = tombol.querySelector('i');
                    if (ikon) ikon.className = terlihat ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
                    tombol.setAttribute('aria-label',
                        terlihat ? 'Tampilkan sandi' : 'Sembunyikan sandi');
                    if (M2 && ikon) {
                        M2.animate(ikon, { scale: [0.7, 1], rotate: terlihat ? -12 : 12 },
                            { duration: 0.25, ease: EASE });
                    }
                });
            });

            // Status memuat pada tombol kirim.
            var form = document.querySelector('.auth-form');
            if (form) {
                form.addEventListener('submit', function () {
                    var tombol = form.querySelector('.btn-auth');
                    if (!tombol || tombol.disabled) return;
                    tombol.disabled = true;
                    var teks = tombol.querySelector('span');
                    var ikon = tombol.querySelector('i');
                    if (teks && !teks.dataset.asli) teks.dataset.asli = teks.textContent;
                    if (teks) teks.textContent = 'Memproses\u2026';
                    if (ikon) ikon.className = 'fa-solid fa-circle-notch fa-spin';
                    // Bila server lambat membalas, pulihkan setelah 8 detik.
                    setTimeout(function () {
                        tombol.disabled = false;
                        if (teks) teks.textContent = teks.dataset.asli || teks.textContent;
                        if (ikon) ikon.className = 'fa-solid fa-arrow-right-to-bracket';
                    }, 8000);
                });
            }
        } catch (e) { /* interaksi wajib tetap berfungsi tanpa animasi */ }
    }
})();
