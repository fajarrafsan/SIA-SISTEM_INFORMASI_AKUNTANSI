package com.projekan.akuntansi.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/**
 * Satu akun dalam bagan akun (chart of accounts).
 *
 * <p>
 * {@link #tipeAkun} dan {@link #saldoNormal} adalah dua atribut yang membuat
 * seluruh laporan di hilir tidak perlu menebak klasifikasi dari teks nama akun.
 * Keduanya disimpan terpisah karena akun kontra memutus hubungan yang biasa:
 * Akumulasi Penyusutan bertipe ASET namun bersaldo normal kredit, dan Prive
 * bertipe EKUITAS namun bersaldo normal debit.
 */
@Entity
@Getter
@Setter
@Table(name = "account", uniqueConstraints = @UniqueConstraint(name = "uk_account_user_no_reff", columnNames = {
        "user_id", "no_reff" }))
public class Account {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "No Reff tidak boleh kosong.")
    @Size(max = 10, message = "No Reff tidak boleh lebih dari 10 karakter.")
    private String noReff;

    @NotBlank(message = "Nama Reff tidak boleh kosong.")
    @Size(max = 60, message = "Nama Reff tidak boleh lebih dari 60 karakter.")
    private String namaReff;

    @Size(max = 200, message = "Keterangan tidak boleh lebih dari 200 karakter.")
    private String keterangan;

    @NotNull(message = "Tipe akun harus dipilih.")
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private TipeAkun tipeAkun;

    @NotNull(message = "Saldo normal harus dipilih.")
    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private SaldoNormal saldoNormal;

    /**
     * Akun yang sudah pernah dipakai di jurnal tidak boleh dihapus, karena
     * riwayat pembukuannya harus tetap dapat ditelusuri. Sebagai gantinya akun
     * dinonaktifkan sehingga tidak lagi muncul pada form entri jurnal.
     */
    @Column(nullable = false)
    private boolean aktif = true;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    /** Akun kontra: saldo normalnya berlawanan dengan tipe akunnya. */
    public boolean isKontra() {
        return tipeAkun != null && saldoNormal != null && saldoNormal != tipeAkun.saldoNormalUmum();
    }

    public String getLabel() {
        return noReff + " — " + namaReff;
    }

    @Override
    public String toString() {
        return "Account{id=" + id + ", noReff=" + noReff + ", namaReff=" + namaReff
                + ", tipeAkun=" + tipeAkun + ", saldoNormal=" + saldoNormal + "}";
    }
}
