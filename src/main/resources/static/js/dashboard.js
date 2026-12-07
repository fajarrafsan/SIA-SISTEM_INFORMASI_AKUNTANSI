const pemilihPeriode = document.getElementById('periode-dashboard');

document.addEventListener('click', (event) => {
    if (pemilihPeriode.open && !pemilihPeriode.contains(event.target)) {
        pemilihPeriode.open = false;
    }
});

pemilihPeriode.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && pemilihPeriode.open) {
        pemilihPeriode.open = false;
        pemilihPeriode.querySelector('summary').focus();
    }
});
