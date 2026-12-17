package com.projekan.akuntansi.services;

/** Login ditolak, beserta alasannya agar web dan aplikasi HP bisa memberi petunjuk yang tepat. */
public class GagalMasukException extends RuntimeException {

    public enum Alasan {
        SALAH("Username atau password salah."),
        BELUM_VERIFIKASI("Email belum diverifikasi. Buka tautan verifikasi yang dikirim ke email Anda, "
                + "atau minta kirim ulang tautannya."),
        MENUNGGU("Akun Anda belum disetujui. Minta manajer menyetujuinya di menu Staf, lalu masuk lagi."),
        DICABUT("Akses akun ini sudah dicabut. Hubungi manajer bila Anda masih membutuhkannya.");

        private final String pesan;

        Alasan(String pesan) {
            this.pesan = pesan;
        }
    }

    private final Alasan alasan;

    public GagalMasukException(Alasan alasan) {
        super(alasan.pesan);
        this.alasan = alasan;
    }

    public Alasan getAlasan() {
        return alasan;
    }
}
