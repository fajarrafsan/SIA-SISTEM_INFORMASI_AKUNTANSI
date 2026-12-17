package com.projekan.akuntansi.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.projekan.akuntansi.dto.Neraca;
import com.projekan.akuntansi.dto.PerubahanModal;
import com.projekan.akuntansi.dto.SaldoAkun;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;

/**
 * Laporan perubahan modal harus selalu bertemu dengan neraca.
 *
 * <p>
 * Sebelumnya setoran modal pada bulan berjalan tidak dihitung, sehingga toko
 * yang baru menyetor modal terlihat bermodal minus. Buku besarnya disimulasikan
 * di memori, jadi tes ini tidak menyentuh basis data.
 */
class PerubahanModalTest {

    private static final String KAS = "111";
    private static final String MODAL = "311";
    private static final String PRIVE = "312";
    private static final String IKHTISAR = "313";
    private static final String PENJUALAN = "411";
    private static final String BEBAN = "521";

    private final User user = new User();
    private final BukuTiruan buku = new BukuTiruan();
    private final LaporanKeuanganService service = new LaporanKeuanganService(
            new SaldoTiruan(buku), new AkunTiruan(buku), new PeriodeTiruan(buku));

    @Test
    @DisplayName("Setoran modal di bulan yang sama ikut menambah modal akhir")
    void setoranBulanBerjalanDihitung() {
        buku.catat("2026-12-01", KAS, MODAL, "1384000");
        buku.catat("2026-12-10", KAS, PENJUALAN, "896000");
        buku.catat("2026-12-11", BEBAN, KAS, "908425");

        PerubahanModal laporan = service.perubahanModal(user, 2026, 12);

        assertNominal("0", laporan.getModalAwal());
        assertNominal("1384000", laporan.getSetoranModal());
        assertNominal("-12425", laporan.getLabaBersih());
        assertNominal("1371575", laporan.getModalAkhir());
        assertBertemuNeraca(12, laporan);
    }

    @Test
    @DisplayName("Laba bulan lalu yang belum tutup buku tetap masuk modal awal")
    void labaBelumDitutupMasukModalAwal() {
        buku.catat("2026-10-01", KAS, MODAL, "1000000");
        buku.catat("2026-10-05", KAS, PENJUALAN, "300000");
        buku.catat("2026-10-06", PRIVE, KAS, "50000");
        buku.catat("2026-11-05", KAS, PENJUALAN, "200000");

        PerubahanModal laporan = service.perubahanModal(user, 2026, 11);

        assertNominal("1250000", laporan.getModalAwal());
        assertNominal("0", laporan.getSetoranModal());
        assertNominal("0", laporan.getPrive());
        assertNominal("1450000", laporan.getModalAkhir());
        assertBertemuNeraca(11, laporan);
    }

    @Test
    @DisplayName("Jurnal penutup tidak dihitung sebagai setoran maupun prive")
    void setelahTutupBuku() {
        buku.catat("2026-10-01", KAS, MODAL, "1000000");
        buku.catat("2026-10-05", KAS, PENJUALAN, "300000");
        buku.catat("2026-10-06", PRIVE, KAS, "50000");
        PerubahanModal sebelum = service.perubahanModal(user, 2026, 10);

        buku.tutup("2026-10-31", PENJUALAN, IKHTISAR, "300000");
        buku.tutup("2026-10-31", IKHTISAR, MODAL, "300000");
        buku.tutup("2026-10-31", MODAL, PRIVE, "50000");
        buku.tertutup = true;
        PerubahanModal sesudah = service.perubahanModal(user, 2026, 10);

        assertNominal("1000000", sesudah.getSetoranModal());
        assertNominal("300000", sesudah.getLabaBersih());
        assertNominal("50000", sesudah.getPrive());
        assertNominal("1250000", sesudah.getModalAkhir());
        assertEquals(sebelum.getModalAkhir(), sesudah.getModalAkhir());
        assertBertemuNeraca(10, sesudah);
        assertNominal("1250000", service.perubahanModal(user, 2026, 11).getModalAwal());
    }

    @Test
    @DisplayName("Pembatalan prive bulan lalu menambah modal, bukan menguranginya lagi")
    void pembatalanPrive() {
        buku.catat("2026-10-01", KAS, MODAL, "1000000");
        buku.catat("2026-10-06", PRIVE, KAS, "50000");
        buku.catat("2026-11-02", KAS, PRIVE, "50000");

        PerubahanModal laporan = service.perubahanModal(user, 2026, 11);

        assertNominal("950000", laporan.getModalAwal());
        assertNominal("-50000", laporan.getPrive());
        assertNominal("1000000", laporan.getModalAkhir());
        assertBertemuNeraca(11, laporan);
    }

