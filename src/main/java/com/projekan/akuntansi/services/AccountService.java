package com.projekan.akuntansi.services;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.AccountRepository;
import com.projekan.akuntansi.repository.JurnalUmumRepository;

@Service
public class AccountService {

    private final AccountRepository accountRepository;
    private final JurnalUmumRepository jurnalUmumRepository;

    public AccountService(AccountRepository accountRepository, JurnalUmumRepository jurnalUmumRepository) {
        this.accountRepository = accountRepository;
        this.jurnalUmumRepository = jurnalUmumRepository;
    }

    /** Membuat bagan akun standar untuk pengguna yang baru mendaftar. */
    @Transactional
    public void siapkanBaganAkunStandar(User user) {
        if (accountRepository.countByUser(user) > 0) {
            return;
        }
        for (BaganAkunStandar.Definisi d : BaganAkunStandar.daftar()) {
            Account account = new Account();
            account.setNoReff(d.noReff());
            account.setNamaReff(d.nama());
            account.setKeterangan(d.keterangan());
            account.setTipeAkun(d.tipe());
            account.setSaldoNormal(d.saldoNormal());
            account.setAktif(true);
            account.setUser(user);
            accountRepository.save(account);
        }
    }

    /**
     * Akun baku yang dibutuhkan fitur baru tetapi belum dimiliki pengguna lama,
     * misalnya Saldo Deposit. Dicari dulu menurut namanya, lalu menurut
     * nomornya; bila belum ada, dibuat dengan nomor baku atau nomor kosong
     * berikutnya dalam kelompok yang sama, agar tidak menimpa akun buatan
     * pengguna yang kebetulan memakai nomor itu.
     */
    @Transactional
    public Account pastikanAkunBaku(User user, String noReff) {
        BaganAkunStandar.Definisi d = BaganAkunStandar.cari(noReff)
                .orElseThrow(() -> new IllegalArgumentException("Bukan akun baku: " + noReff));

        java.util.Optional<Account> menurutNama = accountRepository.findByUserAndNamaReff(user, d.nama());
        if (menurutNama.isPresent()) {
            return menurutNama.get();
        }
        java.util.Optional<Account> menurutNomor = accountRepository.findByUserAndNoReff(user, noReff);
        if (menurutNomor.isPresent() && menurutNomor.get().getNamaReff().equalsIgnoreCase(d.nama())) {
            return menurutNomor.get();
        }

        String nomor = null;
        int awal = Integer.parseInt(noReff);
        for (int n = awal; n < (awal / 10 + 1) * 10; n++) {
            if (!accountRepository.existsByUserAndNoReff(user, String.valueOf(n))) {
                nomor = String.valueOf(n);
                break;
            }
        }
        if (nomor == null) {
            throw new AkuntansiException("Tidak ada nomor akun kosong untuk " + d.nama()
                    + ". Tambahkan akun " + d.nama() + " secara manual di Data Akun.");
        }

        Account account = new Account();
        account.setNoReff(nomor);
        account.setNamaReff(d.nama());
        account.setKeterangan(d.keterangan());
        account.setTipeAkun(d.tipe());
        account.setSaldoNormal(d.saldoNormal());
        account.setAktif(true);
        account.setUser(user);
        return accountRepository.save(account);
    }

    /** Seperti {@link #pastikanAkunBaku} tetapi hanya mencari, tanpa membuat. */
    public java.util.Optional<Account> cariAkunBakuMenurutNama(User user, String noReff) {
        return BaganAkunStandar.cari(noReff)
                .flatMap(d -> accountRepository.findByUserAndNamaReff(user, d.nama()))
                .or(() -> accountRepository.findByUserAndNoReff(user, noReff)
                        .filter(a -> BaganAkunStandar.cari(noReff)
                                .map(d -> d.nama().equalsIgnoreCase(a.getNamaReff())).orElse(false)));
    }

    public List<Account> semuaAkun(User user) {
        return accountRepository.findByUserOrderByNoReffAsc(user);
    }

    /** Hanya akun aktif yang boleh dipilih saat mencatat jurnal. */
    public List<Account> akunAktif(User user) {
        return accountRepository.findByUserAndAktifTrueOrderByNoReffAsc(user);
    }

    public List<Account> akunBertipe(User user, TipeAkun tipe) {
        return accountRepository.findByUserAndTipeAkunOrderByNoReffAsc(user, tipe);
    }

