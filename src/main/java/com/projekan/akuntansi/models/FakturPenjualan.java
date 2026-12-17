package com.projekan.akuntansi.models;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.annotation.CreatedBy;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import org.springframework.format.annotation.DateTimeFormat;

import com.projekan.akuntansi.util.Uang;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

/**
 * Faktur penjualan: dokumen sumber yang menjadi titik temu antara siklus
 * pendapatan dan siklus akuntansi.
 *
 * <p>
 * Inilah yang membedakan sistem informasi akuntansi dari sekadar aplikasi
 * pencatat jurnal. Pengguna memasukkan transaksi bisnis dalam bahasanya sendiri
 * — pelanggan, barang, kuantitas — dan sistem menurunkan jurnalnya sendiri
 * secara otomatis, sehingga tidak ada peluang salah pilih akun.
 */
@Entity
@Getter
@Setter
@EntityListeners(AuditingEntityListener.class)
@Table(name = "faktur_penjualan", uniqueConstraints = @UniqueConstraint(name = "uk_faktur_user_nomor", columnNames = {
        "user_id", "nomor" }), indexes = {
                @Index(name = "ix_faktur_user_tanggal", columnList = "user_id, tanggal"),
                @Index(name = "ix_faktur_pelanggan", columnList = "pelanggan_id") })
public class FakturPenjualan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Nomor faktur otomatis, contoh: {@code FJ-2026-08-0001}. */
    @Column(length = 30)
    private String nomor;

    @NotNull(message = "Tanggal faktur tidak boleh kosong.")
    @DateTimeFormat(pattern = "yyyy-MM-dd")
    @Column(nullable = false)
    private LocalDate tanggal;

    @ManyToOne(optional = false)
    @JoinColumn(name = "pelanggan_id")
    private Pelanggan pelanggan;

    @NotNull(message = "Cara bayar harus dipilih.")
    @Enumerated(EnumType.STRING)
    @Column(length = 10, nullable = false)
    private CaraBayar caraBayar = CaraBayar.TUNAI;

    @OneToMany(mappedBy = "faktur", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private List<ItemFaktur> items = new ArrayList<>();

    /** Jurnal yang dibangkitkan dari faktur ini. */
    @OneToOne
    @JoinColumn(name = "jurnal_id")
    private Jurnal jurnal;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    @CreatedDate
    private LocalDateTime dibuatPada;

    @CreatedBy
    @Column(length = 60)
    private String dibuatOleh;

    /** Nomor HP atau ID pelanggan tujuan pengisian pulsa, paket data, atau token. */
    @Column(length = 30)
    private String nomorTujuan;

    @Column(length = 200)
    private String catatan;

    /**
     * Faktur yang dibatalkan tidak dihapus. Jurnalnya dibalik dengan jurnal
     * pembalik dan stok barangnya dikembalikan, sehingga jejaknya tetap ada.
     */
    @Column(nullable = false)
    private boolean dibatalkan = false;

    private LocalDateTime dibatalkanPada;

    @Column(length = 60)
    private String dibatalkanOleh;

    @Column(length = 150)
    private String alasanBatal;

    @OneToOne
    @JoinColumn(name = "jurnal_batal_id")
    private Jurnal jurnalBatal;

    public void tambahItem(ItemFaktur item) {
        item.setFaktur(this);
        items.add(item);
    }

    /** Total nilai penjualan, yaitu dasar pengakuan pendapatan. */
    public BigDecimal getTotal() {
        return items.stream().map(ItemFaktur::getSubtotal).reduce(Uang.NOL, Uang::tambah);
    }

    /** Total harga pokok, yaitu dasar pengakuan beban HPP. */
    public BigDecimal getTotalPokok() {
        return items.stream().map(ItemFaktur::getSubtotalPokok).reduce(Uang.NOL, Uang::tambah);
    }

    public BigDecimal getLabaKotor() {
        return Uang.kurang(getTotal(), getTotalPokok());
    }

    public boolean isSudahDijurnal() {
        return jurnal != null;
    }

    @Override
    public String toString() {
        return "FakturPenjualan{id=" + id + ", nomor=" + nomor + ", tanggal=" + tanggal
                + ", total=" + getTotal() + "}";
    }
}
