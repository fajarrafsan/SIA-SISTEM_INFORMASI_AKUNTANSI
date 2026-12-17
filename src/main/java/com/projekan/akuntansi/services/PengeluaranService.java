package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.SumberDana;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.JurnalRepository;
import com.projekan.akuntansi.repository.JurnalUmumRepository;
import com.projekan.akuntansi.util.Uang;

/**
 * Pengeluaran operasional warung — listrik, sewa, uang jaga, kantong plastik —
 * tanpa harus memahami jurnal.
 *
 * <p>
 * Setiap pengeluaran adalah jurnal umum berisi satu akun beban di sisi debit
 * dan sumber dananya di sisi kredit. Daftar pengeluaran dibaca langsung dari
 * jurnal, sehingga beban yang dicatat lewat jurnal umum biasa pun ikut tampil.
 * Harga pokok penjualan dan penyusutan tidak dihitung sebagai pengeluaran
 * karena tidak ada uang yang keluar.
 */
@Service
public class PengeluaranService {

    /** Akun beban yang bukan pengeluaran uang: harga pokok penjualan dan penyusutan. */
    private static final Set<String> BUKAN_PENGELUARAN = Set.of(BaganAkunStandar.HARGA_POKOK_PENJUALAN, "525");

    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final JurnalRepository jurnalRepository;
    private final JurnalUmumRepository jurnalUmumRepository;
    private final KunciPembukuan kunciPembukuan;

    public PengeluaranService(AccountService accountService, JurnalService jurnalService,
            JurnalRepository jurnalRepository, JurnalUmumRepository jurnalUmumRepository,
            KunciPembukuan kunciPembukuan) {
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.jurnalRepository = jurnalRepository;
        this.jurnalUmumRepository = jurnalUmumRepository;
        this.kunciPembukuan = kunciPembukuan;
    }

    public record Kategori(Long akunId, String noReff, String nama, String label) {
    }

    public record Entri(Long jurnalId, String noBukti, LocalDate tanggal, Long akunId, String label,
            BigDecimal jumlah, String keterangan, String dibuatOleh, LocalDateTime dibuatPada, boolean dibatalkan) {
    }

    public record PerKategori(Long akunId, String label, BigDecimal total) {
    }

    public record Ringkasan(List<Entri> entri, BigDecimal total, List<PerKategori> perKategori) {
    }

    /** "Beban Listrik" menjadi "Listrik". */
    public static String label(String namaAkun) {
        String nama = namaAkun == null ? "" : namaAkun.trim();
        return nama.toLowerCase(Locale.ROOT).startsWith("beban ") ? nama.substring(6).trim() : nama;
    }

    /**
     * Nomor akun yang tidak dihitung sebagai pengeluaran. Kerugian stok dicari
     * menurut namanya, karena nomor bakunya bisa sudah dipakai akun lain.
     */
    private Set<String> bukanPengeluaran(User user) {
        Set<String> hasil = new HashSet<>(BUKAN_PENGELUARAN);
        accountService.cariAkunBakuMenurutNama(user, BaganAkunStandar.KERUGIAN_STOK)
                .ifPresent(a -> hasil.add(a.getNoReff()));
        return hasil;
    }

    @Transactional(readOnly = true)
    public List<Kategori> kategori(User user) {
        Set<String> bukan = bukanPengeluaran(user);
        return accountService.akunBertipe(user, TipeAkun.BEBAN).stream()
                .filter(a -> a.isAktif() && !bukan.contains(a.getNoReff()))
                .map(a -> new Kategori(a.getId(), a.getNoReff(), a.getNamaReff(), label(a.getNamaReff())))
                .toList();
    }

    /** Mencatat satu pengeluaran: beban di sisi debit, sumber dana di sisi kredit. */
    @Transactional
    public Jurnal catat(User user, LocalDate tanggal, Long akunId, BigDecimal jumlah, SumberDana sumber,
            String catatan) {
        Account akun = accountService.akunMilik(user, akunId);
        if (akun.getTipeAkun() != TipeAkun.BEBAN || bukanPengeluaran(user).contains(akun.getNoReff())) {
            throw new AkuntansiException("Pilih jenis pengeluaran yang tersedia, misalnya listrik atau sewa.");
        }
        if (!akun.isAktif()) {
            throw new AkuntansiException("Akun " + akun.getNamaReff() + " sedang nonaktif.");
        }
        if (jumlah == null || !Uang.lebihDariNol(jumlah)) {
            throw new AkuntansiException("Jumlah pengeluaran harus lebih dari nol.");
        }
        Account kredit = accountService.akunBaku(user, (sumber == null ? SumberDana.KAS : sumber).getNoReff());

        String keterangan = "Pengeluaran " + label(akun.getNamaReff()).toLowerCase(Locale.ROOT)
                + (catatan == null || catatan.isBlank() ? "" : " — " + catatan.trim());
        List<JurnalUmum> baris = new ArrayList<>();
        baris.add(baris(akun, JenisSaldo.DEBIT, jumlah));
        baris.add(baris(kredit, JenisSaldo.KREDIT, jumlah));
        return jurnalService.simpanJurnalSistem(user, tanggal, KasbonService.potong(keterangan, 200),
                TipeJurnal.UMUM, baris, true);
    }

