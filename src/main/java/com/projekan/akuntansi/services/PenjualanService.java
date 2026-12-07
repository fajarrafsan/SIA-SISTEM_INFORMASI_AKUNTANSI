package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.FakturForm;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.ItemFaktur;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.FakturPenjualanRepository;
import com.projekan.akuntansi.repository.PelangganRepository;
import com.projekan.akuntansi.repository.ProdukRepository;
import com.projekan.akuntansi.util.Uang;

/**
 * Siklus pendapatan: faktur penjualan yang menjurnal dirinya sendiri.
 *
 * <p>
 * Inilah bagian yang membuat aplikasi ini menjadi sistem informasi akuntansi,
 * bukan sekadar pencatat jurnal. Pengguna memasukkan transaksi dalam bahasa
 * bisnis — pelanggan, barang, kuantitas — dan sistem menurunkan jurnalnya
 * sendiri. Karena akun dipilih oleh aturan, bukan oleh pengguna, tidak ada lagi
 * peluang salah pilih akun pada transaksi rutin.
 *
 * <p>
 * Satu faktur menghasilkan satu jurnal berisi empat baris: pengakuan pendapatan
 * sebesar harga jual, dan pengakuan harga pokok penjualan sebesar harga pokok
 * barang yang keluar.
 */
@Service
public class PenjualanService {

    private final FakturPenjualanRepository fakturRepository;
    private final PelangganRepository pelangganRepository;
    private final ProdukRepository produkRepository;
    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final PeriodeService periodeService;

    public PenjualanService(FakturPenjualanRepository fakturRepository,
            PelangganRepository pelangganRepository, ProdukRepository produkRepository,
            AccountService accountService, JurnalService jurnalService, PeriodeService periodeService) {
        this.fakturRepository = fakturRepository;
        this.pelangganRepository = pelangganRepository;
        this.produkRepository = produkRepository;
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.periodeService = periodeService;
    }

    // ------------------------------------------------------------------ master

    @Transactional(readOnly = true)
    public List<Pelanggan> daftarPelanggan(User user) {
        return pelangganRepository.findByUserOrderByKodeAsc(user);
    }

    @Transactional(readOnly = true)
    public List<Produk> daftarProduk(User user) {
        return produkRepository.findByUserOrderByKodeAsc(user);
    }

    @Transactional
    public void simpanPelanggan(User user, Pelanggan pelanggan) {
        if (pelangganRepository.existsByUserAndKode(user, pelanggan.getKode())) {
            throw new KodeMasterException("Kode pelanggan " + pelanggan.getKode() + " sudah dipakai.");
        }
        pelanggan.setUser(user);
        pelangganRepository.save(pelanggan);
    }

    @Transactional
    public void simpanProduk(User user, Produk produk) {
        if (produkRepository.existsByUserAndKode(user, produk.getKode())) {
            throw new KodeMasterException("Kode produk " + produk.getKode() + " sudah dipakai.");
        }
        produk.setUser(user);
        produkRepository.save(produk);
    }

    public static class KodeMasterException extends AkuntansiException {
        public KodeMasterException(String message) {
            super(message);
        }
    }

    // ------------------------------------------------------------------ faktur

    @Transactional(readOnly = true)
    public List<FakturPenjualan> daftarFaktur(User user) {
        return fakturRepository.daftarMilikPengguna(user.getId());
    }

    @Transactional(readOnly = true)
    public FakturPenjualan ambilFaktur(User user, Long id) {
        return fakturRepository.cariMilikPengguna(id, user.getId())
                .orElseThrow(() -> new AkuntansiException("Faktur tidak ditemukan."));
    }

