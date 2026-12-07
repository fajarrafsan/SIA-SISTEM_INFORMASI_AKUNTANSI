const penyaring = document.getElementById('penyaring-akun');
if (penyaring) {
    const tabel = document.getElementById('tabelAkun');
    const daftar = Array.from(tabel.tBodies[0].rows, (baris) => ({
        baris,
        tipe: baris.dataset.tipe,
        status: baris.dataset.aktif === 'true' ? 'aktif' : 'nonaktif',
        kontra: baris.dataset.kontra === 'true',
        teks: baris.dataset.cari.toLocaleLowerCase('id-ID')
    }));
    const cari = document.getElementById('cariAkun');
    const status = document.getElementById('filterStatus');
    const kontra = document.getElementById('filterKontra');
    const pilihanTipe = penyaring.querySelectorAll('.coa-type-filter');
    const jumlahHasil = document.getElementById('jumlah-hasil-akun');
    const tanpaHasil = document.getElementById('kosongFilter');
    const aturUlang = document.getElementById('resetFilterAkun');
    let tipeAktif = '';

    function saringAkun() {
        const kata = cari.value.trim().toLocaleLowerCase('id-ID').split(/\s+/).filter(Boolean);
        const sedangDisaring = Boolean(tipeAktif || status.value || kontra.checked || kata.length);
        let jumlah = 0;

        daftar.forEach((akun) => {
            const cocok = (!tipeAktif || akun.tipe === tipeAktif)
                && (!status.value || akun.status === status.value)
                && (!kontra.checked || akun.kontra)
                && kata.every((kunci) => akun.teks.includes(kunci));
            akun.baris.hidden = !cocok;
            if (cocok) jumlah += 1;
        });

        pilihanTipe.forEach((tombol) => tombol.setAttribute('aria-pressed', String(tombol.dataset.tipe === tipeAktif)));
        jumlahHasil.textContent = sedangDisaring
            ? `${jumlah} dari ${daftar.length} akun`
            : `${daftar.length} akun terdaftar`;
        tabel.hidden = jumlah === 0;
        tanpaHasil.hidden = jumlah > 0;
        aturUlang.hidden = !sedangDisaring;
    }

    pilihanTipe.forEach((tombol) => tombol.addEventListener('click', () => {
        tipeAktif = tombol.dataset.tipe;
        saringAkun();
    }));
    cari.addEventListener('input', saringAkun);
    status.addEventListener('change', saringAkun);
    kontra.addEventListener('change', saringAkun);
    aturUlang.addEventListener('click', () => {
        tipeAktif = '';
        cari.value = '';
        status.value = '';
        kontra.checked = false;
        saringAkun();
        cari.focus();
    });
    penyaring.hidden = false;
    saringAkun();
    window.addEventListener('pageshow', saringAkun);
}

const editor = document.getElementById('form-akun');
if (editor) {
    const tipe = editor.querySelector('#tipeAkun');
    const saldo = editor.querySelector('#saldoNormal');
    const kode = editor.querySelector('#noReff');
    const bantuanKode = editor.querySelector('#bantuanKode');
    const kontraForm = editor.querySelector('#kontraForm');
    const tautanTutup = editor.querySelector('#tutup-editor-akun');

    function perbaruiPetunjuk(pilihSaldo) {
        const opsi = tipe.selectedOptions[0];
        const { awalan, saldo: saldoUmum } = opsi.dataset;
        if (pilihSaldo && saldoUmum) saldo.value = saldoUmum;
        kontraForm.hidden = !(saldoUmum && saldo.value && saldo.value !== saldoUmum);
        bantuanKode.textContent = awalan ? `Gunakan awalan angka ${awalan}.` : 'Awalan 1–5 sesuai klasifikasi.';
        kode.placeholder = awalan ? `Contoh ${awalan}11` : 'Contoh 111';
    }

    tipe.addEventListener('change', () => perbaruiPetunjuk(true));
    saldo.addEventListener('change', () => perbaruiPetunjuk(false));
    perbaruiPetunjuk(false);

    if (typeof editor.showModal === 'function') {
        editor.removeAttribute('open');
        editor.showModal();
        const fokusAwal = editor.querySelector('[aria-invalid=true]') || tipe;
        fokusAwal.focus();
        editor.addEventListener('cancel', (event) => {
            event.preventDefault();
            window.location.replace(tautanTutup.href);
        });
    }
}
