'use strict';

const konfirmasiTutupBuku = document.querySelector('.tutup-konfirmasi');
if (konfirmasiTutupBuku) {
    const ringkasan = konfirmasiTutupBuku.querySelector('summary');
    const form = konfirmasiTutupBuku.querySelector('[data-proses-penutupan]');
    const tombolBatal = form.querySelector('[data-batal-penutupan]');
    const tombolSimpan = form.querySelector('[type="submit"]');
    const labelAwal = tombolSimpan.textContent;

    function batalkan() {
        konfirmasiTutupBuku.open = false;
        ringkasan.focus();
    }

    tombolBatal.hidden = false;
    tombolBatal.addEventListener('click', batalkan);
    konfirmasiTutupBuku.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !konfirmasiTutupBuku.open || tombolSimpan.disabled) return;
        event.preventDefault();
        batalkan();
    });

    form.addEventListener('submit', (event) => {
        if (tombolSimpan.disabled) {
            event.preventDefault();
            return;
        }
        tombolSimpan.disabled = true;
        tombolBatal.disabled = true;
        tombolSimpan.textContent = 'Memproses…';
    });

    window.addEventListener('pageshow', () => {
        tombolSimpan.disabled = false;
        tombolBatal.disabled = false;
        tombolSimpan.textContent = labelAwal;
    });
}
