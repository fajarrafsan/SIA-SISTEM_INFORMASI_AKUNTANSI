/*
 * Perilaku antarmuka bersama.
 *
 * Berkas ini sengaja tidak memuat satu pun perhitungan akuntansi. Saldo
 * berjalan, klasifikasi akun, dan penyusunan laporan seluruhnya dikerjakan di
 * server. Yang ada di sini hanya bantuan pengisian form: menambah baris,
 * menghapus baris, dan memperlihatkan apakah entri sudah seimbang sebelum
 * dikirim — pemeriksaan sebenarnya tetap dilakukan ulang di server.
 */
(function () {
    'use strict';

    // ------------------------------------------------------------- sidebar
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const toggle = document.getElementById('menuToggle');
    const close = document.getElementById('sidebarClose');

    function setSidebar(open) {
        if (!sidebar) return;
        sidebar.classList.toggle('terbuka', open);
        if (overlay) overlay.classList.toggle('terlihat', open);
        if (toggle) toggle.setAttribute('aria-expanded', String(open));
    }

    if (toggle) toggle.addEventListener('click', () => setSidebar(true));
    if (close) close.addEventListener('click', () => setSidebar(false));
    if (overlay) overlay.addEventListener('click', () => setSidebar(false));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') setSidebar(false);
    });

    // --------------------------------------------------------------- rupiah
    const rupiah = new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    });

    // ------------------------------------------------- ringkasan entri jurnal
    const formJurnal = document.getElementById('formJurnal');

    function hitungRingkasan() {
        if (!formJurnal) return;

        let debit = 0;
        let kredit = 0;

        formJurnal.querySelectorAll('[data-baris]').forEach((baris) => {
            const sisi = baris.querySelector('[data-sisi]');
            const nominal = baris.querySelector('[data-nominal]');
            if (!sisi || !nominal) return;

            const nilai = parseFloat(nominal.value);
            if (!nilai || nilai <= 0) return;

            if (sisi.value === 'DEBIT') debit += nilai;
            else if (sisi.value === 'KREDIT') kredit += nilai;
        });

        const elDebit = document.getElementById('totalDebit');
        const elKredit = document.getElementById('totalKredit');
        const elSelisih = document.getElementById('selisih');
        const elStatus = document.getElementById('statusSeimbang');

        if (elDebit) elDebit.textContent = rupiah.format(debit);
        if (elKredit) elKredit.textContent = rupiah.format(kredit);

        const selisih = debit - kredit;
        const seimbang = Math.abs(selisih) < 0.005 && debit > 0;

        if (elSelisih) {
            elSelisih.textContent = rupiah.format(Math.abs(selisih));
            elSelisih.className = seimbang ? 'seimbang' : 'timpang';
        }
        if (elStatus) {
            elStatus.textContent = seimbang ? 'Seimbang' : 'Belum seimbang';
            elStatus.className = 'badge ' + (seimbang ? 'posted' : 'bahaya');
        }
    }

    if (formJurnal) {
        formJurnal.addEventListener('input', hitungRingkasan);
        formJurnal.addEventListener('change', hitungRingkasan);
        hitungRingkasan();
    }

    // -------------------------------------------------- menambah baris jurnal
    const tombolTambah = document.getElementById('tambahBaris');
    const wadahBaris = document.getElementById('wadahBaris');

    function perbaruiIndeks() {
        if (!wadahBaris) return;
        wadahBaris.querySelectorAll('[data-baris]').forEach((baris, i) => {
            baris.querySelectorAll('select, input').forEach((el) => {
                if (el.name) el.name = el.name.replace(/\[\d+\]/, '[' + i + ']');
                if (el.id) el.id = el.id.replace(/\d+$/, String(i));
            });
        });
    }

    if (tombolTambah && wadahBaris) {
        tombolTambah.addEventListener('click', () => {
            const contoh = wadahBaris.querySelector('[data-baris]');
            if (!contoh) return;

            const baru = contoh.cloneNode(true);
            baru.querySelectorAll('select, input').forEach((el) => {
                if (el.tagName === 'SELECT') el.selectedIndex = 0;
                else el.value = '';
            });
            wadahBaris.appendChild(baru);
            perbaruiIndeks();
            hitungRingkasan();
        });
    }

    document.addEventListener('click', (e) => {
        const tombol = e.target.closest('.hapus-baris');
        if (!tombol || !wadahBaris) return;

        const semua = wadahBaris.querySelectorAll('[data-baris]');
        if (semua.length <= 2) {
            // Satu transaksi minimal dua baris, jadi dua baris terakhir dikosongkan
            // saja alih-alih dihapus.
            const baris = tombol.closest('[data-baris]');
            baris.querySelectorAll('select, input').forEach((el) => {
                if (el.tagName === 'SELECT') el.selectedIndex = 0;
                else el.value = '';
            });
        } else {
            tombol.closest('[data-baris]').remove();
        }
        perbaruiIndeks();
        hitungRingkasan();
    });

    // ------------------------------------------------- ringkasan faktur jual
    const formFaktur = document.getElementById('formFaktur');

    function hitungFaktur() {
        if (!formFaktur) return;
        let total = 0;

        formFaktur.querySelectorAll('[data-item]').forEach((item) => {
            const produk = item.querySelector('[data-produk]');
            const qty = item.querySelector('[data-qty]');
            if (!produk || !qty) return;

            const opsi = produk.options[produk.selectedIndex];
            const harga = opsi ? parseFloat(opsi.dataset.harga || '0') : 0;
            const jumlah = parseInt(qty.value, 10);
            if (!harga || !jumlah || jumlah <= 0) return;

            total += harga * jumlah;
        });

        const elTotal = document.getElementById('totalFaktur');
        if (elTotal) elTotal.textContent = rupiah.format(total);
    }

    if (formFaktur) {
        formFaktur.addEventListener('input', hitungFaktur);
        formFaktur.addEventListener('change', hitungFaktur);
        hitungFaktur();
    }

    // ------------------------------------------------------ konfirmasi tindakan
    document.querySelectorAll('form[data-konfirmasi]').forEach((form) => {
        form.addEventListener('submit', (e) => {
            if (!window.confirm(form.dataset.konfirmasi)) e.preventDefault();
        });
    });
})();
