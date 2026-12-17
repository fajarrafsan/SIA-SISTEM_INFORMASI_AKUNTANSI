package com.projekan.akuntansi.services;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;
import java.util.function.Predicate;

import org.springframework.stereotype.Component;

/**
 * Menghitung percobaan per kunci (misalnya per akun atau per alamat) dalam
 * jendela waktu tetap, untuk menghambat tebak-tebakan password dan pendaftaran
 * massal.
 *
 * <p>
 * Hitungan disimpan di memori: cukup untuk satu server, dan kembali nol bila
 * server dimulai ulang.
 */
@Component
public class PembatasPercobaan {

    private static final int BATAS_BERSIHKAN = 5_000;

    private record Hitungan(long berakhir, int jumlah) {
    }

    private final ConcurrentHashMap<String, Hitungan> catatan = new ConcurrentHashMap<>();
    private final LongSupplier sekarang;
    private volatile long bersihkanLagi;

    public PembatasPercobaan() {
        this(System::currentTimeMillis);
    }

    PembatasPercobaan(LongSupplier sekarang) {
        this.sekarang = sekarang;
    }

    /**
     * Mencatat satu percobaan. Dihitung sebelum hasilnya diketahui, sehingga
     * banyak permintaan serentak tidak bisa lolos bersamaan.
     *
     * @throws TerlaluSeringException bila jatah di jendela waktu ini sudah habis
     */
    public void coba(String kunci, int batas, Duration jendela) {
        long kini = sekarang.getAsLong();
        buangYangBasi(kini);
        Hitungan h = catatan.compute(kunci, (k, lama) -> {
            if (lama == null || lama.berakhir() <= kini) {
                return new Hitungan(kini + jendela.toMillis(), 1);
            }
            // Percobaan saat terblokir tidak memperpanjang waktu tunggu.
            return lama.jumlah() > batas ? lama : new Hitungan(lama.berakhir(), lama.jumlah() + 1);
        });
        if (h.jumlah() > batas) {
            throw new TerlaluSeringException(Math.max(1, (h.berakhir() - kini + 999) / 1000));
        }
    }

    /** Menghapus hitungan, misalnya setelah password yang dimasukkan benar. */
    public void lupakan(String kunci) {
        catatan.remove(kunci);
    }

    public void lupakanYang(Predicate<String> cocok) {
        catatan.keySet().removeIf(cocok);
    }

    /** Membatalkan satu hitungan karena percobaannya ternyata sah. */
    public void kembalikan(String kunci) {
        catatan.computeIfPresent(kunci,
                (k, h) -> h.jumlah() <= 1 ? null : new Hitungan(h.berakhir(), h.jumlah() - 1));
    }

    private void buangYangBasi(long kini) {
        if (catatan.size() < BATAS_BERSIHKAN || kini < bersihkanLagi) {
            return;
        }
        bersihkanLagi = kini + 60_000;
        catatan.values().removeIf(h -> h.berakhir() <= kini);
    }
}
