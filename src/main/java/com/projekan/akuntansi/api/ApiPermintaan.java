package com.projekan.akuntansi.api;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.projekan.akuntansi.models.AlasanKoreksi;
import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.JenisProduk;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.SumberDana;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.TipeJurnal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Badan permintaan JSON yang diterima REST API.
 *
 * <p>
 * Aturan validasinya disalin dari entitas dan form web masing-masing, sehingga
 * data yang masuk lewat aplikasi mobile tunduk pada batasan yang sama persis.
 */
public final class ApiPermintaan {

    /**
     * Header berisi kunci acak untuk satu kali simpan. Klien mengirim kunci yang
     * sama saat mencoba ulang, sehingga catatannya tidak dibuat dua kali.
     */
    public static final String KUNCI_PERMINTAAN = "Idempotency-Key";

    private ApiPermintaan() {
    }

    public record Masuk(
            @NotBlank(message = "Username tidak boleh kosong.") String username,
            @NotBlank(message = "Password tidak boleh kosong.") String password) {
    }

    public record Daftar(
            @NotBlank(message = "Username tidak boleh kosong.")
            @Size(min = 3, max = 60, message = "Username harus 3 sampai 60 karakter.") String username,
            @NotBlank(message = "Email tidak boleh kosong.")
            @Email(message = "Format email tidak valid.")
            @Size(max = 120, message = "Email maksimal 120 karakter.") String email,
            @NotBlank(message = "Password tidak boleh kosong.") String password) {
    }

    public record KirimUlang(
            @NotBlank(message = "Isi username atau email.") String usernameAtauEmail) {
    }

    public record GantiPassword(
            @NotBlank(message = "Isi password lama.") String passwordLama,
            @NotBlank(message = "Isi password baru.") String passwordBaru) {
    }

    public record Akun(
            @NotBlank(message = "No Reff tidak boleh kosong.")
            @Size(max = 10, message = "No Reff tidak boleh lebih dari 10 karakter.") String noReff,
            @NotBlank(message = "Nama Reff tidak boleh kosong.")
            @Size(max = 60, message = "Nama Reff tidak boleh lebih dari 60 karakter.") String namaReff,
            @Size(max = 200, message = "Keterangan tidak boleh lebih dari 200 karakter.") String keterangan,
            @NotNull(message = "Tipe akun harus dipilih.") TipeAkun tipeAkun,
            @NotNull(message = "Saldo normal harus dipilih.") SaldoNormal saldoNormal) {
    }

    public record BarisJurnal(Long accountId, JenisSaldo jenisSaldo, BigDecimal nominal) {
    }

    public record Jurnal(
            @NotNull(message = "Tanggal jurnal tidak boleh kosong.") LocalDate tanggal,
            @NotBlank(message = "Keterangan transaksi tidak boleh kosong.")
            @Size(max = 200, message = "Keterangan maksimal 200 karakter.") String keterangan,
            TipeJurnal tipe,
            @NotNull(message = "Baris jurnal tidak boleh kosong.") List<BarisJurnal> baris,
            boolean posting) {
    }

    public record Pembalik(@Size(max = 150, message = "Alasan maksimal 150 karakter.") String alasan) {
    }

    public record ItemFaktur(Long produkId, Integer kuantitas) {
    }

    /** Pelanggan boleh kosong: transaksi tunai tanpa nama dicatat atas nama Pelanggan Umum. */
    public record Faktur(
            @NotNull(message = "Tanggal faktur tidak boleh kosong.") LocalDate tanggal,
            Long pelangganId,
            @NotNull(message = "Cara bayar harus dipilih.") CaraBayar caraBayar,
            @NotNull(message = "Faktur harus berisi minimal satu barang.") List<ItemFaktur> items,
            @Size(max = 30, message = "Nomor tujuan maksimal 30 karakter.") String nomorTujuan,
            @Size(max = 200, message = "Catatan maksimal 200 karakter.") String catatan) {
    }

    public record BatalFaktur(@Size(max = 150, message = "Alasan maksimal 150 karakter.") String alasan) {
    }

