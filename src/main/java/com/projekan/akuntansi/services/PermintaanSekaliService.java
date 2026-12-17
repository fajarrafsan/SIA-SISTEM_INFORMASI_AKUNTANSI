package com.projekan.akuntansi.services;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.function.Supplier;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.PermintaanTersimpan;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.PermintaanTersimpanRepository;

/**
 * Memastikan satu permintaan simpan hanya dicatat sekali.
 *
 * <p>
 * Saat sinyal putus, aplikasi tidak tahu apakah penjualannya sudah masuk atau
 * belum, lalu kasir menekan Simpan lagi. Aplikasi mengirim kunci acak yang sama
 * pada percobaan ulang itu; bila kuncinya sudah dikenal, hasil yang lama
 * dikembalikan dan tidak ada catatan baru.
 *
 * <p>
 * Kuncinya disimpan dalam transaksi yang sama dengan catatannya. Pencatatan
 * yang gagal tidak meninggalkan kunci, sehingga boleh dicoba lagi.
 */
@Service
public class PermintaanSekaliService {

    private static final int PANJANG_KUNCI = 64;

    private final PermintaanTersimpanRepository repository;
    private final KunciPembukuan kunciPembukuan;

    public PermintaanSekaliService(PermintaanTersimpanRepository repository, KunciPembukuan kunciPembukuan) {
        this.repository = repository;
        this.kunciPembukuan = kunciPembukuan;
    }

    /**
     * Menjalankan {@code aksi} bila kuncinya belum pernah dipakai.
     *
     * @param kunci kunci dari klien; kosong berarti klien lama yang belum
     *              mengirimnya, dan aksinya langsung dijalankan
     * @param isi   isi permintaan, dibandingkan lewat {@code toString()}-nya
     * @param aksi  pencatatan yang mengembalikan id catatannya
     * @return id catatan, baik yang baru maupun yang lama
     */
    @Transactional
    public Long jalankan(User user, String kunci, String jenis, Object isi, Supplier<Long> aksi) {
        if (kunci == null || kunci.isBlank()) {
            return aksi.get();
        }
        String bersih = kunci.trim();
        if (bersih.length() > PANJANG_KUNCI) {
            throw new AkuntansiException("Kunci permintaan terlalu panjang.");
        }

        kunciPembukuan.ambil(user);
        String sidik = sidik(isi);
        Optional<PermintaanTersimpan> lama = repository.findByUserAndKunci(user, bersih);
        if (lama.isPresent()) {
            if (!lama.get().getJenis().equals(jenis) || !lama.get().getSidik().equals(sidik)) {
                throw new AkuntansiException("Kiriman sebelumnya ternyata sudah tersimpan dengan isi yang "
                        + "berbeda. Cek dulu daftarnya, lalu buka formulir baru bila masih ada yang perlu dicatat.");
            }
            return lama.get().getHasilId();
        }

        Long id = aksi.get();
        PermintaanTersimpan catatan = new PermintaanTersimpan();
        catatan.setUser(user);
        catatan.setKunci(bersih);
        catatan.setJenis(jenis);
        catatan.setSidik(sidik);
        catatan.setHasilId(id);
        catatan.setDibuatPada(Instant.now());
        repository.save(catatan);
        return id;
    }

    private static String sidik(Object isi) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256")
                    .digest(String.valueOf(isi).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
