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

    SEBELUM_PENYESUAIAN("Neraca Saldo", "Sebelum penyesuaian",
            EnumSet.of(TipeJurnal.UMUM)),

    SETELAH_PENYESUAIAN("Neraca Saldo Setelah Penyesuaian", "Termasuk jurnal penyesuaian",
            EnumSet.of(TipeJurnal.UMUM, TipeJurnal.PENYESUAIAN)),

    SETELAH_PENUTUPAN("Neraca Saldo Setelah Penutupan", "Termasuk jurnal penutup",
            EnumSet.of(TipeJurnal.UMUM, TipeJurnal.PENYESUAIAN, TipeJurnal.PENUTUP));

    private final String judul;
    private final String keterangan;
    private final EnumSet<TipeJurnal> tipeJurnal;

    TahapNeracaSaldo(String judul, String keterangan, EnumSet<TipeJurnal> tipeJurnal) {
        this.judul = judul;
        this.keterangan = keterangan;
        this.tipeJurnal = tipeJurnal;
    }

    public String getJudul() {
        return judul;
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