    public record Pelanggan(
            @NotBlank(message = "Kode pelanggan tidak boleh kosong.")
            @Size(max = 20, message = "Kode pelanggan maksimal 20 karakter.") String kode,
            @NotBlank(message = "Nama pelanggan tidak boleh kosong.")
            @Size(max = 100, message = "Nama pelanggan maksimal 100 karakter.") String nama,
            @Size(max = 200, message = "Alamat maksimal 200 karakter.") String alamat,
            @Size(max = 30, message = "Telepon maksimal 30 karakter.") String telepon) {
    }

    /** Produk baru. Stok hanya dipakai barang fisik; jasa selalu berharga modal nol. */
    public record Produk(
            @NotBlank(message = "Kode produk tidak boleh kosong.")
            @Size(max = 20, message = "Kode produk maksimal 20 karakter.") String kode,
            @NotBlank(message = "Nama produk tidak boleh kosong.")
            @Size(max = 100, message = "Nama produk maksimal 100 karakter.") String nama,
            @Size(max = 20, message = "Satuan maksimal 20 karakter.") String satuan,
            @NotNull(message = "Harga jual tidak boleh kosong.")
            @DecimalMin(value = "0.01", message = "Harga jual harus lebih besar dari nol.") BigDecimal hargaJual,
            @NotNull(message = "Harga modal tidak boleh kosong.")
            @DecimalMin(value = "0.00", message = "Harga modal tidak boleh negatif.") BigDecimal hargaPokok,
            @Min(value = 0, message = "Stok tidak boleh negatif.") Integer stok,
            JenisProduk jenis,
            @Size(max = 40, message = "Kategori maksimal 40 karakter.") String kategori,
            Boolean aktif) {
    }

    public record TambahStok(
            @NotNull(message = "Tanggal tidak boleh kosong.") LocalDate tanggal,
            @NotNull(message = "Jumlah tidak boleh kosong.")
            @Min(value = 1, message = "Jumlah stok yang ditambah minimal 1.") Integer kuantitas,
            @NotNull(message = "Harga modal tidak boleh kosong.")
            @DecimalMin(value = "0.00", message = "Harga modal tidak boleh negatif.") BigDecimal hargaModal,
            @NotNull(message = "Sumber dana harus dipilih.") SumberDana sumberDana,
            @Size(max = 100, message = "Catatan maksimal 100 karakter.") String catatan) {
    }

    /** {@code stokTercatat} adalah stok yang dilihat pengguna saat menghitung barangnya. */
    public record KoreksiStok(
            @NotNull(message = "Stok tercatat tidak boleh kosong.") Integer stokTercatat,
            @NotNull(message = "Isi jumlah barang yang sebenarnya.")
            @Min(value = 0, message = "Stok tidak boleh negatif.") Integer stokSebenarnya,
            @NotNull(message = "Pilih alasan koreksinya.") AlasanKoreksi alasan,
            SumberDana sumberDana,
            @Size(max = 100, message = "Catatan maksimal 100 karakter.") String catatan) {
    }

    public record IsiDeposit(
            @NotNull(message = "Tanggal tidak boleh kosong.") LocalDate tanggal,
            @NotNull(message = "Jumlah tidak boleh kosong.")
            @DecimalMin(value = "0.01", message = "Jumlah harus lebih dari nol.") BigDecimal jumlah,
            @NotNull(message = "Sumber dana harus dipilih.") SumberDana sumberDana,
            @Size(max = 100, message = "Catatan maksimal 100 karakter.") String catatan) {
    }

    public record BayarKasbon(
            @NotNull(message = "Tanggal tidak boleh kosong.") LocalDate tanggal,
            @NotNull(message = "Jumlah tidak boleh kosong.")
            @DecimalMin(value = "0.01", message = "Jumlah harus lebih dari nol.") BigDecimal jumlah,
            @Size(max = 150, message = "Catatan maksimal 150 karakter.") String catatan) {
    }

    public record Pengeluaran(
            @NotNull(message = "Tanggal tidak boleh kosong.") LocalDate tanggal,
            @NotNull(message = "Jenis pengeluaran harus dipilih.") Long akunId,
            @NotNull(message = "Jumlah tidak boleh kosong.")
            @DecimalMin(value = "0.01", message = "Jumlah harus lebih dari nol.") BigDecimal jumlah,
            @NotNull(message = "Sumber dana harus dipilih.") SumberDana sumberDana,
            @Size(max = 100, message = "Catatan maksimal 100 karakter.") String catatan) {
    }
}
