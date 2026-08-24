package com.projekan.akuntansi.models;

import java.util.Collection;
import java.util.EnumSet;

/**
 * Tahapan penyajian neraca saldo dalam siklus akuntansi.
 *
 * <p>
 * Ketiga tahap dihitung dari data yang sama dan hanya dibedakan oleh jenis
 * jurnal yang ikut dijumlahkan. Karena itu tidak diperlukan tabel tambahan
 * untuk menyimpan neraca saldo pada setiap tahap.
 */
public enum TahapNeracaSaldo {

    SEBELUM_PENYESUAIAN("Neraca Saldo", "Sebelum Penyesuaian", "Sebelum penyesuaian",
            EnumSet.of(TipeJurnal.UMUM)),

    SETELAH_PENYESUAIAN("Neraca Saldo Setelah Penyesuaian", "Setelah Penyesuaian",
            "Termasuk jurnal penyesuaian",
            EnumSet.of(TipeJurnal.UMUM, TipeJurnal.PENYESUAIAN)),

    SETELAH_PENUTUPAN("Neraca Saldo Setelah Penutupan", "Setelah Penutupan",
            "Termasuk jurnal penutup",
            EnumSet.of(TipeJurnal.UMUM, TipeJurnal.PENYESUAIAN, TipeJurnal.PENUTUP));

    private final String judul;
    private final String label;
    private final String keterangan;
    private final EnumSet<TipeJurnal> tipeJurnal;

    TahapNeracaSaldo(String judul, String label, String keterangan, EnumSet<TipeJurnal> tipeJurnal) {
        this.judul = judul;
        this.label = label;
        this.keterangan = keterangan;
        this.tipeJurnal = tipeJurnal;
    }

    /** Judul lengkap laporan; hanya tepat dipakai di halaman neraca saldo. */
    public String getJudul() {
        return judul;
    }

    /**
     * Nama pendek tahap, tanpa kata "Neraca Saldo".
     *
     * <p>
     * Dipakai pada deretan tab, termasuk di halaman Buku Besar. Memakai
     * {@link #getJudul()} di sana membuat halaman buku besar tertulis "Neraca
     * Saldo" pada tabnya, padahal yang dipilih hanyalah jurnal mana yang ikut
     * dijumlahkan.
     */
    public String getLabel() {
        return label;
    }

    public String getKeterangan() {
        return keterangan;
    }

    public Collection<TipeJurnal> getTipeJurnal() {
        return EnumSet.copyOf(tipeJurnal);
    }

    public String getSlug() {
        return name().toLowerCase().replace('_', '-');
    }

    public static TahapNeracaSaldo dariSlug(String slug) {
        for (TahapNeracaSaldo tahap : values()) {
            if (tahap.getSlug().equalsIgnoreCase(slug)) {
                return tahap;
            }
        }
        return SEBELUM_PENYESUAIAN;
    }
}
