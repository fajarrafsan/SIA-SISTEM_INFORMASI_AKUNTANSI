'use strict';

for (const panel of document.querySelectorAll('[data-saring]')) {
    const kontrol = panel.querySelector('[data-saring-kontrol]');
    if (!kontrol) continue;

    const input = kontrol.querySelector('[data-saring-input]');
    const tipe = kontrol.querySelector('[data-saring-tipe]');
    const jumlah = panel.querySelector('[data-saring-jumlah]');
    const hasil = panel.querySelector('[data-saring-hasil]');
    const kosong = panel.querySelector('[data-saring-kosong]');
    const satuan = panel.dataset.saring;
    const item = Array.from(panel.querySelectorAll('[data-saring-item]'), (elemen) => ({
        elemen,
        teks: elemen.dataset.saringItem.toLocaleLowerCase('id-ID')
    }));

    function saring() {
        const kata = input.value.trim().toLocaleLowerCase('id-ID').split(/\s+/).filter(Boolean);
        const jenis = tipe?.value;
        let tampil = 0;
        for (const { elemen, teks } of item) {
            const cocokTipe = !jenis || jenis === elemen.dataset.tipe;
            const cocok = cocokTipe && kata.every((bagian) => teks.includes(bagian));
            elemen.hidden = !cocok;
            if (cocok) tampil++;
        }

        const keterangan = kata.length || jenis
            ? tampil + ' dari ' + item.length + ' ' + satuan
            : tampil + ' ' + satuan;
        if (jumlah.textContent !== keterangan) jumlah.textContent = keterangan;
        if (hasil) hasil.hidden = tampil === 0;
        kosong.hidden = tampil > 0;
    }

    input.addEventListener('input', saring);
    tipe?.addEventListener('change', saring);
    kosong.querySelector('[data-saring-reset]').addEventListener('click', () => {
        input.value = '';
        if (tipe) tipe.value = '';
        saring();
        input.focus();
    });
    kontrol.hidden = false;
    saring();
    window.addEventListener('pageshow', saring);
}
