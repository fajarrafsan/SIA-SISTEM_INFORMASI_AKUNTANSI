const tombolLihat = document.querySelector('[data-lihat]');
const sandi = document.getElementById('password');
const caps = document.querySelector('[data-caps]');
const meter = document.querySelector('[data-sandi-meter]');

if (sandi && tombolLihat) {
    tombolLihat.hidden = false;
    tombolLihat.addEventListener('click', () => {
        const tampil = sandi.type === 'password';
        sandi.type = tampil ? 'text' : 'password';
        tombolLihat.textContent = tampil ? 'Sembunyikan' : 'Lihat';
        tombolLihat.setAttribute('aria-label', tampil ? 'Sembunyikan kata sandi' : 'Lihat kata sandi');
    });
}

if (sandi && caps) {
    const periksaCapsLock = (event) => {
        caps.hidden = !event.getModifierState('CapsLock');
    };
    sandi.addEventListener('keydown', periksaCapsLock);
    sandi.addEventListener('keyup', periksaCapsLock);
    sandi.addEventListener('blur', () => { caps.hidden = true; });
}

if (sandi && meter) {
    const petunjuk = document.getElementById('sandi-petunjuk');
    const teksAwal = petunjuk.textContent;
    const perbaruiSaran = () => {
        const panjang = Array.from(sandi.value).length;
        const cukup = panjang >= meter.max;
        meter.hidden = panjang === 0;
        meter.value = panjang;
        meter.classList.toggle('is-cukup', cukup);
        const teks = cukup ? 'Panjang yang disarankan tercapai.' : teksAwal;
        if (petunjuk.textContent !== teks) petunjuk.textContent = teks;
    };
    sandi.addEventListener('input', perbaruiSaran);
    window.addEventListener('pageshow', perbaruiSaran);
    perbaruiSaran();
}

document.querySelectorAll('.auth-form').forEach((form) => {
    const tombol = form.querySelector('[data-proses]');
    const label = tombol.querySelector('span');
    const teksAwal = label.textContent;

    form.addEventListener('submit', (event) => {
        if (tombol.disabled) {
            event.preventDefault();
            return;
        }
        label.textContent = tombol.dataset.proses;
        tombol.disabled = true;
    });

    window.addEventListener('pageshow', () => {
        label.textContent = teksAwal;
        tombol.disabled = false;
    });
});
