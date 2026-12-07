package com.projekan.akuntansi.controllers;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.dto.JurnalForm;
import com.projekan.akuntansi.dto.PeriodeOption;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.AkuntansiException;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.UserService;
import com.projekan.akuntansi.util.Uang;

import jakarta.validation.Valid;

@Controller
public class JurnalController {

        private final JurnalService jurnalService;
        private final AccountService accountService;
        private final UserService userService;
        private final PeriodeService periodeService;
        private final KonteksPeriode konteksPeriode;

        public JurnalController(JurnalService jurnalService, AccountService accountService,
                        UserService userService, PeriodeService periodeService, KonteksPeriode konteksPeriode) {
                this.jurnalService = jurnalService;
                this.accountService = accountService;
                this.userService = userService;
                this.periodeService = periodeService;
                this.konteksPeriode = konteksPeriode;
        }

        // ------------------------------------------------------------------ daftar

        @GetMapping("/jurnal/show")
        public String arsipJurnal(Model model) {
                User user = userService.pembukuanSaatIni();
                List<PeriodeOption> periode = konteksPeriode.daftar(user);
                model.addAttribute("daftarPeriode", periode);
                model.addAttribute("jumlahJurnal", periode.stream().mapToLong(PeriodeOption::getJumlahJurnal).sum());
                model.addAttribute("jumlahDraft", periode.stream().mapToLong(PeriodeOption::getJumlahDraf).sum());
                return "show-jurnal";
        }

        /** Rincian jurnal satu periode, disajikan sebagai entri utuh per transaksi. */
        @GetMapping("/jurnal-umum/{tahun}/{bulan}")
        public String rincianPeriode(@PathVariable int tahun, @PathVariable int bulan,
                        @RequestParam(value = "tipe", required = false) TipeJurnal tipe,
                        @RequestParam(value = "status", required = false) StatusJurnal status, Model model) {
                User user = userService.pembukuanSaatIni();
                YearMonth periode = YearMonth.of(tahun, bulan);
                LocalDate hariIni = LocalDate.now(ZoneId.of("Asia/Jakarta"));
                List<Jurnal> semua = jurnalService.jurnalPeriode(user, tahun, bulan);
                List<Jurnal> hasil = semua.stream()
                                .filter(j -> tipe == null || j.getTipe() == tipe)
                                .filter(j -> status == null || j.getStatus() == status)
                                .sorted(Comparator.comparing(Jurnal::getTanggal).thenComparing(Jurnal::getId).reversed())
                                .toList();

                model.addAttribute("jurnals", hasil);
                model.addAttribute("jumlahJurnal", semua.size());
                model.addAttribute("tahun", tahun);
                model.addAttribute("bulan", bulan);
                model.addAttribute("tipeTerpilih", tipe);
                model.addAttribute("statusTerpilih", status);
                model.addAttribute("statusJurnalList", StatusJurnal.values());
                model.addAttribute("tipeJurnalList", TipeJurnal.values());
                model.addAttribute("tanggalCatat", periode.equals(YearMonth.from(hariIni)) ? hariIni : periode.atDay(1));
                model.addAttribute("periodeTertutup", periodeService.tertutup(user, tahun, bulan));
                model.addAttribute("totalDebit", semua.stream()
                                .filter(Jurnal::isPosted).map(Jurnal::getTotalDebit).reduce(Uang.NOL, Uang::tambah));
                model.addAttribute("totalKredit", semua.stream()
                                .filter(Jurnal::isPosted).map(Jurnal::getTotalKredit).reduce(Uang.NOL, Uang::tambah));
                model.addAttribute("jumlahDraft", semua.stream()
                                .filter(j -> j.getStatus() == StatusJurnal.DRAFT).count());
                konteksPeriode.isi(model, user, tahun, bulan);

                return "show-jurnal-umum";
        }

        // ----------------------------------------------------------------- membuat

        @GetMapping("/jurnal/create")
        public String formBuat(@RequestParam(value = "tipe", required = false) TipeJurnal tipe,
                        @RequestParam(name = "tanggal", required = false)
                        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate tanggal, Model model) {
                JurnalForm form = new JurnalForm();
                form.setTanggal(tanggal == null ? LocalDate.now() : tanggal);
                form.setTipe(tipe == null ? TipeJurnal.UMUM : tipe);
                siapkanFormBuat(model, form);
                return "add-jurnal";
        }

