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
 * Juga menangani:
 *  - lihat/sembunyikan sandi,
 *  - deteksi Caps Lock aktif saat mengetik sandi,
 *  - indikator kekuatan sandi pada halaman registrasi,
 *  - status memuat pada tombol kirim,
 *  - dan getar kartu ketika URL membawa pesan galat.
 */

(async function () {
    'use strict';

    var GERAK = document.querySelectorAll('[data-gerak]');
    var kartu = document.querySelector('.auth-card');
    var showcase = document.querySelector('.auth-showcase');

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
        // 1. Panel showcase & kartu formulir muncul halus.
        if (showcase) {
            Motion.animate(showcase,
                { opacity: [0, 1], x: [-20, 0] },
                { duration: 0.55, ease: EASE });
        }
        if (kartu) {
            Motion.animate(kartu,
                { opacity: [0, 1], y: [22, 0], scale: [0.98, 1] },
                { duration: 0.55, ease: EASE });
        }

        // 2. Isi kartu muncul bergelombang: tab -> judul -> flash -> form.
        var anak = [];
        ['auth-tabs', 'auth-judul', 'auth-flash', 'form-group', 'auth-provision-info', 'btn-auth', 'auth-aksi']
            .forEach(function (kelas) {
                anak.push.apply(anak, document.querySelectorAll('.auth-card .' + kelas));
            });

        anak.forEach(function (el, i) {
            Motion.animate(el,
                { opacity: [0, 1], y: [12, 0], scale: [0.97, 1] },
                { duration: 0.38, delay: 0.14 + i * 0.05, ease: EASE });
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
            // 0. Buka otomatis bagian kirim ulang bila URL membawa param belum-verifikasi.
            if (/[?&]belum-verifikasi\b/.test(window.location.search)) {
                var detailKirim = document.querySelector('.auth-kirim-ulang');
                if (detailKirim) detailKirim.open = true;
            }

            // 1. Lihat / sembunyikan sandi.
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

            // 2. Indikator Caps Lock saat mengetik password.
            var inputSandi = document.getElementById('password');
            var tandaCaps = document.querySelector('[data-caps]');
            if (inputSandi && tandaCaps) {
                var periksaCaps = function (ev) {
                    if (ev.getModifierState) {
                        tandaCaps.hidden = !ev.getModifierState('CapsLock');
                    }
                };
                inputSandi.addEventListener('keydown', periksaCaps);
                inputSandi.addEventListener('keyup', periksaCaps);
                inputSandi.addEventListener('blur', function () { tandaCaps.hidden = true; });
            }

            // 3. Pengukur kekuatan sandi (halaman register).
            var ukurInput = document.querySelector('[data-sandi-ukur]');
            var meter = document.querySelector('[data-sandi-meter]');
            var labelMeter = document.querySelector('[data-sandi-label]');
            if (ukurInput && meter && labelMeter) {
                ukurInput.addEventListener('input', function () {
                    var val = ukurInput.value || '';
                    if (!val.length) {
                        meter.removeAttribute('data-level');
                        labelMeter.textContent = 'Gunakan kombinasi huruf, angka & simbol';
                        return;
                    }
                    var skor = 0;
                    if (val.length >= 6) skor++;
                    if (val.length >= 8 && /[A-Z]/.test(val) && /[a-z]/.test(val)) skor++;
                    if (/\d/.test(val)) skor++;
                    if (/[^A-Za-z0-9]/.test(val) || val.length >= 12) skor++;
                    if (skor < 1) skor = 1;

                    var keterangan = [
                        '',
                        'Kekuatan sandi: Lemah — tambahkan karakter lagi',
                        'Kekuatan sandi: Cukup — kombinasikan huruf besar & angka',
                        'Kekuatan sandi: Baik — sandi aman digunakan',
                        'Kekuatan sandi: Sangat Kuat — keamanan optimal'
                    ];
                    meter.setAttribute('data-level', String(skor));
                    labelMeter.textContent = keterangan[skor];
                });
            }

            // 4. Status memuat pada semua formulir autentikasi.
            document.querySelectorAll('.auth-form').forEach(function (form) {
                form.addEventListener('submit', function () {
                    var tombol = form.querySelector('.btn-auth');
                    if (!tombol || tombol.disabled) return;
                    tombol.disabled = true;
                    var teks = tombol.querySelector('span');
                    var ikon = tombol.querySelector('i');
                    if (teks && !teks.dataset.asli) teks.dataset.asli = teks.textContent;
                    if (ikon && !ikon.dataset.asli) ikon.dataset.asli = ikon.className;
                    if (teks) teks.textContent = 'Memproses\u2026';
                    if (ikon) ikon.className = 'fa-solid fa-circle-notch fa-spin';
                    // Bila server lambat membalas, pulihkan setelah 8 detik.
                    setTimeout(function () {
                        tombol.disabled = false;
                        if (teks && teks.dataset.asli) teks.textContent = teks.dataset.asli;
                        if (ikon && ikon.dataset.asli) ikon.className = ikon.dataset.asli;
                    }, 8000);
                });
            });
        } catch (e) { /* interaksi wajib tetap berfungsi tanpa animasi */ }
    }
})();
