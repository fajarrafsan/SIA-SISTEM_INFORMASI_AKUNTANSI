package com.projekan.akuntansi.dto;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;

import com.projekan.akuntansi.models.CaraBayar;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertFalse;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Data faktur penjualan yang dikirim dari form. */
@Getter
@Setter
public class FakturForm {

    @NotNull(message = "Tanggal faktur tidak boleh kosong.")
    @DateTimeFormat(pattern = "yyyy-MM-dd")
    private LocalDate tanggal;

    @NotNull(message = "Pelanggan harus dipilih.")
    private Long pelangganId;

    @NotNull(message = "Cara bayar harus dipilih.")
    private CaraBayar caraBayar = CaraBayar.TUNAI;

    @Valid
    private List<ItemForm> items = new ArrayList<>();

    /** Nomor HP atau ID pelanggan tujuan pengisian; opsional. */
    private String nomorTujuan;

    private String catatan;

    /** Kunci acak formulir ini, supaya klik Simpan dua kali tetap satu faktur. */
    private String kunci;

    public FakturForm() {
        for (int i = 0; i < 5; i++) {
            items.add(new ItemForm());
        }
    }

    public List<ItemForm> getItemsTerisi() {
        List<ItemForm> hasil = new ArrayList<>();
        for (ItemForm item : items) {
            if (!item.isKosong()) {
                hasil.add(item);
            }
        }
        return hasil;
    }

    /** Satu baris barang pada form faktur. */
    @Getter
    @Setter
    @NoArgsConstructor
    public static class ItemForm {

        private Long produkId;
        private Integer kuantitas;

        public boolean isKosong() {
            return produkId == null && (kuantitas == null || kuantitas <= 0);
        }

        @AssertFalse(message = "Pilih produk dan isi kuantitas minimal 1.")
        public boolean isTidakLengkap() {
            return !isKosong() && (produkId == null || kuantitas == null || kuantitas <= 0);
        }
    }
}