        /**
         * Menyimpan satu transaksi utuh.
         *
         * <p>
         * Form mengirim seluruh baris sekaligus, dan keseimbangan diperiksa di
         * service sebelum apa pun tersimpan. Sebelumnya satu submit hanya menyimpan
         * satu baris, sehingga pencatatan berpasangan tidak pernah benar-benar
         * ditegakkan.
         */
        @PostMapping("/jurnal/create")
        public String simpan(@Valid @ModelAttribute("jurnalForm") JurnalForm form, BindingResult result,
                        @RequestParam(value = "aksi", defaultValue = "simpan") String aksi,
                        Model model, RedirectAttributes redirect) {

                User pengguna = userService.penggunaSaatIni();
                User user = userService.pemilikPembukuan(pengguna);
                if (result.hasErrors()) {
                        siapkanFormBuat(model, form);
                        return "add-jurnal";
                }

                boolean langsungPosting = "posting".equals(aksi) && pengguna.isManajer();
                Jurnal jurnal;
                try {
                        jurnal = jurnalService.simpan(user, form, langsungPosting);
                } catch (AkuntansiException e) {
                        model.addAttribute("galat", e.getMessage());
                        siapkanFormBuat(model, form);
                        return "add-jurnal";
                }

                redirect.addFlashAttribute("sukses", String.format(
                                "Jurnal %s tersimpan%s. Total debit dan kredit sama-sama %s.",
                                jurnal.getNoBukti(),
                                langsungPosting ? " dan langsung diposting" : " sebagai draf",
                                Uang.rupiahRinci(jurnal.getTotalDebit())));

                return bukaEntri(jurnal);
        }

        private void siapkanFormBuat(Model model, JurnalForm form) {
                User user = userService.pembukuanSaatIni();
                model.addAttribute("jurnalForm", form);
                model.addAttribute("accounts", accountService.akunAktif(user));
                model.addAttribute("jenisSaldoList", JenisSaldo.values());
                model.addAttribute("tipeJurnalList", TipeJurnal.values());
                model.addAttribute("user", user);
        }

        // ------------------------------------------------------------------ aksi

        /** Posting adalah wewenang manajer, terpisah dari wewenang mencatat. */
        @PostMapping("/jurnal/{id}/posting")
        @PreAuthorize("hasRole('MANAJER')")
        public String posting(@PathVariable Long id, RedirectAttributes redirect) {
                User user = userService.pembukuanSaatIni();
                Jurnal jurnal = jurnalService.posting(user, id);
                redirect.addFlashAttribute("sukses", "Jurnal " + jurnal.getNoBukti()
                                + " berhasil diposting dan kini masuk ke buku besar.");
                return bukaEntri(jurnal);
        }

        @PostMapping("/jurnal/{id}/pembalik")
        @PreAuthorize("hasRole('MANAJER')")
        public String pembalik(@PathVariable Long id,
                        @RequestParam(value = "alasan", required = false) String alasan,
                        RedirectAttributes redirect) {
                User user = userService.pembukuanSaatIni();
                Jurnal pembalik = jurnalService.buatPembalik(user, id, LocalDate.now(), alasan);
                redirect.addFlashAttribute("sukses", "Jurnal pembalik " + pembalik.getNoBukti()
                                + " dibuat. Jurnal asalnya sengaja dibiarkan utuh agar jejak koreksinya terlihat.");
                return bukaEntri(pembalik);
        }

        @PostMapping("/jurnal/{id}/hapus")
        public String hapusDraft(@PathVariable Long id, RedirectAttributes redirect) {
                User pengguna = userService.penggunaSaatIni();
                User user = userService.pemilikPembukuan(pengguna);
                Jurnal jurnal = jurnalService.ambilMilik(user, id);
                if (!pengguna.isManajer()
                                && !pengguna.getUsername().equals(jurnal.getDibuatOleh())) {
                        throw new AkuntansiException(
                                        "Staf hanya dapat menghapus draft yang dibuatnya sendiri.");
                }
                int tahun = jurnal.getTanggal().getYear();
                int bulan = jurnal.getTanggal().getMonthValue();

                jurnalService.hapusDraft(user, id);
                redirect.addFlashAttribute("sukses", "Draf jurnal " + jurnal.getNoBukti() + " dihapus.");
                return "redirect:/jurnal-umum/" + tahun + "/" + bulan;
        }

        private String bukaEntri(Jurnal jurnal) {
                LocalDate tanggal = jurnal.getTanggal();
                return "redirect:/jurnal-umum/" + tanggal.getYear() + "/" + tanggal.getMonthValue()
                                + "#jurnal-" + jurnal.getId();
        }
}
