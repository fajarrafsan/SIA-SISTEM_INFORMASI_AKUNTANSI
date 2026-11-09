/**
 * Koreografi & Interaksi halaman Jurnal SIA-Net (arsip periode, daftar entri,
 * dan form catat transaksi /jurnal/create).
 */

(function () {
    'use strict';

    var GERAK = document.querySelectorAll('[data-gerak]');

    function bersihkan() {
        document.documentElement.classList.remove('js-motion');
        GERAK.forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; });
    }

    /* ------------------------------------------- pencarian periode & entri jurnal */

    function siapkanInteraksiJurnal() {
        // 1. Pencarian arsip periode (fragments/periode-picker)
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

        // 2. Pencarian voucher jurnal pada suatu periode (show-jurnal-umum)
        var inputEntri = document.getElementById('cariEntriJurnal');
        var wadahEntri = document.getElementById('daftarEntriJurnal');
        if (inputEntri && wadahEntri) {
            var semuaEntri = wadahEntri.querySelectorAll('.jurnal-voucher');
            inputEntri.addEventListener('input', function () {
                var kata = inputEntri.value.trim().toLowerCase();
                semuaEntri.forEach(function (artikel) {
                    var teks = artikel.textContent.toLowerCase();
                    artikel.hidden = Boolean(kata && teks.indexOf(kata) === -1);
                });
            });
        }

        // 2b. Interaksi khusus halaman Detail Buku Besar (buku-besar-detail)
        var daftarAkunBB = document.getElementById('daftarAkunBukuBesar');
        var inputCariAkunBB = document.getElementById('cariAkunBukuBesar');
        var kosongAkunBB = document.getElementById('kosongAkunBukuBesar');
        var pilTipeBB = document.querySelectorAll('[data-bb-tipe]');
        var tipeBBAktif = 'SEMUA';

        if (daftarAkunBB) {
            var itemAkunBB = daftarAkunBB.querySelectorAll('.bb-account-item');
            var akunAktifEl = daftarAkunBB.querySelector('.bb-account-item.aktif');
            if (akunAktifEl && akunAktifEl.scrollIntoView) {
                setTimeout(function () {
                    akunAktifEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }, 120);
            }

            function saringDaftarAkunBB() {
                var kata = inputCariAkunBB ? inputCariAkunBB.value.trim().toLowerCase() : '';
                var tampil = 0;
                itemAkunBB.forEach(function (a) {
                    var tipe = a.getAttribute('data-tipe') || '';
                    var teks = a.getAttribute('data-cari') || a.textContent.toLowerCase();
                    var cocokTipe = (tipeBBAktif === 'SEMUA') || (tipe === tipeBBAktif);
                    var cocokKata = !kata || teks.indexOf(kata) !== -1;
                    var lolos = cocokTipe && cocokKata;
                    a.hidden = !lolos;
                    if (lolos) tampil++;
                });
                if (kosongAkunBB) kosongAkunBB.hidden = tampil > 0;
            }

            if (inputCariAkunBB) inputCariAkunBB.addEventListener('input', saringDaftarAkunBB);
            pilTipeBB.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    tipeBBAktif = btn.getAttribute('data-bb-tipe') || 'SEMUA';
                    pilTipeBB.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
                    saringDaftarAkunBB();
                });
            });
        }

        var inputCariBarisBB = document.getElementById('cariBarisBukuBesar');
        var tabelBB = document.getElementById('tabelRincianBukuBesar');
        if (inputCariBarisBB && tabelBB) {
            var barisMutasiBB = tabelBB.querySelectorAll('tbody tr[data-baris-bb="mutasi"]');
            inputCariBarisBB.addEventListener('input', function () {
                var kata = inputCariBarisBB.value.trim().toLowerCase();
                barisMutasiBB.forEach(function (tr) {
                    var teks = tr.textContent.toLowerCase();
                    tr.hidden = Boolean(kata && teks.indexOf(kata) === -1);
                });
            });
        }

        // 2c. Interaksi khusus halaman Neraca Saldo (show-neraca-saldo)
        var tabelNS = document.getElementById('tabelNeracaSaldo');
        var inputCariNS = document.getElementById('cariAkunNeracaSaldo');
        var pilTipeNS = document.querySelectorAll('[data-ns-tipe]');
        var tipeNSAktif = 'SEMUA';

        if (tabelNS) {
            var barisNS = tabelNS.querySelectorAll('tbody tr');
            function saringNeracaSaldo() {
                var kata = inputCariNS ? inputCariNS.value.trim().toLowerCase() : '';
                barisNS.forEach(function (tr) {
                    var tipe = tr.getAttribute('data-tipe') || '';
                    var teks = tr.getAttribute('data-cari') || tr.textContent.toLowerCase();
                    var cocokTipe = (tipeNSAktif === 'SEMUA') || (tipe === tipeNSAktif);
                    var cocokKata = !kata || teks.indexOf(kata) !== -1;
                    tr.hidden = !(cocokTipe && cocokKata);
                });
            }
            if (inputCariNS) inputCariNS.addEventListener('input', saringNeracaSaldo);
            pilTipeNS.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    tipeNSAktif = btn.getAttribute('data-ns-tipe') || 'SEMUA';
                    pilTipeNS.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
                    saringNeracaSaldo();
                });
            });
        }

        // 3. Interaksi khusus halaman /jurnal/create (add-jurnal)
        var formJurnal = document.getElementById('formJurnal');
        if (!formJurnal) return;

        var inputTanggal = document.getElementById('tanggal');
        var selectTipe = document.getElementById('tipe');
        var kodePreview = document.getElementById('kodeBuktiPreview');
        var pratinjauAtas = document.getElementById('pratinjauNoBukti');
        var badgeTipe = document.getElementById('badgeTipeJurnal');
        var inputKet = document.getElementById('keterangan');
        var btnIsiSelisih = document.getElementById('btnIsiSelisih');

        function perbaruiPratinjauBukti() {
            var tgl = (inputTanggal && inputTanggal.value) ? inputTanggal.value : '';
            var bagian = tgl.split('-');
            var thn = bagian[0] || new Date().getFullYear();
            var bln = bagian[1] || String(new Date().getMonth() + 1).padStart(2, '0');
            var tipe = (selectTipe && selectTipe.value) ? selectTipe.value : 'UMUM';
            var awalan = tipe === 'PENYESUAIAN' ? 'AJP' : 'JU';

            if (kodePreview) kodePreview.textContent = awalan + '-' + thn + '-' + bln + '-XXXX';
            if (pratinjauAtas) pratinjauAtas.textContent = 'Format Bukti: ' + awalan + '-' + thn + '-' + bln;
            if (badgeTipe && selectTipe && selectTipe.options[selectTipe.selectedIndex]) {
                badgeTipe.textContent = selectTipe.options[selectTipe.selectedIndex].text;
            }
        }

        if (inputTanggal) inputTanggal.addEventListener('change', perbaruiPratinjauBukti);
        if (selectTipe) selectTipe.addEventListener('change', perbaruiPratinjauBukti);
        perbaruiPratinjauBukti();

        // Pintasan isi cepat keterangan transaksi
        document.querySelectorAll('[data-isi-ket]').forEach(function (chip) {
            chip.addEventListener('click', function () {
                if (!inputKet) return;
                inputKet.value = chip.getAttribute('data-isi-ket') || '';
                inputKet.focus();
            });
        });

        // Pewarnaan baris & sinkronisasi sakelar posisi DEBIT / KREDIT
        function warnaiBaris() {
            formJurnal.querySelectorAll('[data-baris]').forEach(function (baris) {
                var sisi = baris.querySelector('[data-sisi]');
                var val = sisi ? sisi.value : '';
                baris.classList.toggle('sisi-debit', val === 'DEBIT');
                baris.classList.toggle('sisi-kredit', val === 'KREDIT');
                baris.querySelectorAll('[data-pilih-sisi]').forEach(function (btn) {
                    var aktif = btn.getAttribute('data-pilih-sisi') === val;
                    btn.classList.toggle('is-active', aktif);
                    btn.setAttribute('aria-pressed', String(aktif));
                });
            });
        }
        formJurnal.addEventListener('change', warnaiBaris);
        formJurnal.addEventListener('click', function () { setTimeout(warnaiBaris, 20); });
        warnaiBaris();

        // Tombol "Samakan Selisih": mengisi baris yang belum bernominal (atau baris terakhir) agar seimbang
        if (btnIsiSelisih) {
            btnIsiSelisih.addEventListener('click', function () {
                var debit = 0;
                var kredit = 0;
                var barisList = formJurnal.querySelectorAll('[data-baris]');
                var targetBaris = null;

                barisList.forEach(function (baris) {
                    var sisi = baris.querySelector('[data-sisi]');
                    var nom = baris.querySelector('[data-nominal]');
                    var nilai = nom ? parseFloat(nom.value) : 0;
                    if (!nilai || nilai <= 0) {
                        if (!targetBaris) targetBaris = baris;
                        return;
                    }
                    if (sisi && sisi.value === 'DEBIT') debit += nilai;
                    else if (sisi && sisi.value === 'KREDIT') kredit += nilai;
                });

                var selisih = debit - kredit;
                if (Math.abs(selisih) < 0.005 || !targetBaris) return;

                var sisiTarget = targetBaris.querySelector('[data-sisi]');
                var nomTarget = targetBaris.querySelector('[data-nominal]');
                if (sisiTarget && nomTarget) {
                    sisiTarget.value = selisih > 0 ? 'KREDIT' : 'DEBIT';
                    nomTarget.value = Math.abs(selisih);
                    formJurnal.dispatchEvent(new Event('input', { bubbles: true }));
                    formJurnal.dispatchEvent(new Event('change', { bubbles: true }));
                }
            });
        }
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
