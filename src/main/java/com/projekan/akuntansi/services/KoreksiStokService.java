package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.AlasanKoreksi;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.KoreksiStok;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.SumberDana;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.KoreksiStokRepository;
import com.projekan.akuntansi.repository.ProdukRepository;
import com.projekan.akuntansi.util.Uang;

/**
 * Menyamakan stok tercatat dengan barang yang sebenarnya ada.
 *
 * <p>
 * Barang yang rusak atau hilang dipindahkan dari Persediaan ke Beban Kerugian
 * Stok sebesar harga modalnya, jadi laba ikut berkurang. Salah mengisi jumlah di
 * Tambah stok bukan kerugian: nilainya dikembalikan ke sumber dana yang dulu
 * terpotong.
 */
@Service
public class KoreksiStokService {

    private final KoreksiStokRepository koreksiRepository;
    private final ProdukRepository produkRepository;
    private final PenjualanService penjualanService;
    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final PeriodeService periodeService;
    private final KunciPembukuan kunciPembukuan;

    public KoreksiStokService(KoreksiStokRepository koreksiRepository, ProdukRepository produkRepository,
            PenjualanService penjualanService, AccountService accountService, JurnalService jurnalService,
            PeriodeService periodeService, KunciPembukuan kunciPembukuan) {
        this.koreksiRepository = koreksiRepository;
        this.produkRepository = produkRepository;
        this.penjualanService = penjualanService;
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.periodeService = periodeService;
        this.kunciPembukuan = kunciPembukuan;
    }

    /**
     * Mencatat koreksi stok bertanggal hari ini.
     *
     * @param stokTercatat   stok yang tampil di layar saat barangnya dihitung. Bila
     *                       sudah berubah, misalnya baru terjual di HP lain,
     *                       koreksinya ditolak supaya penjualan itu tidak terhapus
     * @param stokSebenarnya jumlah barang yang benar-benar ada
     * @param sumber         dana yang dulu dipakai, hanya untuk salah catat
     */
    @Transactional
    public KoreksiStok koreksi(User user, Long produkId, int stokTercatat, int stokSebenarnya,
            AlasanKoreksi alasan, SumberDana sumber, String catatan) {
        kunciPembukuan.ambil(user);
        Produk produk = penjualanService.ambilProduk(user, produkId);
        if (!produk.isBerstok()) {
            throw new AkuntansiException("Hanya barang fisik yang punya stok untuk dikoreksi.");
        }
        if (alasan == null) {
            throw new AkuntansiException("Pilih alasan koreksinya.");
        }
        if (stokSebenarnya < 0) {
            throw new AkuntansiException("Stok tidak boleh negatif.");
        }
        if (produk.getStok() != stokTercatat) {
            throw new AkuntansiException("Stok " + produk.getNama() + " baru saja berubah menjadi "
                    + produk.getStok() + ". Hitung lagi barangnya, lalu ulangi koreksinya.");
        }
        int selisih = stokSebenarnya - stokTercatat;
        if (selisih == 0) {
            throw new AkuntansiException("Stoknya sudah sama, tidak ada yang perlu dikoreksi.");
        }
        if (selisih > 0 && alasan == AlasanKoreksi.SALAH_CATAT) {
            throw new AkuntansiException("Kalau barang yang dicatat kurang dari yang dibeli, pakai Tambah stok "
                    + "supaya uang pembeliannya ikut tercatat.");
        }
        if (selisih > 0 && alasan != AlasanKoreksi.SALAH_HITUNG) {
            throw new AkuntansiException("Barang rusak atau hilang mengurangi stok. Kalau barangnya ternyata lebih "
                    + "banyak, pilih alasan Hasil hitung ulang.");
        }

        LocalDate tanggal = PenjualanService.hariIni();
        BigDecimal nilai = Uang.kali(produk.getHargaPokok(), BigDecimal.valueOf(Math.abs(selisih)));
        String bersih = catatan == null || catatan.isBlank() ? null : KasbonService.potong(catatan.trim(), 100);

        KoreksiStok koreksi = new KoreksiStok();
        koreksi.setUser(user);
        koreksi.setProduk(produk);
        koreksi.setTanggal(tanggal);
        koreksi.setStokLama(stokTercatat);
        koreksi.setStokBaru(stokSebenarnya);
        koreksi.setAlasan(alasan);
        koreksi.setNilai(nilai);
        koreksi.setCatatan(bersih);

        if (Uang.lebihDariNol(nilai)) {
            Account persediaan = accountService.akunBaku(user, BaganAkunStandar.PERSEDIAAN);
            Account lawan = alasan == AlasanKoreksi.SALAH_CATAT
                    ? accountService.akunBaku(user, (sumber == null ? SumberDana.KAS : sumber).getNoReff())
                    : accountService.pastikanAkunBaku(user, BaganAkunStandar.KERUGIAN_STOK);
            String keterangan = "Koreksi stok " + produk.getLabel() + " dari " + stokTercatat + " ke "
                    + stokSebenarnya + ": " + alasan.getLabel().toLowerCase(Locale.ROOT)
                    + (bersih == null ? "" : " — " + bersih);
            List<JurnalUmum> baris = new ArrayList<>();
            baris.add(baris(selisih < 0 ? lawan : persediaan, JenisSaldo.DEBIT, nilai));
            baris.add(baris(selisih < 0 ? persediaan : lawan, JenisSaldo.KREDIT, nilai));
            koreksi.setJurnal(jurnalService.simpanJurnalSistem(user, tanggal, KasbonService.potong(keterangan, 200),
                    TipeJurnal.UMUM, baris, true));
        } else {
            periodeService.pastikanTerbuka(user, tanggal);
        }

        produk.setStok(stokSebenarnya);
        produkRepository.save(produk);
        return koreksiRepository.save(koreksi);
    }

    /** Koreksi terakhir sebuah produk, terbaru lebih dulu. */
    @Transactional(readOnly = true)
    public List<KoreksiStok> riwayat(User user, Long produkId, int batas) {
        return koreksiRepository.terbaru(user.getId(), penjualanService.ambilProduk(user, produkId).getId(),
                PageRequest.of(0, batas));
    }

    /** Rugi dari barang rusak, hilang, atau selisih hitung pada satu rentang tanggal. */
    @Transactional(readOnly = true)
    public BigDecimal kerugian(User user, LocalDate dari, LocalDate sampai) {
        return Uang.normal(koreksiRepository.kerugian(user.getId(), dari, sampai));
    }

    private static JurnalUmum baris(Account akun, JenisSaldo sisi, BigDecimal nominal) {
        JurnalUmum b = new JurnalUmum();
        b.setAccount(akun);
        b.setJenisSaldo(sisi);
        b.setNominal(Uang.normal(nominal));
        return b;
    }
}
