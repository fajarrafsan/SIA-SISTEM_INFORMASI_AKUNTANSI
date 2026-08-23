package com.projekan.akuntansi.models;

/**
 * Klasifikasi akun dalam persamaan akuntansi.
 *
 * <p>
 * Tipe akun menentukan laporan mana yang memuat akun tersebut, dan apakah akun
 * ikut ditutup pada akhir periode. Tipe akun sengaja dipisah dari
 * {@link SaldoNormal}, karena keduanya tidak selalu sejalan: Akumulasi
 * Penyusutan bertipe ASET tetapi bersaldo normal kredit, dan Prive bertipe
 * EKUITAS tetapi bersaldo normal debit.
 */
public enum TipeAkun {

    ASET("Aset", SaldoNormal.DEBIT),
    KEWAJIBAN("Kewajiban", SaldoNormal.KREDIT),
    EKUITAS("Ekuitas", SaldoNormal.KREDIT),
    PENDAPATAN("Pendapatan", SaldoNormal.KREDIT),
    BEBAN("Beban", SaldoNormal.DEBIT);

    private final String label;
    private final String saldoNormalUmum;

    TipeAkun(String label, SaldoNormal saldoNormalUmum) {
        this.label = label;
        this.saldoNormalUmum = saldoNormalUmum.name();
    }

    public String getLabel() {
        return label;
    }

    /** Saldo normal yang lazim untuk tipe ini; dipakai sebagai usulan awal saja. */
    public SaldoNormal saldoNormalUmum() {
        return SaldoNormal.valueOf(saldoNormalUmum);
    }

    /**
     * Akun riil (permanen) muncul di neraca dan saldonya dibawa ke periode
     * berikutnya.
     */
    public boolean isRiil() {
        return this == ASET || this == KEWAJIBAN || this == EKUITAS;
    }

    /**
     * Akun nominal (temporer) muncul di laba rugi dan ditutup ke ekuitas pada
     * akhir periode.
     */
    public boolean isNominal() {
        return this == PENDAPATAN || this == BEBAN;
    }

    /** Digit pertama nomor akun yang baku untuk tipe ini. */
    public char digitAwal() {
        switch (this) {
            case ASET:
                return '1';
            case KEWAJIBAN:
                return '2';
            case EKUITAS:
                return '3';
            case PENDAPATAN:
                return '4';
            default:
                return '5';
        }
    }
}
