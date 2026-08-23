
    // Fungsi untuk membuka form pop-up
    function openForm() {
        document.getElementById('popupForm').style.display = 'flex';
        document.getElementById('formTitle').innerText = 'Tambah Akun';
        // document.getElementById('accountForm').action = '/akun/tambah';  // URL untuk tambah akun
        document.getElementById('noReff').value = '';
        document.getElementById('namaReff').value = '';
        document.getElementById('keteranganReff').value = '';
    }

    // Fungsi untuk membuka form pop-up untuk edit
    function openFormEdit(accountId) {
        // Dapatkan data akun berdasarkan accountId (bisa menggunakan Ajax atau pre-fill dengan Thymeleaf)
        // Misalnya:
        document.getElementById('noReff').value = akun.noReff;
        document.getElementById('namaReff').value = akun.namaReff;
        document.getElementById('keteranganReff').value = akun.keterangan;
        document.getElementById('popupForm').style.display = 'flex';
        document.getElementById('formTitle').innerText = 'Edit Akun';
        // document.getElementById('accountForm').action = '/akun/edit/' + accountId;  // URL untuk edit akun
    }

    // Fungsi untuk menutup form pop-up
    function closeForm() {
        document.getElementById('popupForm').style.display = 'none';
    }

