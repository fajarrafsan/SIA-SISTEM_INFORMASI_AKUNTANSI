'use strict';

const pemilihLaporan = document.querySelector('.laporan-pemilih');
if (pemilihLaporan) {
    document.addEventListener('click', (event) => {
        if (pemilihLaporan.open && !pemilihLaporan.contains(event.target)) pemilihLaporan.open = false;
    });
    pemilihLaporan.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !pemilihLaporan.open) return;
        event.preventDefault();
        pemilihLaporan.open = false;
        pemilihLaporan.querySelector('summary').focus();
    });
}
