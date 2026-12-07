package com.projekan.akuntansi.dto;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;

import com.projekan.akuntansi.models.TipeJurnal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/**
 * Data satu transaksi yang dikirim dari form entri jurnal.
 *
 * <p>
 * Satu form berisi satu transaksi utuh dengan seluruh barisnya, sehingga
 * pencatatan berpasangan dapat ditegakkan pada saat penyimpanan.
 */
@Getter
@Setter
public class JurnalForm {

    @NotNull(message = "Tanggal jurnal tidak boleh kosong.")
    @DateTimeFormat(pattern = "yyyy-MM-dd")
    private LocalDate tanggal;

    @NotBlank(message = "Keterangan transaksi tidak boleh kosong.")
    @Size(max = 200, message = "Keterangan maksimal 200 karakter.")
    private String keterangan;

    @NotNull(message = "Tipe jurnal harus dipilih.")
    private TipeJurnal tipe = TipeJurnal.UMUM;

    /** Baris yang tidak diisi diabaikan saat menyusun transaksi. */
    @Valid
    private List<BarisJurnalForm> baris = new ArrayList<>();

    public JurnalForm() {
        baris.add(new BarisJurnalForm());
        baris.add(new BarisJurnalForm());
    }

    public List<BarisJurnalForm> getBarisTerisi() {
        List<BarisJurnalForm> hasil = new ArrayList<>();
        for (BarisJurnalForm b : baris) {
            if (!b.isKosong()) {
                hasil.add(b);
            }
        }
        return hasil;
    }
}
