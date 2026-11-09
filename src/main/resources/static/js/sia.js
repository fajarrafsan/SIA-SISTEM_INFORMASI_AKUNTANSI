/*
 * Perilaku antarmuka bersama SIA-Net.
 *
 * Berkas ini sengaja tidak memuat satu pun perhitungan akuntansi. Saldo
 * berjalan, klasifikasi akun, dan penyusunan laporan seluruhnya dikerjakan di
 * server. Yang ada di sini hanya bantuan pengisian form, komponen dropdown
 * kustom bergaya ERP, sakelar posisi Debit/Kredit, dan navigasi sidebar.
 */
(function () {
    'use strict';

    // ------------------------------------------------------------- sidebar
    const sidebar = document.getElementById('sidebar');
    const appShell = document.querySelector('.app-shell');
    const overlay = document.getElementById('sidebarOverlay');
    const toggle = document.getElementById('menuToggle');
    const close = document.getElementById('sidebarClose');
    const collapseBtn = document.getElementById('sidebarCollapse');
    const KUNCI_CIUT = 'sia_sidebar_ringkas';

    function setSidebar(open) {
        if (!sidebar) return;
        sidebar.classList.toggle('terbuka', open);
        if (overlay) overlay.classList.toggle('terlihat', open);
        if (toggle) toggle.setAttribute('aria-expanded', String(open));
    }

    function terapkanCiutDesktop(ringkas) {
        if (!appShell || !sidebar) return;
        appShell.classList.toggle('sidebar-ringkas', ringkas);
        sidebar.classList.toggle('ringkas', ringkas);
        if (collapseBtn) {
            const ikon = collapseBtn.querySelector('i');
            if (ikon) {
                ikon.className = ringkas ? 'fa-solid fa-angles-right' : 'fa-solid fa-angles-left';
            }
            collapseBtn.setAttribute('aria-expanded', String(!ringkas));
        }
    }

    try {
        if (window.localStorage.getItem(KUNCI_CIUT) === '1') {
            terapkanCiutDesktop(true);
        }
    } catch (e) { /* abaikan bila storage dibatasi */ }

    if (collapseBtn) {
        collapseBtn.addEventListener('click', () => {
            const akanRingkas = !sidebar.classList.contains('ringkas');
            terapkanCiutDesktop(akanRingkas);
            try {
                window.localStorage.setItem(KUNCI_CIUT, akanRingkas ? '1' : '0');
            } catch (e) { /* abaikan */ }
        });
    }

    if (toggle) toggle.addEventListener('click', () => setSidebar(true));
    if (close) close.addEventListener('click', () => setSidebar(false));
    if (overlay) overlay.addEventListener('click', () => setSidebar(false));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            setSidebar(false);
            tutupSemuaDropdown();
        }
    });

    // --------------------------------------------------------------- rupiah
    const rupiah = new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    });

    // ------------------------------------- komponen dropdown ERP kustom (.field select)
    function uraiLabelAkun(teks) {
        if (!teks) return null;
        const cocok = teks.trim().match(/^([0-9A-Za-z.-]{2,12})\s+[—–-]\s+(.+)$/);
        if (!cocok) return null;
        return { kode: cocok[1], nama: cocok[2] };
    }

    function tutupSemuaDropdown(kecualiField) {
        document.querySelectorAll('.field.erp-select-open').forEach((f) => {
            if (f === kecualiField) return;
            f.classList.remove('erp-select-open');
            const menu = f.querySelector('.erp-select-menu');
            const trigger = f.querySelector('.erp-select-trigger');
            if (menu) menu.hidden = true;
            if (trigger) trigger.setAttribute('aria-expanded', 'false');
            const baris = f.closest('.baris-item');
            if (baris) baris.classList.remove('baris-dropdown-aktif');
        });
    }

    function segarkanSatuDropdown(select) {
        const field = select.closest('.field');
        if (!field) return;
        const triggerLabel = field.querySelector('.erp-select-label');
        const menu = field.querySelector('.erp-select-menu');
        if (!triggerLabel) return;

        const opsiAktif = select.options[select.selectedIndex];
        const nilai = select.value;
        const teks = opsiAktif ? opsiAktif.textContent.trim() : '';
        const adalahPlaceholder = !nilai || nilai === '';

        triggerLabel.innerHTML = '';
        triggerLabel.classList.toggle('is-placeholder', adalahPlaceholder);

        const akun = !adalahPlaceholder ? uraiLabelAkun(teks) : null;
        if (akun) {
            const kodeSpan = document.createElement('span');
            kodeSpan.className = 'erp-opt-code';
            kodeSpan.textContent = akun.kode;

            const namaSpan = document.createElement('span');
            namaSpan.className = 'erp-opt-name';
            namaSpan.textContent = akun.nama;

            triggerLabel.appendChild(kodeSpan);
            triggerLabel.appendChild(namaSpan);
        } else {
            triggerLabel.textContent = teks || 'Pilih opsi';
        }

        if (menu) {
            menu.querySelectorAll('.erp-select-option').forEach((btn) => {
                const aktif = btn.getAttribute('data-val') === nilai;
                btn.classList.toggle('is-selected', aktif);
                btn.setAttribute('aria-selected', String(aktif));
            });
        }
    }

    function segarkanSemuaDropdown(lingkup) {
        const induk = lingkup || document;
        induk.querySelectorAll('select.erp-select-native').forEach(segarkanSatuDropdown);
    }

    function bangunDropdownKustom(select) {
        if (!select || select.hasAttribute('data-sisi')) return;
        const field = select.closest('.field');
        if (!field) return;

        // Bersihkan bila sebelumnya pernah dibuat (mis. hasil cloneNode)
        field.querySelectorAll('.erp-select-trigger, .erp-select-menu').forEach((el) => el.remove());
        field.classList.remove('erp-select-open');
        field.classList.add('erp-select-field');
        select.classList.add('erp-select-native');
        select.tabIndex = -1;

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'erp-select-trigger';
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');

        const labelSpan = document.createElement('span');
        labelSpan.className = 'erp-select-label';

        const chevron = document.createElement('i');
        chevron.className = 'fa-solid fa-chevron-down erp-select-chevron';
        chevron.setAttribute('aria-hidden', 'true');

        trigger.appendChild(labelSpan);
        trigger.appendChild(chevron);

        const menu = document.createElement('div');
        menu.className = 'erp-select-menu';
        menu.setAttribute('role', 'listbox');
        menu.hidden = true;

        let inputCari = null;
        if (select.options.length > 5) {
            const bungkusCari = document.createElement('div');
            bungkusCari.className = 'erp-select-search-wrap';

            const ikonCari = document.createElement('i');
            ikonCari.className = 'fa-solid fa-magnifying-glass';

            inputCari = document.createElement('input');
            inputCari.type = 'text';
            inputCari.className = 'erp-select-search';
            inputCari.placeholder = 'Cari kode atau nama akun...';
            inputCari.autocomplete = 'off';

            bungkusCari.appendChild(ikonCari);
            bungkusCari.appendChild(inputCari);
            menu.appendChild(bungkusCari);
        }

        const daftarOpsi = document.createElement('div');
        daftarOpsi.className = 'erp-select-options';

        const pesanKosong = document.createElement('div');
        pesanKosong.className = 'erp-select-empty';
        pesanKosong.textContent = 'Tidak ada opsi yang cocok.';
        pesanKosong.hidden = true;

        Array.from(select.options).forEach((opt) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'erp-select-option';
            btn.setAttribute('role', 'option');
            btn.setAttribute('data-val', opt.value);
            btn.setAttribute('data-cari', opt.textContent.trim().toLowerCase());

            if (!opt.value) {
                btn.classList.add('is-placeholder-opt');
            }

            const isi = document.createElement('span');
            isi.className = 'erp-opt-main';

            const akun = opt.value ? uraiLabelAkun(opt.textContent) : null;
            if (akun) {
                const kodeSpan = document.createElement('span');
                kodeSpan.className = 'erp-opt-code';
                kodeSpan.textContent = akun.kode;

                const namaSpan = document.createElement('span');
                namaSpan.className = 'erp-opt-name';
                namaSpan.textContent = akun.nama;

                isi.appendChild(kodeSpan);
                isi.appendChild(namaSpan);
            } else {
                const teksSpan = document.createElement('span');
                teksSpan.className = 'erp-opt-name';
                teksSpan.textContent = opt.textContent.trim();
                isi.appendChild(teksSpan);
            }

            const centang = document.createElement('i');
            centang.className = 'fa-solid fa-check erp-opt-check';
            centang.setAttribute('aria-hidden', 'true');

            btn.appendChild(isi);
            btn.appendChild(centang);

            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                select.value = opt.value;
                segarkanSatuDropdown(select);
                tutupSemuaDropdown();
                select.dispatchEvent(new Event('input', { bubbles: true }));
                select.dispatchEvent(new Event('change', { bubbles: true }));
            });

            daftarOpsi.appendChild(btn);
        });

        menu.appendChild(daftarOpsi);
        menu.appendChild(pesanKosong);

        if (inputCari) {
            inputCari.addEventListener('click', (e) => e.stopPropagation());
            inputCari.addEventListener('input', () => {
                const kata = inputCari.value.trim().toLowerCase();
                let ada = 0;
                daftarOpsi.querySelectorAll('.erp-select-option').forEach((btn) => {
                    const teks = btn.getAttribute('data-cari') || '';
                    const cocok = !kata || teks.indexOf(kata) !== -1;
                    btn.hidden = !cocok;
                    if (cocok) ada++;
                });
                pesanKosong.hidden = ada > 0;
            });
        }

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const sedangBuka = field.classList.contains('erp-select-open');
            tutupSemuaDropdown(field);
            if (sedangBuka) {
                field.classList.remove('erp-select-open');
                menu.hidden = true;
                trigger.setAttribute('aria-expanded', 'false');
                const baris = field.closest('.baris-item');
                if (baris) baris.classList.remove('baris-dropdown-aktif');
            } else {
                field.classList.add('erp-select-open');
                menu.hidden = false;
                trigger.setAttribute('aria-expanded', 'true');
                const baris = field.closest('.baris-item');
                if (baris) baris.classList.add('baris-dropdown-aktif');
                if (inputCari) {
                    inputCari.value = '';
                    inputCari.dispatchEvent(new Event('input'));
                    setTimeout(() => inputCari.focus(), 15);
                }
            }
        });

        select.addEventListener('change', () => segarkanSatuDropdown(select));

        field.appendChild(trigger);
        field.appendChild(menu);
        segarkanSatuDropdown(select);
    }

    function pasangSemuaDropdownKustom(lingkup) {
        const induk = lingkup || document;
        induk.querySelectorAll('.field select:not([data-sisi])').forEach(bangunDropdownKustom);
    }

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.erp-select-field')) {
            tutupSemuaDropdown();
        }
        // Pastikan perubahan select.value dari skrip lain ikut tersinkron
        setTimeout(() => segarkanSemuaDropdown(), 10);
    });

    pasangSemuaDropdownKustom();

    // ------------------------------------------------- ringkasan entri jurnal & sakelar posisi
    const formJurnal = document.getElementById('formJurnal');

    function sinkronkanPosisiBaris(lingkup) {
        const induk = lingkup || formJurnal || document;
        induk.querySelectorAll('[data-baris]').forEach((baris) => {
            const sisi = baris.querySelector('[data-sisi]');
            const nilai = sisi ? sisi.value : '';
            baris.classList.toggle('sisi-debit', nilai === 'DEBIT');
            baris.classList.toggle('sisi-kredit', nilai === 'KREDIT');

            baris.querySelectorAll('[data-pilih-sisi]').forEach((btn) => {
                const aktif = btn.getAttribute('data-pilih-sisi') === nilai;
                btn.classList.toggle('is-active', aktif);
                btn.setAttribute('aria-pressed', String(aktif));
            });
        });
    }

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

        sinkronkanPosisiBaris();
    }

    if (formJurnal) {
        // Delegasi klik sakelar posisi [DEBIT | KREDIT]
        formJurnal.addEventListener('click', (e) => {
            const pil = e.target.closest('[data-pilih-sisi]');
            if (!pil) return;

            const baris = pil.closest('[data-baris]');
            const sisi = baris ? baris.querySelector('[data-sisi]') : null;
            if (!sisi) return;

            const nilaiBaru = pil.getAttribute('data-pilih-sisi') || '';
            sisi.value = nilaiBaru;

            // Asisten pasangan otomatis: bila baru ada 2 baris dan baris pasangan belum dipilih posisinya,
            // otomatis arahkan baris pasangan ke sisi lawan (DEBIT <-> KREDIT).
            const semuaBaris = formJurnal.querySelectorAll('[data-baris]');
            if (semuaBaris.length === 2 && (nilaiBaru === 'DEBIT' || nilaiBaru === 'KREDIT')) {
                const barisLawan = semuaBaris[0] === baris ? semuaBaris[1] : semuaBaris[0];
                const sisiLawan = barisLawan ? barisLawan.querySelector('[data-sisi]') : null;
                if (sisiLawan && !sisiLawan.value) {
                    sisiLawan.value = nilaiBaru === 'DEBIT' ? 'KREDIT' : 'DEBIT';
                }
            }

            sinkronkanPosisiBaris();
            sisi.dispatchEvent(new Event('input', { bubbles: true }));
            sisi.dispatchEvent(new Event('change', { bubbles: true }));
        });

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
                if (el.classList.contains('erp-select-search')) return;
                if (el.name) el.name = el.name.replace(/\[\d+\]/, '[' + i + ']');
                if (el.id) el.id = el.id.replace(/\d+$/, String(i));
            });
        });
    }

    if (tombolTambah && wadahBaris) {
        tombolTambah.addEventListener('click', () => {
            const contoh = wadahBaris.querySelector('[data-baris]');
            if (!contoh) return;

            tutupSemuaDropdown();
            const baru = contoh.cloneNode(true);
            baru.classList.remove('sisi-debit', 'sisi-kredit', 'baris-dropdown-aktif');
            baru.querySelectorAll('select, input').forEach((el) => {
                if (el.classList.contains('erp-select-search')) return;
                if (el.tagName === 'SELECT') el.selectedIndex = 0;
                else el.value = '';
            });
            wadahBaris.appendChild(baru);
            perbaruiIndeks();
            pasangSemuaDropdownKustom(baru);
            sinkronkanPosisiBaris(baru);
            hitungRingkasan();
        });
    }

    document.addEventListener('click', (e) => {
        const tombol = e.target.closest('.hapus-baris');
        if (!tombol || !wadahBaris) return;

        tutupSemuaDropdown();
        const semua = wadahBaris.querySelectorAll('[data-baris]');
        if (semua.length <= 2) {
            // Satu transaksi minimal dua baris, jadi dua baris terakhir dikosongkan
            // saja alih-alih dihapus.
            const baris = tombol.closest('[data-baris]');
            baris.querySelectorAll('select, input').forEach((el) => {
                if (el.classList.contains('erp-select-search')) return;
                if (el.tagName === 'SELECT') el.selectedIndex = 0;
                else el.value = '';
            });
            segarkanSemuaDropdown(baris);
            sinkronkanPosisiBaris(baris);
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
