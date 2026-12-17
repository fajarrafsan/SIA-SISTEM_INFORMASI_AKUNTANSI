'use strict';

for (const tautan of document.querySelectorAll('[data-buka-form-master]')) {
    const editor = document.getElementById(tautan.hash.slice(1));
    const tombolTutup = editor?.querySelector('[data-tutup-form-master]');
    if (typeof editor?.showModal !== 'function' || !tombolTutup) continue;

    const kolomGalat = editor.querySelector('[aria-invalid="true"]');
    const fokusAwal = kolomGalat || editor.querySelector('input:not([type="hidden"])');

    function bukaForm() {
        editor.showModal();
        fokusAwal?.focus();
    }

    editor.removeAttribute('open');
    tautan.setAttribute('aria-haspopup', 'dialog');
    tautan.setAttribute('aria-controls', editor.id);
    tombolTutup.hidden = false;
    tautan.addEventListener('click', (event) => {
        event.preventDefault();
        bukaForm();
    });
    tombolTutup.addEventListener('click', () => editor.close());
    editor.addEventListener('close', () => tautan.focus());

    if (kolomGalat || window.location.hash === tautan.hash) bukaForm();
}

// Halaman ubah: formnya langsung terbuka, dan menutupnya kembali ke daftar.
const formUbah = document.querySelector('dialog[data-kembali]');
if (typeof formUbah?.showModal === 'function') {
    const tombolTutup = formUbah.querySelector('[data-tutup-form-master]');
    formUbah.removeAttribute('open');
    tombolTutup.hidden = false;
    tombolTutup.addEventListener('click', () => formUbah.close());
    formUbah.addEventListener('close', () => { window.location.href = formUbah.dataset.kembali; });
    formUbah.showModal();
    (formUbah.querySelector('[aria-invalid="true"]') || formUbah.querySelector('input:not([type="hidden"])')).focus();
}
