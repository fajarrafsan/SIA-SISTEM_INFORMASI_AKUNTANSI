'use strict';

const navigatorAkun = document.getElementById('bb-navigator');
if (navigatorAkun) {
    const ruangTerbatas = window.matchMedia('(max-width: 1189px)');
    const daftar = navigatorAkun.querySelector('.bb-daftar-akun');
    const akunAktif = daftar.querySelector('[aria-current="true"]')?.closest('li');

    function tampilkanAkunAktif() {
        if (navigatorAkun.open && akunAktif && !akunAktif.hidden) {
            const batasBawah = akunAktif.offsetTop + akunAktif.offsetHeight + 9;
            if (batasBawah > daftar.scrollTop + daftar.clientHeight) {
                daftar.scrollTop = batasBawah - daftar.clientHeight;
            }
        }
    }

    navigatorAkun.addEventListener('toggle', tampilkanAkunAktif);
    navigatorAkun.open = !ruangTerbatas.matches;
    tampilkanAkunAktif();
    ruangTerbatas.addEventListener('change', (event) => { navigatorAkun.open = !event.matches; });
}
