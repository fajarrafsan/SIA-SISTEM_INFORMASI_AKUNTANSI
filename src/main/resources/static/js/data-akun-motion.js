/**
 * Koreografi & Interaksi Cerdas Halaman Bagan Akun (Chart of Accounts) SIA-Net.
 *
 * Mencakup:
 *  1. Animasi masuk halaman (Motion);
 *  2. Perhitungan jumlah akun per klasifikasi (1xx Aset s/d 5xx Beban);
 *  3. Penyaringan instan tabel berdasarkan Kartu Klasifikasi, Status/Kontra, & Pencarian teks;
 *  4. Asisten pengisian formulir: otomatis menyarankan Saldo Normal & petunjuk awalan kode
 *     saat Tipe Akun dipilih, serta mendeteksi status Akun Kontra secara langsung.
 */

(function () {
    'use strict';

    var GERAK = document.querySelectorAll('[data-gerak]');

    function bersihkan() {
        document.documentElement.classList.remove('js-motion');
        GERAK.forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; });
    }

    // ---------------- 1. Interaksi Filter, Pencarian & Form Pintar ----------------

    function siapkanBaganAkun() {
        var tabel = document.getElementById('tabelAkun');
        var barisList = tabel ? Array.prototype.slice.call(tabel.querySelectorAll('tbody tr')) : [];
        var kartuTipe = document.querySelectorAll('[data-pilih-tipe]');
        var inputCari = document.getElementById('cariAkun');
        var selectStatus = document.getElementById('filterStatus');
        var labelJumlah = document.getElementById('labelJumlahTampil');
        var kosongFilter = document.getElementById('kosongFilter');
        var btnReset = document.getElementById('resetFilterAkun');

        var tipeAktif = 'SEMUA';

        // Hitung jumlah akun per tipe pada kartu pilar di atas
        var hitungan = { SEMUA: barisList.length, ASET: 0, KEWAJIBAN: 0, EKUITAS: 0, PENDAPATAN: 0, BEBAN: 0 };
        barisList.forEach(function (tr) {
            var t = tr.getAttribute('data-tipe');
            if (t && hitungan[t] !== undefined) hitungan[t]++;
        });
        Object.keys(hitungan).forEach(function (kunci) {
            var el = document.querySelector('[data-hitung-tipe="' + kunci + '"]');
            if (el) el.textContent = String(hitungan[kunci]);
        });

        function terapkanSaring() {
            if (!barisList.length) return;
            var kata = inputCari ? inputCari.value.trim().toLowerCase() : '';
            var status = selectStatus ? selectStatus.value : 'SEMUA';
            var tampil = 0;

            barisList.forEach(function (tr) {
                var tipe = tr.getAttribute('data-tipe') || '';
                var aktif = tr.getAttribute('data-aktif') === 'true';
                var kontra = tr.getAttribute('data-kontra') === 'true';
                var teksCari = tr.getAttribute('data-cari') || '';

                var cocokTipe = (tipeAktif === 'SEMUA') || (tipe === tipeAktif);
                var cocokStatus = true;
                if (status === 'AKTIF') cocokStatus = aktif;
                else if (status === 'NONAKTIF') cocokStatus = !aktif;
                else if (status === 'KONTRA') cocokStatus = kontra;

                var cocokKata = !kata || teksCari.indexOf(kata) !== -1;

                var lolos = cocokTipe && cocokStatus && cocokKata;
                tr.hidden = !lolos;
                if (lolos) tampil++;
            });

            if (labelJumlah) {
                labelJumlah.textContent = 'Menampilkan ' + tampil + ' dari ' + barisList.length + ' akun terdaftar';
            }
            if (kosongFilter) {
                kosongFilter.hidden = tampil > 0;
            }
        }

        kartuTipe.forEach(function (btn) {
            btn.addEventListener('click', function () {
                tipeAktif = btn.getAttribute('data-pilih-tipe') || 'SEMUA';
                kartuTipe.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
                terapkanSaring();
            });
        });

        if (inputCari) inputCari.addEventListener('input', terapkanSaring);
        if (selectStatus) selectStatus.addEventListener('change', terapkanSaring);

        if (btnReset) {
            btnReset.addEventListener('click', function () {
                tipeAktif = 'SEMUA';
                kartuTipe.forEach(function (b) {
                    b.classList.toggle('is-active', b.getAttribute('data-pilih-tipe') === 'SEMUA');
                });
                if (inputCari) inputCari.value = '';
                if (selectStatus) selectStatus.value = 'SEMUA';
                terapkanSaring();
            });
        }

        // ---------------- Asisten Form Tambah/Ubah Akun ----------------
        var selectTipe = document.getElementById('tipeAkun');
        var selectSaldo = document.getElementById('saldoNormal');
        var petunjukDigit = document.getElementById('petunjukDigit');
        var indikatorKontra = document.getElementById('indikatorKontra');
        var inputNoReff = document.getElementById('noReff');
        var btnFokus = document.getElementById('btnFokusForm');

        var INFO_TIPE = {
            ASET:       { saldo: 'DEBIT',  awalan: 'Awalan 1xx (Aset)',       contoh: 'Contoh: 111 atau 1-1100' },
            KEWAJIBAN:  { saldo: 'KREDIT', awalan: 'Awalan 2xx (Kewajiban)',  contoh: 'Contoh: 211 atau 2-1100' },
            EKUITAS:    { saldo: 'KREDIT', awalan: 'Awalan 3xx (Ekuitas)',    contoh: 'Contoh: 311 atau 3-1100' },
            PENDAPATAN: { saldo: 'KREDIT', awalan: 'Awalan 4xx (Pendapatan)', contoh: 'Contoh: 411 atau 4-1100' },
            BEBAN:      { saldo: 'DEBIT',  awalan: 'Awalan 5xx (Beban)',      contoh: 'Contoh: 511 atau 5-1100' }
        };

        function perbaruiPetunjukForm(otomatisPilihSaldo) {
            if (!selectTipe || !selectSaldo) return;
            var tipe = selectTipe.value;
            var info = INFO_TIPE[tipe];

            if (info) {
                if (petunjukDigit) {
                    petunjukDigit.textContent = info.awalan;
                    petunjukDigit.classList.add('aktif');
                }
                if (inputNoReff && !inputNoReff.value) {
                    inputNoReff.placeholder = info.contoh;
                }
                if (otomatisPilihSaldo) {
                    selectSaldo.value = info.saldo;
                }
                var saldoSekarang = selectSaldo.value;
                if (indikatorKontra) {
                    indikatorKontra.hidden = !(saldoSekarang && saldoSekarang !== info.saldo);
                }
            } else {
                if (petunjukDigit) {
                    petunjukDigit.textContent = 'Pilih tipe';
                    petunjukDigit.classList.remove('aktif');
                }
                if (indikatorKontra) indikatorKontra.hidden = true;
            }
        }

        if (selectTipe) {
            selectTipe.addEventListener('change', function () {
                perbaruiPetunjukForm(true);
            });
        }
        if (selectSaldo) {
            selectSaldo.addEventListener('change', function () {
                perbaruiPetunjukForm(false);
            });
        }
        perbaruiPetunjukForm(false);

        if (btnFokus) {
            btnFokus.addEventListener('click', function () {
                setTimeout(function () {
                    if (selectTipe) selectTipe.focus();
                }, 150);
            });
        }
    }

    siapkanBaganAkun();

    // ---------------- 2. Koreografi Animasi Masuk ----------------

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
                    { duration: 0.45, delay: 0.12 + i * 0.08, ease: EASE });
            });

            var baris = document.querySelectorAll('.card .data tbody tr');
            baris.forEach(function (tr, i) {
                Motion.animate(tr,
                    { opacity: [0, 1], x: [-8, 0] },
                    { duration: 0.28, delay: 0.35 + Math.min(i, 14) * 0.025, ease: 'easeOut' });
            });
        } catch (e) {
            // jangan sampai halaman tak terlihat
        } finally {
            setTimeout(bersihkan, 2200);
        }
    })();
})();
