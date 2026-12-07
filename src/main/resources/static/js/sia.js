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

    // ------------------------------------------------------------- navigasi
    const sidebar = document.getElementById('sidebar');
    const halaman = document.querySelector('.page-shell');
    const overlay = document.getElementById('sidebarOverlay');
    const toggle = document.getElementById('menuToggle');
    const close = document.getElementById('sidebarClose');
    const collapseBtn = document.getElementById('sidebarCollapse');
    const profil = document.getElementById('menuProfil');
    const menuSeluler = window.matchMedia('(max-width: 860px)');
    const KUNCI_CIUT = 'sia_sidebar_ringkas';

    function setSidebar(open, pulihkanFokus = true) {
        if (!sidebar) return;
        const semulaTerbuka = sidebar.classList.contains('terbuka');
        sidebar.classList.toggle('terbuka', open);
        sidebar.inert = menuSeluler.matches && !open;
        overlay?.classList.toggle('terlihat', open);
        toggle?.setAttribute('aria-expanded', String(open));
        if (halaman) halaman.inert = open;
        document.body.classList.toggle('menu-terbuka', open);

        if (open) {
            if (profil) profil.open = false;
            sidebar.setAttribute('role', 'dialog');
            sidebar.setAttribute('aria-modal', 'true');
            requestAnimationFrame(() => {
                if (sidebar.classList.contains('terbuka')) close?.focus({ preventScroll: true });
            });
        } else {
            sidebar.removeAttribute('role');
            sidebar.removeAttribute('aria-modal');
            if (semulaTerbuka && pulihkanFokus) toggle?.focus({ preventScroll: true });
        }
    }

    function terapkanCiutDesktop(ringkas) {
        if (!sidebar || !collapseBtn) return;
        sidebar.classList.toggle('ringkas', ringkas);
        const ikon = collapseBtn.querySelector('i');
        ikon.className = ringkas ? 'fa-solid fa-angles-right' : 'fa-solid fa-angles-left';
        const label = ringkas ? 'Bentangkan sidebar' : 'Ciutkan sidebar';
        collapseBtn.title = label;
        collapseBtn.setAttribute('aria-label', label);
        collapseBtn.setAttribute('aria-expanded', String(!ringkas));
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

    toggle?.addEventListener('click', () => setSidebar(true));
    close?.addEventListener('click', () => setSidebar(false));
    overlay?.addEventListener('click', () => setSidebar(false));
    setSidebar(false, false);
    menuSeluler.addEventListener('change', () => setSidebar(false, false));

    if (profil) {
        for (const tipeEvent of ['click', 'focusin']) {
            document.addEventListener(tipeEvent, (e) => {
                if (profil.open && !profil.contains(e.target)) profil.open = false;
            });
        }
    }

    document.addEventListener('keydown', (e) => {
        const menuTerbuka = sidebar?.classList.contains('terbuka');
        if (e.key === 'Escape') {
            if (menuTerbuka) {
                e.preventDefault();
                setSidebar(false);
            }
            if (profil?.open) {
                e.preventDefault();
                profil.open = false;
                profil.querySelector('summary').focus();
            }
            tutupSemuaDropdown();
        }
        if (e.key === 'Tab' && menuTerbuka) {
            const tautan = Array.from(sidebar.querySelectorAll('a[href], button:not([disabled])'))
                .filter((el) => el.getClientRects().length);
            const awal = tautan[0];
            const akhir = tautan.at(-1);
            if (e.shiftKey && document.activeElement === awal) {
                e.preventDefault();
                akhir.focus();
            } else if (!e.shiftKey && document.activeElement === akhir) {
                e.preventDefault();
                awal.focus();
            }
        }
    });

    // --------------------------------------------------------------- rupiah
    const formatBilangan = new Intl.NumberFormat('id-ID');

    // Hitung dalam satuan sen agar desimal tetap presisi.
    function nilaiSen(teks) {
        const cocok = /^(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(teks);
        if (!cocok) return 0n;
        const pecahan = cocok[2] || '';
        const digit = cocok[1] + pecahan;
        const pangkat = Number(cocok[3] || '0') + 2 - pecahan.length;
        if (!digit || pangkat > 308 || pangkat < -digit.length) return 0n;
        const nilai = BigInt(digit);
        if (pangkat >= 0) return nilai * (10n ** BigInt(pangkat));
        const pembagi = 10n ** BigInt(-pangkat);
        return (nilai + pembagi / 2n) / pembagi;
    }

    function rupiahSen(sen) {
        const pecahan = sen % 100n;
        const rupiahBulat = 'Rp' + formatBilangan.format(sen / 100n);
        return pecahan === 0n ? rupiahBulat : rupiahBulat + ',' + String(pecahan).padStart(2, '0');
    }

    // ------------------------------------- komponen dropdown ERP kustom (.field select)
    function uraiLabelAkun(teks) {
        if (!teks) return null;
        const cocok = teks.trim().match(/^([0-9A-Za-z.-]{2,12})\s+[—–-]\s+(.+)$/);
        if (!cocok) return null;
        return { kode: cocok[1], nama: cocok[2] };
    }

    function tutupSemuaDropdown() {
        document.querySelectorAll('.field.erp-select-open').forEach((f) => {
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
        const teks = opsiAktif ? (opsiAktif.dataset.label || opsiAktif.textContent.trim()) : '';
        const adalahPlaceholder = !nilai || nilai === '';

        if (select.hasAttribute('data-akun') || select.hasAttribute('data-cari-pilihan')) {
            const label = select.getAttribute('aria-label') || select.labels[0]?.textContent.trim();
            const trigger = triggerLabel.parentElement;
            if (label) {
                trigger.setAttribute('aria-label', label + ', ' + teks);
                menu?.querySelector('[role="listbox"]')?.setAttribute('aria-label', label);
            }
            for (const attribute of ['aria-invalid', 'aria-describedby']) {
                const nilaiAtribut = select.getAttribute(attribute);
                if (nilaiAtribut) trigger.setAttribute(attribute, nilaiAtribut);
                else trigger.removeAttribute(attribute);
            }
        }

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
        const punyaLabel = select.hasAttribute('data-akun') || select.hasAttribute('data-cari-pilihan');
        if (punyaLabel) select.setAttribute('aria-hidden', 'true');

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
            const labelCari = select.dataset.cariPilihan || 'Cari kode atau nama akun';
            inputCari.placeholder = labelCari + '…';
            inputCari.autocomplete = 'off';
            inputCari.setAttribute('aria-label', labelCari);

            bungkusCari.appendChild(ikonCari);
            bungkusCari.appendChild(inputCari);
            menu.appendChild(bungkusCari);
        }

        const daftarOpsi = document.createElement('div');
        daftarOpsi.className = 'erp-select-options';
        if (punyaLabel) {
            daftarOpsi.setAttribute('role', 'listbox');
        } else {
            menu.setAttribute('role', 'listbox');
        }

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

            const teksOpsi = opt.dataset.label || opt.textContent.trim();
            const akun = opt.value ? uraiLabelAkun(teksOpsi) : null;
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
                teksSpan.textContent = teksOpsi;
                isi.appendChild(teksSpan);
            }

            const centang = document.createElement('i');
            centang.className = 'fa-solid fa-check erp-opt-check';
            centang.setAttribute('aria-hidden', 'true');

            if (select.hasAttribute('data-produk') && opt.value) {
                const rincian = document.createElement('span');
                rincian.className = 'faktur-opsi-produk';

                const info = document.createElement('span');
                info.className = 'faktur-opsi-info';
                const harga = document.createElement('strong');
                harga.textContent = rupiahSen(nilaiSen(opt.dataset.harga || ''));
                const stok = document.createElement('span');
                const tersedia = Number(opt.dataset.stok);
                stok.classList.toggle('faktur-stok-kurang', tersedia === 0);
                stok.textContent = tersedia === 0
                    ? 'Stok habis'
                    : 'Stok ' + formatBilangan.format(tersedia) + ' ' + (opt.dataset.satuan || 'unit');

                info.append(harga, stok);
                rincian.append(isi, info);
                btn.appendChild(rincian);
            } else {
                btn.appendChild(isi);
            }
            btn.appendChild(centang);

            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                select.value = opt.value;
                segarkanSatuDropdown(select);
                tutupSemuaDropdown();
                select.dispatchEvent(new Event('input', { bubbles: true }));
                select.dispatchEvent(new Event('change', { bubbles: true }));
                if (punyaLabel) trigger.focus({ preventScroll: true });
            });

            daftarOpsi.appendChild(btn);
        });

        menu.appendChild(daftarOpsi);
        menu.appendChild(pesanKosong);

        if (punyaLabel) {
            menu.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    e.stopPropagation();
                    tutupSemuaDropdown();
                    trigger.focus({ preventScroll: true });
                } else if (e.target === inputCari && e.key === 'Enter') {
                    e.preventDefault();
                    if (inputCari.value.trim()) daftarOpsi.querySelector('.erp-select-option:not([hidden])')?.click();
                } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    const opsi = Array.from(daftarOpsi.querySelectorAll('.erp-select-option:not([hidden])'));
                    const indeks = opsi.indexOf(e.target);
                    const berikut = indeks + (e.key === 'ArrowDown' ? 1 : -1);
                    (opsi[berikut] || inputCari || opsi[0])?.focus();
                }
            });

            field.addEventListener('focusout', (e) => {
                if (field.classList.contains('erp-select-open') && e.relatedTarget && !field.contains(e.relatedTarget)) {
                    tutupSemuaDropdown();
                }
            });
        }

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
            tutupSemuaDropdown();
            if (sedangBuka) return;

            field.classList.add('erp-select-open');
            menu.hidden = false;
            trigger.setAttribute('aria-expanded', 'true');
            field.closest('.baris-item')?.classList.add('baris-dropdown-aktif');
            if (inputCari) {
                inputCari.value = '';
                inputCari.dispatchEvent(new Event('input'));
                inputCari.focus();
            } else if (punyaLabel) {
                (daftarOpsi.querySelector('.is-selected') || daftarOpsi.firstElementChild)?.focus();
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

    // ------------------------------------------------- entri jurnal
    const formJurnal = document.getElementById('formJurnal');

    if (formJurnal) {
        const wadahBaris = formJurnal.querySelector('#wadahBaris');
        const tombolTambah = formJurnal.querySelector('#tambahBaris');
        const tombolIsiSelisih = formJurnal.querySelector('#btnIsiSelisih');
        const totalDebit = formJurnal.querySelector('#totalDebit');
        const totalKredit = formJurnal.querySelector('#totalKredit');
        const nilaiSelisih = formJurnal.querySelector('#selisih');
        const status = formJurnal.querySelector('#statusSeimbang');
        const panduan = formJurnal.querySelector('#panduanSaldo');
        const galatForm = formJurnal.querySelector('.catat-galat-form');

        function bacaBaris(elemen) {
            return {
                elemen,
                akun: elemen.querySelector('[data-akun]'),
                posisi: elemen.querySelector('[data-sisi]'),
                nominal: elemen.querySelector('[data-nominal]')
            };
        }

        function semuaBaris() {
            return Array.from(wadahBaris.querySelectorAll('[data-baris]'), bacaBaris);
        }

        function hapusGalatBaris(elemen) {
            elemen.querySelector('[data-galat-baris]')?.remove();
            elemen.removeAttribute('aria-describedby');
        }

        function perbaruiIndeks() {
            semuaBaris().forEach(({ elemen, akun, posisi, nominal }, indeks) => {
                for (const input of [akun, posisi, nominal]) {
                    input.name = input.name.replace(/\[\d+\]/, '[' + indeks + ']');
                    input.id = input.name.replace(/[\[\]]/g, '');
                }

                const nomor = indeks + 1;
                elemen.setAttribute('aria-label', 'Baris jurnal ' + nomor);
                akun.setAttribute('aria-label', 'Akun baris ' + nomor);
                posisi.setAttribute('aria-label', 'Posisi baris ' + nomor);
                nominal.setAttribute('aria-label', 'Nominal rupiah baris ' + nomor);
                elemen.querySelector('.catat-posisi').setAttribute('aria-label', 'Posisi baris ' + nomor);
                elemen.querySelector('.hapus-baris').setAttribute('aria-label', 'Hapus atau kosongkan baris ' + nomor);
                segarkanSatuDropdown(akun);

                const galat = elemen.querySelector('[data-galat-baris]');
                if (galat) {
                    galat.id = 'jurnal-galat-baris-' + indeks;
                    elemen.setAttribute('aria-describedby', galat.id);
                }
            });
        }

        function fokusAkun({ elemen, akun }) {
            (elemen.querySelector('.erp-select-trigger') || akun).focus();
        }

        function kosongkanBaris({ elemen, akun, posisi, nominal }) {
            akun.value = '';
            posisi.value = '';
            nominal.value = '';
            hapusGalatBaris(elemen);
        }

        function tambahBarisJurnal() {
            tutupSemuaDropdown();
            const baru = wadahBaris.firstElementChild.cloneNode(true);
            const baris = bacaBaris(baru);
            kosongkanBaris(baris);
            wadahBaris.appendChild(baru);
            pasangSemuaDropdownKustom(baru);
            perbaruiIndeks();
            return baris;
        }

        function perbaruiRingkasan() {
            let debit = 0n;
            let kredit = 0n;
            let terisi = false;
            let belumLengkap = false;
            let adaNominalTertunda = false;

            for (const { elemen, akun, posisi, nominal } of semuaBaris()) {
                const sen = nilaiSen(nominal.value);
                const valid = nominal.validity.valid;
                const mulaiDiisi = Boolean(akun.value || posisi.value || Number(nominal.value) || !valid);
                const lengkap = akun.value && posisi.value && sen > 0n && valid;
                terisi ||= mulaiDiisi;
                belumLengkap ||= mulaiDiisi && !lengkap;
                adaNominalTertunda ||= !valid || (sen > 0n && !posisi.value);

                if (posisi.value === 'DEBIT') debit += sen;
                if (posisi.value === 'KREDIT') kredit += sen;

                for (const tombol of elemen.querySelectorAll('[data-pilih-sisi]')) {
                    const aktif = tombol.dataset.pilihSisi === posisi.value;
                    tombol.classList.toggle('is-active', aktif);
                    tombol.setAttribute('aria-pressed', String(aktif));
                }
                if (lengkap) hapusGalatBaris(elemen);
            }

            const posisiKurang = debit < kredit ? 'DEBIT' : 'KREDIT';
            const selisih = debit < kredit ? kredit - debit : debit - kredit;
            totalDebit.textContent = rupiahSen(debit);
            totalKredit.textContent = rupiahSen(kredit);
            nilaiSelisih.textContent = rupiahSen(selisih);

            let pesan = 'Belum diisi';
            let keadaan = '';
            if (belumLengkap) {
                pesan = 'Baris belum lengkap';
                keadaan = 'timpang';
            } else if (terisi && selisih > 0n) {
                pesan = 'Belum seimbang';
                keadaan = 'timpang';
            } else if (terisi && debit > 0n) {
                pesan = 'Seimbang';
                keadaan = 'seimbang';
            }
            if (status.textContent !== pesan) status.textContent = pesan;
            status.dataset.keadaan = keadaan;

            const dapatIsiSelisih = selisih > 0n && !adaNominalTertunda && !tombolTambah.disabled;
            let petunjuk = '';
            if (dapatIsiSelisih) {
                const sisi = posisiKurang === 'DEBIT' ? 'Debit' : 'Kredit';
                petunjuk = sisi + ' kurang ' + rupiahSen(selisih) + '.';
            } else if (belumLengkap) {
                petunjuk = 'Lengkapi akun, posisi, dan nominal pada baris yang mulai diisi.';
            }
            panduan.textContent = petunjuk;
            panduan.hidden = !petunjuk;
            tombolIsiSelisih.hidden = !dapatIsiSelisih;

            if (galatForm) galatForm.hidden = !formJurnal.querySelector('.catat-error');
            return { selisih, posisiKurang, dapatIsiSelisih };
        }

        formJurnal.classList.add('posisi-siap');
        formJurnal.querySelector('#aksiTambahBaris').hidden = false;
        for (const elemen of formJurnal.querySelectorAll('[data-ringkasan-jurnal], .hapus-baris')) {
            elemen.hidden = false;
        }

        wadahBaris.addEventListener('click', (e) => {
            const pilihSisi = e.target.closest('[data-pilih-sisi]');
            const tombolHapus = e.target.closest('.hapus-baris');
            if (!pilihSisi && !tombolHapus) return;

            const elemen = e.target.closest('[data-baris]');
            const baris = bacaBaris(elemen);
            const daftar = semuaBaris();
            if (pilihSisi) {
                baris.posisi.value = pilihSisi.dataset.pilihSisi;
                if (daftar.length === 2) {
                    const pasangan = daftar.find((item) => item.elemen !== elemen);
                    if (!pasangan.posisi.value) {
                        pasangan.posisi.value = baris.posisi.value === 'DEBIT' ? 'KREDIT' : 'DEBIT';
                    }
                }
            } else {
                tutupSemuaDropdown();
                if (daftar.length <= 2) {
                    kosongkanBaris(baris);
                    segarkanSatuDropdown(baris.akun);
                    fokusAkun(baris);
                } else {
                    const indeks = daftar.findIndex((item) => item.elemen === elemen);
                    elemen.remove();
                    perbaruiIndeks();
                    fokusAkun(daftar[indeks + 1] || daftar[indeks - 1]);
                }
            }
            perbaruiRingkasan();
        });

        wadahBaris.addEventListener('input', (e) => {
            if (e.target.matches('[data-nominal]')) perbaruiRingkasan();
        });
        wadahBaris.addEventListener('change', (e) => {
            if (e.target.matches('[data-akun], [data-sisi], [data-nominal]')) perbaruiRingkasan();
        });

        tombolTambah.addEventListener('click', () => {
            const baru = tambahBarisJurnal();
            perbaruiRingkasan();
            fokusAkun(baru);
        });

        tombolIsiSelisih.addEventListener('click', () => {
            const { selisih, posisiKurang, dapatIsiSelisih } = perbaruiRingkasan();
            if (!dapatIsiSelisih) return;
            const tersedia = semuaBaris().filter(({ posisi, nominal }) =>
                !nominal.value && nominal.validity.valid && (!posisi.value || posisi.value === posisiKurang)
            );
            const baris = tersedia.find(({ akun }) => akun.value) || tersedia[0] || tambahBarisJurnal();
            baris.posisi.value = posisiKurang;
            baris.nominal.value = String(selisih / 100n) + '.' + String(selisih % 100n).padStart(2, '0');
            perbaruiRingkasan();
            if (baris.akun.value) baris.nominal.focus();
            else fokusAkun(baris);
        });

        perbaruiRingkasan();
        window.addEventListener('pageshow', perbaruiRingkasan);
    }

    // ------------------------------------------------- barang dan ringkasan faktur
    const formFaktur = document.getElementById('formFaktur');

    if (formFaktur) {
        const wadahBarang = formFaktur.querySelector('#wadahBarang');
        const tambahBarang = formFaktur.querySelector('#tambahBarang');
        const pelanggan = formFaktur.querySelector('#pelangganId');
        const galatPelanggan = formFaktur.querySelector('#galat-faktur-pelanggan');
        const ringkasan = formFaktur.querySelector('#ringkasan-faktur');
        const totalFaktur = formFaktur.querySelector('#totalFaktur');
        const dock = formFaktur.querySelector('[data-faktur-dock]');
        const totalPonsel = dock?.querySelector('[data-faktur-total-ponsel]');
        const jumlahBaris = formFaktur.querySelector('#jumlahBarisFaktur');
        const jumlahUnit = formFaktur.querySelector('#jumlahUnitFaktur');
        const pelangganRingkas = formFaktur.querySelector('#pelangganFaktur');
        const caraBayarRingkas = formFaktur.querySelector('#caraBayarFaktur');
        const galatForm = formFaktur.querySelector('.faktur-galat-form');

        function bacaBarang(elemen) {
            const produk = elemen.querySelector('[data-produk]');
            const qty = elemen.querySelector('[data-qty]');
            return { elemen, produk, qty };
        }

        function semuaBarang() {
            return Array.from(wadahBarang.querySelectorAll('[data-item]'), bacaBarang);
        }

        function hapusGalatBarang(elemen) {
            elemen.removeAttribute('aria-describedby');
            elemen.querySelector('[data-faktur-galat]')?.remove();
        }

        function perbaruiIndeksFaktur() {
            const baris = semuaBarang();
            baris.forEach(({ elemen, produk, qty }, indeks) => {
                for (const input of [produk, qty]) {
                    input.name = input.name.replace(/\[\d+\]/, '[' + indeks + ']');
                    input.id = input.name.replace(/[\[\]]/g, '');
                }

                const nomor = indeks + 1;
                elemen.setAttribute('aria-label', 'Barang baris ' + nomor);
                produk.setAttribute('aria-label', 'Produk baris ' + nomor);
                qty.setAttribute('aria-label', 'Kuantitas baris ' + nomor);
                elemen.querySelector('[data-ubah-kuantitas="-1"]').setAttribute('aria-label', 'Kurangi kuantitas baris ' + nomor);
                elemen.querySelector('[data-ubah-kuantitas="1"]').setAttribute('aria-label', 'Tambah kuantitas baris ' + nomor);
                const hapus = baris.length > 1 ? 'Hapus' : 'Kosongkan';
                elemen.querySelector('[data-hapus-barang]').setAttribute('aria-label', hapus + ' barang baris ' + nomor);

                const galat = elemen.querySelector('[data-faktur-galat]');
                if (galat) {
                    galat.id = 'galat-barang-' + indeks;
                    elemen.setAttribute('aria-describedby', galat.id);
                }
                segarkanSatuDropdown(produk);
            });
        }

        function kosongkanBarang({ elemen, produk, qty }) {
            produk.value = '';
            qty.value = '';
            hapusGalatBarang(elemen);
        }

        function fokusPilihan(select) {
            (select.parentElement.querySelector('.erp-select-trigger') || select).focus();
        }

        function perbaruiRingkasanFaktur() {
            const barang = semuaBarang().map(({ elemen, produk, qty }) => ({
                elemen,
                qty,
                idProduk: produk.value,
                opsi: produk.selectedOptions[0],
                kuantitas: qty.validity.valid && qty.valueAsNumber > 0 ? BigInt(qty.valueAsNumber) : 0n
            }));
            const jumlahPerProduk = new Map();

            for (const { idProduk, kuantitas } of barang) {
                if (idProduk) jumlahPerProduk.set(idProduk, (jumlahPerProduk.get(idProduk) || 0n) + kuantitas);
            }

            let total = 0n;
            let unit = 0n;
            let barisTerisi = 0;
            for (const { elemen, qty, idProduk, opsi, kuantitas } of barang) {
                const harga = nilaiSen(opsi?.dataset.harga || '');
                const subtotal = harga * kuantitas;
                const lengkap = Boolean(idProduk) && kuantitas > 0n;
                elemen.querySelector('[data-ubah-kuantitas="-1"]').disabled = kuantitas <= BigInt(qty.min);
                elemen.querySelector('[data-ubah-kuantitas="1"]').disabled = kuantitas >= BigInt(qty.max);
                elemen.querySelector('[data-harga-item]').textContent = idProduk ? rupiahSen(harga) : '—';
                elemen.querySelector('[data-subtotal-item]').textContent = lengkap ? rupiahSen(subtotal) : '—';

                const stok = BigInt(opsi?.dataset.stok || '0');
                const stokItem = elemen.querySelector('[data-stok-item]');
                const melebihiStok = (jumlahPerProduk.get(idProduk) || 0n) > stok;
                const stokHabis = Boolean(idProduk) && stok === 0n;
                const satuan = opsi?.dataset.satuan || 'unit';
                stokItem.hidden = !idProduk;
                stokItem.classList.toggle('faktur-stok-kurang', stokHabis || melebihiStok);
                stokItem.textContent = stokHabis ? 'Stok habis' : (melebihiStok ? 'Jumlah melebihi stok ' : 'Stok tersedia ') +
                    formatBilangan.format(stok) + ' ' + satuan;

                if (lengkap) {
                    total += subtotal;
                    unit += kuantitas;
                    barisTerisi++;
                    hapusGalatBarang(elemen);
                }
            }

            const totalTampil = rupiahSen(total);
            if (totalFaktur.textContent !== totalTampil) totalFaktur.textContent = totalTampil;
            if (totalPonsel) totalPonsel.textContent = totalTampil;
            jumlahBaris.textContent = formatBilangan.format(barisTerisi);
            jumlahUnit.textContent = formatBilangan.format(unit);
            pelangganRingkas.textContent = pelanggan.selectedOptions[0]?.dataset.nama || '—';
            caraBayarRingkas.textContent = formFaktur.querySelector('[name="caraBayar"]:checked')?.dataset.label || '—';
            if (galatForm) galatForm.hidden = !formFaktur.querySelector('.faktur-galat:not([hidden])');
        }

        // Form HTML tetap memiliki lima baris awal ketika JavaScript tidak aktif.
        for (const { elemen, produk, qty } of semuaBarang().slice(1).reverse()) {
            if (produk.value || qty.value || elemen.querySelector('[data-faktur-galat]')) break;
            elemen.remove();
        }

        formFaktur.classList.add('faktur-siap');
        for (const elemen of formFaktur.querySelectorAll('[data-faktur-hitung], [data-hapus-barang]')) elemen.hidden = false;
        perbaruiIndeksFaktur();

        if (dock && 'IntersectionObserver' in window) {
            const pemantau = new IntersectionObserver(([entri]) => {
                dock.hidden = entri.isIntersecting;
            }, { rootMargin: '0px 0px -48px 0px' });
            pemantau.observe(ringkasan);
        }

        tambahBarang?.addEventListener('click', () => {
            tutupSemuaDropdown();
            const elemen = wadahBarang.firstElementChild.cloneNode(true);
            elemen.classList.remove('baris-dropdown-aktif');
            const barang = bacaBarang(elemen);
            kosongkanBarang(barang);
            wadahBarang.appendChild(elemen);
            pasangSemuaDropdownKustom(elemen);
            perbaruiIndeksFaktur();
            perbaruiRingkasanFaktur();
            fokusPilihan(barang.produk);
        });

        wadahBarang.addEventListener('click', (event) => {
            const ubah = event.target.closest('[data-ubah-kuantitas]');
            if (ubah) {
                const qty = ubah.closest('[data-item]').querySelector('[data-qty]');
                if (ubah.dataset.ubahKuantitas === '1') qty.stepUp();
                else qty.stepDown();
                qty.dispatchEvent(new Event('input', { bubbles: true }));
                return;
            }

            const hapus = event.target.closest('[data-hapus-barang]');
            if (!hapus) return;

            tutupSemuaDropdown();
            const elemen = hapus.closest('[data-item]');
            const daftar = semuaBarang();
            const indeks = daftar.findIndex((baris) => baris.elemen === elemen);
            const barang = daftar[indeks];
            if (daftar.length === 1) {
                kosongkanBarang(barang);
                segarkanSatuDropdown(barang.produk);
                fokusPilihan(barang.produk);
            } else {
                elemen.remove();
                perbaruiIndeksFaktur();
                fokusPilihan((daftar[indeks + 1] || daftar[indeks - 1]).produk);
            }
            perbaruiRingkasanFaktur();
        });

        pelanggan.addEventListener('invalid', (event) => {
            event.preventDefault();
            pelanggan.setAttribute('aria-invalid', 'true');
            pelanggan.setAttribute('aria-describedby', galatPelanggan.id);
            galatPelanggan.hidden = false;
            segarkanSatuDropdown(pelanggan);
            fokusPilihan(pelanggan);
        });

        pelanggan.addEventListener('change', () => {
            if (pelanggan.value) {
                galatPelanggan.hidden = true;
                pelanggan.removeAttribute('aria-invalid');
                pelanggan.removeAttribute('aria-describedby');
                segarkanSatuDropdown(pelanggan);
            }
            perbaruiRingkasanFaktur();
        });

        wadahBarang.addEventListener('input', (event) => {
            if (event.target.matches('[data-qty]')) perbaruiRingkasanFaktur();
        });
        wadahBarang.addEventListener('change', (event) => {
            if (event.target.matches('[data-produk], [data-qty]')) perbaruiRingkasanFaktur();
        });
        formFaktur.addEventListener('change', (event) => {
            if (event.target.name === 'caraBayar') perbaruiRingkasanFaktur();
        });

        perbaruiRingkasanFaktur();
        window.addEventListener('pageshow', perbaruiRingkasanFaktur);
    }

    // ------------------------------------------------------ konfirmasi tindakan
    document.querySelectorAll('form[data-konfirmasi]').forEach((form) => {
        form.addEventListener('submit', (e) => {
            if (!window.confirm(form.dataset.konfirmasi)) e.preventDefault();
        });
    });
})();
