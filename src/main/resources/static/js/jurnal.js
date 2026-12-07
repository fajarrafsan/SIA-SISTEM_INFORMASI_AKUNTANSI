for (const panel of document.querySelectorAll('[data-pencarian-jurnal]')) {
    const input = panel.querySelector('[data-cari-jurnal]');
    if (!input) continue;

    const jumlah = panel.querySelector('[data-jumlah-jurnal]');
    const hasil = panel.querySelector('[data-hasil-jurnal]');
    const kosong = panel.querySelector('[data-kosong-jurnal]');
    const satuan = panel.dataset.satuan;
    const item = Array.from(hasil.querySelectorAll('[data-item-jurnal]'), (elemen) => {
        const akun = Array.from(elemen.querySelectorAll('[data-cari-akun]'), (sel) => sel.textContent);
        const teks = [elemen.dataset.itemJurnal, ...akun].join(' ').toLocaleLowerCase('id-ID');
        return { elemen, teks };
    });

    function saring() {
        const kata = input.value.toLocaleLowerCase('id-ID').trim().split(/\s+/).filter(Boolean);
        let tampil = 0;
        for (const { elemen, teks } of item) {
            const cocok = kata.every((bagian) => teks.includes(bagian));
            elemen.hidden = !cocok;
            if (cocok) tampil++;
        }
        jumlah.textContent = kata.length ? `${tampil} dari ${item.length} ${satuan}` : `${item.length} ${satuan}`;
        hasil.hidden = tampil === 0;
        kosong.hidden = tampil > 0;
    }

    input.addEventListener('input', saring);
    panel.querySelector('[data-bersihkan-jurnal]').addEventListener('click', () => {
        input.value = '';
        saring();
        input.focus();
    });
    panel.querySelector('[data-pencarian-kontrol]').hidden = false;
    saring();
    window.addEventListener('pageshow', saring);
}

const pilihPeriode = document.getElementById('pilihPeriodeJurnal');
if (pilihPeriode) {
    document.addEventListener('click', (event) => {
        if (pilihPeriode.open && !pilihPeriode.contains(event.target)) pilihPeriode.open = false;
    });
    pilihPeriode.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && pilihPeriode.open) {
            pilihPeriode.open = false;
            pilihPeriode.querySelector('summary').focus();
        }
    });
}

function bukaEntriTujuan() {
    const target = document.getElementById(window.location.hash.slice(1));
    const entri = target?.closest('.jurnal-entri');
    if (entri) entri.open = true;
}

bukaEntriTujuan();
window.addEventListener('hashchange', bukaEntriTujuan);

const formJurnal = document.getElementById('formJurnal');
if (formJurnal) {
    const tanggal = formJurnal.querySelector('#tanggal');
    const tipe = formJurnal.querySelector('#tipe');
    const kodeBukti = formJurnal.querySelector('#kodeBuktiPreview');
    const keterangan = formJurnal.querySelector('#keterangan');
    const contohKeterangan = formJurnal.querySelector('[data-contoh-keterangan]');

    function perbaruiKodeBukti() {
        const kode = tipe.selectedOptions[0]?.dataset.kodeBukti;
        kodeBukti.textContent = kode && tanggal.value
            ? kode + '-' + tanggal.value.slice(0, -3) + '-XXXX'
            : 'Otomatis saat disimpan';
    }

    tanggal.addEventListener('change', perbaruiKodeBukti);
    tipe.addEventListener('change', perbaruiKodeBukti);
    perbaruiKodeBukti();
    contohKeterangan.hidden = false;
    for (const tombol of contohKeterangan.querySelectorAll('[data-isi-ket]')) {
        tombol.addEventListener('click', () => {
            keterangan.value = tombol.dataset.isiKet;
            contohKeterangan.open = false;
            keterangan.focus();
        });
    }
    window.addEventListener('pageshow', perbaruiKodeBukti);
}