    @Transactional(readOnly = true)
    public Ringkasan ringkasan(User user, LocalDate dari, LocalDate sampai) {
        List<JurnalUmum> baris = jurnalUmumRepository.barisAkunBertipe(user.getId(), StatusJurnal.POSTED,
                TipeJurnal.UMUM, TipeAkun.BEBAN, bukanPengeluaran(user), dari, sampai);
        return rangkum(baris, new HashSet<>(jurnalRepository.idJurnalDibalik(user.getId())));
    }

    @Transactional(readOnly = true)
    public BigDecimal total(User user, LocalDate dari, LocalDate sampai) {
        return ringkasan(user, dari, sampai).total();
    }

    /**
     * Murni perhitungan. Totalnya bersih (debit dikurangi kredit), sehingga
     * pengeluaran yang dibatalkan dengan jurnal pembalik di rentang yang sama
     * tidak ikut terhitung. Daftar entrinya hanya memuat catatan asli; yang
     * sudah dibalik ditandai dibatalkan.
     */
    public static Ringkasan rangkum(List<JurnalUmum> baris, Set<Long> jurnalDibalik) {
        List<Entri> entri = new ArrayList<>();
        Map<Long, PerKategori> perKategori = new LinkedHashMap<>();
        BigDecimal total = Uang.NOL;

        for (JurnalUmum b : baris) {
            Account akun = b.getAccount();
            Jurnal j = b.getJurnal();
            BigDecimal bersih = b.isDebit() ? Uang.normal(b.getNominal()) : Uang.normal(b.getNominal()).negate();
            total = Uang.tambah(total, bersih);
            perKategori.merge(akun.getId(), new PerKategori(akun.getId(), label(akun.getNamaReff()), bersih),
                    (a, c) -> new PerKategori(a.akunId(), a.label(), Uang.tambah(a.total(), c.total())));

            if (b.isDebit() && j.getJurnalAsal() == null) {
                entri.add(new Entri(j.getId(), j.getNoBukti(), j.getTanggal(), akun.getId(), label(akun.getNamaReff()),
                        Uang.normal(b.getNominal()), j.getKeterangan(), j.getDibuatOleh(), j.getDibuatPada(),
                        jurnalDibalik.contains(j.getId())));
            }
        }

        List<PerKategori> kategori = perKategori.values().stream()
                .filter(k -> k.total().signum() != 0)
                .sorted(Comparator.comparing(PerKategori::total).reversed())
                .toList();
        return new Ringkasan(entri, total, kategori);
    }

    /**
     * Membatalkan pengeluaran yang salah catat dengan jurnal pembalik bertanggal
     * hari ini. Staf hanya boleh membatalkan catatannya sendiri pada hari yang sama.
     */
    @Transactional
    public Jurnal batalkan(User user, User pengguna, Long jurnalId, String alasan) {
        kunciPembukuan.ambil(user);
        Jurnal jurnal = jurnalService.ambilMilik(user, jurnalId);
        Set<String> bukan = bukanPengeluaran(user);
        boolean pengeluaran = jurnal.getTipe() == TipeJurnal.UMUM && jurnal.getJurnalAsal() == null
                && jurnal.getBaris().stream().anyMatch(b -> b.isDebit()
                        && b.getAccount().getTipeAkun() == TipeAkun.BEBAN
                        && !bukan.contains(b.getAccount().getNoReff()));
        if (!pengeluaran) {
            throw new AkuntansiException("Jurnal " + jurnal.getNoBukti() + " bukan catatan pengeluaran.");
        }
        if (jurnalRepository.pembalikDari(jurnalId).isPresent()) {
            throw new AkuntansiException("Pengeluaran ini sudah dibatalkan.");
        }
        LocalDate hariIni = PenjualanService.hariIni();
        if (!pengguna.isManajer() && (!pengguna.getUsername().equals(jurnal.getDibuatOleh())
                || !hariIni.equals(jurnal.getTanggal()))) {
            throw new AkuntansiException("Staf hanya dapat membatalkan pengeluaran yang dicatatnya sendiri pada "
                    + "hari yang sama. Minta manajer untuk membatalkannya.");
        }
        String bersih = alasan == null || alasan.isBlank() ? "" : ": " + KasbonService.potong(alasan.trim(), 120);
        return jurnalService.buatPembalik(user, jurnalId, hariIni, "batal pengeluaran" + bersih);
    }

    private static JurnalUmum baris(Account akun, JenisSaldo sisi, BigDecimal nominal) {
        JurnalUmum b = new JurnalUmum();
        b.setAccount(akun);
        b.setJenisSaldo(sisi);
        b.setNominal(Uang.normal(nominal));
        return b;
    }
}