    @Test
    @DisplayName("Modal yang ditarik langsung tampil sebagai pengurangan")
    void modalDitarikLangsung() {
        buku.catat("2026-10-01", KAS, MODAL, "1000000");
        buku.catat("2026-11-02", MODAL, KAS, "200000");

        PerubahanModal laporan = service.perubahanModal(user, 2026, 11);

        assertNominal("-200000", laporan.getSetoranModal());
        assertEquals("Pengurangan modal pemilik", laporan.getIstilahSetoran());
        assertNominal("800000", laporan.getModalAkhir());
        assertBertemuNeraca(11, laporan);
    }

    // ----------------------------------------------------------------- bantuan

    private void assertBertemuNeraca(int bulan, PerubahanModal laporan) {
        Neraca neraca = service.neraca(user, 2026, bulan);
        assertTrue(neraca.isSeimbang());
        assertEquals(neraca.getTotalEkuitas(), laporan.getModalAkhir());
    }

    private static void assertNominal(String harapan, BigDecimal nilai) {
        assertEquals(0, new BigDecimal(harapan).compareTo(nilai), () -> "diharapkan " + harapan + ", ternyata " + nilai);
    }

    private record Baris(LocalDate tanggal, TipeJurnal tipe, String debit, String kredit, BigDecimal nominal) {
    }

    private static final class BukuTiruan {
        private final Map<String, Account> akun = new LinkedHashMap<>();
        private final List<Baris> baris = new ArrayList<>();
        private boolean tertutup;

        BukuTiruan() {
            tambah(KAS, TipeAkun.ASET, SaldoNormal.DEBIT);
            tambah(MODAL, TipeAkun.EKUITAS, SaldoNormal.KREDIT);
            tambah(PRIVE, TipeAkun.EKUITAS, SaldoNormal.DEBIT);
            tambah(IKHTISAR, TipeAkun.EKUITAS, SaldoNormal.KREDIT);
            tambah(PENJUALAN, TipeAkun.PENDAPATAN, SaldoNormal.KREDIT);
            tambah(BEBAN, TipeAkun.BEBAN, SaldoNormal.DEBIT);
        }

        private void tambah(String noReff, TipeAkun tipe, SaldoNormal saldoNormal) {
            Account a = new Account();
            a.setId((long) akun.size() + 1);
            a.setNoReff(noReff);
            a.setNamaReff("Akun " + noReff);
            a.setTipeAkun(tipe);
            a.setSaldoNormal(saldoNormal);
            akun.put(noReff, a);
        }

        void catat(String tanggal, String debit, String kredit, String nominal) {
            baris.add(new Baris(LocalDate.parse(tanggal), TipeJurnal.UMUM, debit, kredit, new BigDecimal(nominal)));
        }

        void tutup(String tanggal, String debit, String kredit, String nominal) {
            baris.add(new Baris(LocalDate.parse(tanggal), TipeJurnal.PENUTUP, debit, kredit, new BigDecimal(nominal)));
        }

        Map<Long, SaldoAkun> saldo(LocalDate dari, LocalDate sampai, Collection<TipeJurnal> tipe) {
            Map<Long, SaldoAkun> hasil = new LinkedHashMap<>();
            for (Account a : akun.values()) {
                BigDecimal debit = BigDecimal.ZERO;
                BigDecimal kredit = BigDecimal.ZERO;
                for (Baris b : baris) {
                    if (b.tanggal().isBefore(dari) || b.tanggal().isAfter(sampai) || !tipe.contains(b.tipe())) {
                        continue;
                    }
                    if (b.debit().equals(a.getNoReff())) {
                        debit = debit.add(b.nominal());
                    }
                    if (b.kredit().equals(a.getNoReff())) {
                        kredit = kredit.add(b.nominal());
                    }
                }
                hasil.put(a.getId(), new SaldoAkun(a, debit, kredit));
            }
            return hasil;
        }
    }

    private static final class SaldoTiruan extends SaldoService {
        private final BukuTiruan buku;

        SaldoTiruan(BukuTiruan buku) {
            super(null, null);
            this.buku = buku;
        }

        @Override
        public Map<Long, SaldoAkun> saldoSampai(User user, LocalDate sampai, Collection<TipeJurnal> tipeJurnal) {
            return buku.saldo(LocalDate.of(2000, 1, 1), sampai, tipeJurnal);
        }

        @Override
        public Map<Long, SaldoAkun> saldoRentang(User user, LocalDate dari, LocalDate sampai,
                Collection<TipeJurnal> tipeJurnal) {
            return buku.saldo(dari, sampai, tipeJurnal);
        }
    }

    private static final class AkunTiruan extends AccountService {
        private final BukuTiruan buku;

        AkunTiruan(BukuTiruan buku) {
            super(null, null);
            this.buku = buku;
        }

        @Override
        public Optional<Account> cariAkunBaku(User user, String noReff) {
            return Optional.ofNullable(buku.akun.get(noReff));
        }
    }

    private static final class PeriodeTiruan extends PeriodeService {
        private final BukuTiruan buku;

        PeriodeTiruan(BukuTiruan buku) {
            super(null);
            this.buku = buku;
        }

        @Override
        public boolean tertutup(User user, int tahun, int bulan) {
            return buku.tertutup;
        }
    }
}