    /**
     * Menyimpan faktur sekaligus membangkitkan jurnalnya.
     *
     * <p>
     * Keduanya berada dalam satu transaksi. Bila jurnal gagal dibuat — misalnya
     * karena periodenya sudah ditutup atau akun bakunya belum ada — fakturnya
     * pun tidak tersimpan, sehingga tidak pernah ada faktur yang menggantung
     * tanpa catatan akuntansi.
     */
    @Transactional
    public FakturPenjualan simpanFaktur(User user, FakturForm form) {
        List<FakturForm.ItemForm> terisi = form.getItemsTerisi();

        for (FakturForm.ItemForm item : terisi) {
            if (item.isTidakLengkap()) {
                throw new AkuntansiException(
                        "Ada baris barang yang belum lengkap. Pilih produk dan isi kuantitas minimal 1.");
            }
        }
        if (terisi.isEmpty()) {
            throw new AkuntansiException("Faktur harus berisi minimal satu barang.");
        }

        periodeService.pastikanTerbuka(user, form.getTanggal());

        Pelanggan pelanggan = pelangganRepository.findById(form.getPelangganId())
                .filter(p -> p.getUser() != null && p.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new AkuntansiException("Pelanggan tidak ditemukan."));

        FakturPenjualan faktur = new FakturPenjualan();
        faktur.setUser(user);
        faktur.setTanggal(form.getTanggal());
        faktur.setPelanggan(pelanggan);
        faktur.setCaraBayar(form.getCaraBayar());

        for (FakturForm.ItemForm baris : terisi) {
            Produk produk = produkRepository.findById(baris.getProdukId())
                    .filter(p -> p.getUser() != null && p.getUser().getId().equals(user.getId()))
                    .orElseThrow(() -> new AkuntansiException("Produk tidak ditemukan."));

            if (produk.getStok() < baris.getKuantitas()) {
                throw new AkuntansiException(String.format(
                        "Stok %s tinggal %d, tidak cukup untuk penjualan %d unit.",
                        produk.getNama(), produk.getStok(), baris.getKuantitas()));
            }

            ItemFaktur item = new ItemFaktur();
            item.setProduk(produk);
            item.setKuantitas(baris.getKuantitas());
            item.setHargaJual(Uang.normal(produk.getHargaJual()));
            item.setHargaPokok(Uang.normal(produk.getHargaPokok()));
            faktur.tambahItem(item);

            produk.setStok(produk.getStok() - baris.getKuantitas());
            produkRepository.save(produk);
        }

        faktur.setNomor(nomorFakturBerikutnya(user, form.getTanggal()));
        FakturPenjualan tersimpan = fakturRepository.save(faktur);

        Jurnal jurnal = buatJurnalPenjualan(user, tersimpan);
        tersimpan.setJurnal(jurnal);
        return fakturRepository.save(tersimpan);
    }

    /**
     * Menurunkan jurnal dari sebuah faktur.
     *
     * <p>
     * Penjualan tunai mendebit Kas, penjualan kredit mendebit Piutang Usaha.
     * Baris harga pokok hanya dibuat bila barangnya memang punya harga pokok,
     * sehingga penjualan jasa tidak memaksa munculnya baris persediaan.
     */
    private Jurnal buatJurnalPenjualan(User user, FakturPenjualan faktur) {
        Account akunDebit = faktur.getCaraBayar() == CaraBayar.TUNAI
                ? accountService.akunBaku(user, BaganAkunStandar.KAS)
                : accountService.akunBaku(user, BaganAkunStandar.PIUTANG_USAHA);
        Account akunPenjualan = accountService.akunBaku(user, BaganAkunStandar.PENJUALAN);

        BigDecimal total = faktur.getTotal();
        BigDecimal totalPokok = faktur.getTotalPokok();

        List<JurnalUmum> baris = new ArrayList<>();
        baris.add(baris(akunDebit, JenisSaldo.DEBIT, total));
        baris.add(baris(akunPenjualan, JenisSaldo.KREDIT, total));

        if (totalPokok.signum() > 0) {
            Account akunHpp = accountService.akunBaku(user, BaganAkunStandar.HARGA_POKOK_PENJUALAN);
            Account akunPersediaan = accountService.akunBaku(user, BaganAkunStandar.PERSEDIAAN);
            baris.add(baris(akunHpp, JenisSaldo.DEBIT, totalPokok));
            baris.add(baris(akunPersediaan, JenisSaldo.KREDIT, totalPokok));
        }

        String keterangan = String.format("Penjualan %s kepada %s (%s)",
                faktur.getNomor(), faktur.getPelanggan().getNama(),
                faktur.getCaraBayar().getLabel().toLowerCase());

        return jurnalService.simpanJurnalSistem(user, faktur.getTanggal(), keterangan,
                TipeJurnal.UMUM, baris, true);
    }

    private JurnalUmum baris(Account account, JenisSaldo sisi, BigDecimal nominal) {
        JurnalUmum b = new JurnalUmum();
        b.setAccount(account);
        b.setJenisSaldo(sisi);
        b.setNominal(Uang.normal(nominal));
        return b;
    }

    private String nomorFakturBerikutnya(User user, LocalDate tanggal) {
        String awalan = String.format("FJ-%04d-%02d-", tanggal.getYear(), tanggal.getMonthValue());
        String terakhir = fakturRepository.nomorTerakhir(user.getId(), awalan);

        int urutan = 1;
        if (terakhir != null && terakhir.length() > awalan.length()) {
            try {
                urutan = Integer.parseInt(terakhir.substring(awalan.length())) + 1;
            } catch (NumberFormatException diabaikan) {
                urutan = 1;
            }
        }
        return awalan + String.format("%04d", urutan);
    }
}