    /** Akun baku yang dirujuk modul penjualan dan proses penutupan. */
    public Account akunBaku(User user, String noReff) {
        return accountRepository.findByUserAndNoReff(user, noReff)
                .orElseThrow(() -> new AkuntansiException(
                        "Akun dengan nomor " + noReff + " belum ada di bagan akun Anda. "
                                + "Buka Data Akun lalu tambahkan akun tersebut terlebih dahulu."));
    }

    /**
     * Mencari akun baku tanpa melempar galat. Dipakai laporan, yang tetap harus
     * bisa tampil meskipun pengguna lama belum memiliki akun tertentu.
     */
    public java.util.Optional<Account> cariAkunBaku(User user, String noReff) {
        return accountRepository.findByUserAndNoReff(user, noReff);
    }

    /** Akun milik pengguna yang sedang login; menolak akses ke akun pengguna lain. */
    public Account akunMilik(User user, Long id) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new AkuntansiException("Akun tidak ditemukan."));
        if (account.getUser() == null || !account.getUser().getId().equals(user.getId())) {
            throw new AkuntansiException("Anda tidak memiliki akses ke akun ini.");
        }
        return account;
    }

    @Transactional
    public void simpanBaru(User user, Account account) {
        if (accountRepository.existsByUserAndNoReff(user, account.getNoReff())) {
            throw new KodeAkunException(
                    "Nomor akun " + account.getNoReff() + " sudah dipakai. Gunakan nomor lain.");
        }
        validasiNomorSesuaiTipe(account);
        account.setUser(user);
        account.setAktif(true);
        accountRepository.save(account);
    }

    @Transactional
    public void perbarui(User user, Long id, Account perubahan) {
        Account account = akunMilik(user, id);

        boolean nomorBerubah = !account.getNoReff().equals(perubahan.getNoReff());
        if (nomorBerubah && accountRepository.existsByUserAndNoReff(user, perubahan.getNoReff())) {
            throw new KodeAkunException(
                    "Nomor akun " + perubahan.getNoReff() + " sudah dipakai. Gunakan nomor lain.");
        }
        validasiNomorSesuaiTipe(perubahan);

        account.setNoReff(perubahan.getNoReff());
        account.setNamaReff(perubahan.getNamaReff());
        account.setKeterangan(perubahan.getKeterangan());
        account.setTipeAkun(perubahan.getTipeAkun());
        account.setSaldoNormal(perubahan.getSaldoNormal());
        accountRepository.save(account);
    }

    /**
     * Menonaktifkan akun, bukan menghapusnya, bila akun sudah pernah dipakai
     * mencatat jurnal. Riwayat pembukuan harus tetap dapat ditelusuri, sehingga
     * penghapusan permanen hanya diizinkan untuk akun yang belum tersentuh.
     */
    @Transactional
    public String hapusAtauNonaktifkan(User user, Long id) {
        Account account = akunMilik(user, id);

        if (jurnalUmumRepository.existsByAccount(account)) {
            account.setAktif(false);
            accountRepository.save(account);
            return "Akun " + account.getLabel() + " sudah dipakai di jurnal, "
                    + "jadi dinonaktifkan agar riwayatnya tetap utuh.";
        }

        accountRepository.delete(account);
        return "Akun " + account.getLabel() + " berhasil dihapus.";
    }

    @Transactional
    public void aktifkan(User user, Long id) {
        Account account = akunMilik(user, id);
        account.setAktif(true);
        accountRepository.save(account);
    }

    /**
     * Nomor akun mengikuti rentang baku sesuai tipenya. Aturan ini yang membuat
     * neraca saldo terurut sesuai urutan penyajian laporan.
     */
    private void validasiNomorSesuaiTipe(Account account) {
        if (account.getTipeAkun() == null || account.getNoReff() == null || account.getNoReff().isBlank()) {
            return;
        }
        char diharapkan = account.getTipeAkun().digitAwal();
        char sebenarnya = account.getNoReff().trim().charAt(0);
        if (sebenarnya != diharapkan) {
            throw new KodeAkunException(String.format(
                    "Nomor akun bertipe %s harus diawali angka %c (contoh: %c11), bukan %c.",
                    account.getTipeAkun().getLabel(), diharapkan, diharapkan, sebenarnya));
        }
    }

    public static class KodeAkunException extends AkuntansiException {
        public KodeAkunException(String message) {
            super(message);
        }
    }
}
