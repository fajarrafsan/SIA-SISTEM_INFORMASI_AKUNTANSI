package com.projekan.akuntansi.api;

import static com.projekan.akuntansi.api.ApiPermintaan.KUNCI_PERMINTAAN;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.DaftarJurnalDto;
import com.projekan.akuntansi.api.ApiDto.JurnalDto;
import com.projekan.akuntansi.api.ApiDto.Pesan;
import com.projekan.akuntansi.dto.BarisJurnalForm;
import com.projekan.akuntansi.dto.JurnalForm;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AkuntansiException;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.PermintaanSekaliService;
import com.projekan.akuntansi.services.UserService;
import com.projekan.akuntansi.util.Uang;

import jakarta.validation.Valid;

/**
 * Pencatatan dan pengesahan jurnal.
 *
 * <p>
 * Seluruh aturan — keseimbangan debit dan kredit, periode tertutup, posting
 * khusus manajer — tetap ditegakkan oleh {@link JurnalService}; controller ini
 * hanya menerjemahkan JSON ke form yang sama dengan halaman web.
 */
@RestController
@RequestMapping("/api/jurnal")
public class JurnalApiController {

    private final JurnalService jurnalService;
    private final UserService userService;
    private final ApiPeriode apiPeriode;
    private final PermintaanSekaliService permintaanSekali;

    public JurnalApiController(JurnalService jurnalService, UserService userService, ApiPeriode apiPeriode,
            PermintaanSekaliService permintaanSekali) {
        this.jurnalService = jurnalService;
        this.userService = userService;
        this.apiPeriode = apiPeriode;
        this.permintaanSekali = permintaanSekali;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public DaftarJurnalDto daftar(@RequestParam(required = false) Integer tahun,
            @RequestParam(required = false) Integer bulan,
            @RequestParam(required = false) TipeJurnal tipe,
            @RequestParam(required = false) StatusJurnal status) {
        User user = userService.pembukuanSaatIni();
        YearMonth periode = apiPeriode.pilih(user, tahun, bulan);
        List<Jurnal> semua = jurnalService.jurnalPeriode(user, periode.getYear(), periode.getMonthValue());
        List<JurnalDto> hasil = semua.stream()
                .filter(j -> tipe == null || j.getTipe() == tipe)
                .filter(j -> status == null || j.getStatus() == status)
                .sorted(Comparator.comparing(Jurnal::getTanggal).thenComparing(Jurnal::getId).reversed())
                .map(JurnalDto::dari)
                .toList();

        return new DaftarJurnalDto(apiPeriode.ringkas(user, periode), hasil, semua.size(),
                semua.stream().filter(j -> j.getStatus() == StatusJurnal.DRAFT).count(),
                semua.stream().filter(Jurnal::isPosted).map(Jurnal::getTotalDebit).reduce(Uang.NOL, Uang::tambah),
                semua.stream().filter(Jurnal::isPosted).map(Jurnal::getTotalKredit).reduce(Uang.NOL, Uang::tambah));
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public JurnalDto rincian(@PathVariable Long id) {
        User user = userService.pembukuanSaatIni();
        return JurnalDto.rinci(jurnalService.ambilMilik(user, id), jurnalService.pembalik(user, id).orElse(null),
                jurnalService.sumber(user, id).orElse(null));
    }

    /** Menyimpan satu transaksi utuh; {@code posting=true} hanya berlaku bagi manajer. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public JurnalDto simpan(@RequestHeader(value = KUNCI_PERMINTAAN, required = false) String kunci,
            @Valid @RequestBody ApiPermintaan.Jurnal permintaan) {
        User pengguna = userService.penggunaSaatIni();
        User user = userService.pemilikPembukuan(pengguna);

        JurnalForm form = new JurnalForm();
        form.setTanggal(permintaan.tanggal());
        form.setKeterangan(permintaan.keterangan().trim());
        form.setTipe(permintaan.tipe() == null ? TipeJurnal.UMUM : permintaan.tipe());
        form.setBaris(permintaan.baris().stream()
                .map(b -> new BarisJurnalForm(b.accountId(), b.jenisSaldo(), b.nominal()))
                .collect(Collectors.toCollection(ArrayList::new)));

        boolean langsungPosting = permintaan.posting() && pengguna.isManajer();
        Long id = permintaanSekali.jalankan(user, kunci, "JURNAL", permintaan,
                () -> jurnalService.simpan(user, form, langsungPosting).getId());
        return JurnalDto.dari(jurnalService.ambilMilik(user, id));
    }

    @PostMapping("/{id}/posting")
    @PreAuthorize("hasRole('MANAJER')")
    public JurnalDto posting(@PathVariable Long id) {
        return JurnalDto.dari(jurnalService.posting(userService.pembukuanSaatIni(), id));
    }

    @PostMapping("/{id}/pembalik")
    @PreAuthorize("hasRole('MANAJER')")
    public JurnalDto pembalik(@PathVariable Long id,
            @Valid @RequestBody(required = false) ApiPermintaan.Pembalik permintaan) {
        String alasan = permintaan == null ? null : permintaan.alasan();
        Jurnal pembalik = jurnalService.balikManual(userService.pembukuanSaatIni(), id,
                LocalDate.now(ApiPeriode.JAKARTA), alasan);
        return JurnalDto.dari(pembalik);
    }

    /** Draf boleh dihapus; staf hanya boleh menghapus draf buatannya sendiri. */
    @DeleteMapping("/{id}")
    public Pesan hapus(@PathVariable Long id) {
        User pengguna = userService.penggunaSaatIni();
        User user = userService.pemilikPembukuan(pengguna);
        Jurnal jurnal = jurnalService.ambilMilik(user, id);
        if (!pengguna.isManajer() && !pengguna.getUsername().equals(jurnal.getDibuatOleh())) {
            throw new AkuntansiException("Staf hanya dapat menghapus draf yang dibuatnya sendiri.");
        }
        jurnalService.hapusDraft(user, id);
        return new Pesan("Draf jurnal " + jurnal.getNoBukti() + " dihapus.");
    }
}
