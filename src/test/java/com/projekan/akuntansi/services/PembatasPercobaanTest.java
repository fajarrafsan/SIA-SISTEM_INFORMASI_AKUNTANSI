package com.projekan.akuntansi.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

class PembatasPercobaanTest {

    private static final Duration JENDELA = Duration.ofMinutes(15);

    private final AtomicLong jam = new AtomicLong(1_000_000);
    private final PembatasPercobaan pembatas = new PembatasPercobaan(jam::get);

    @Test
    void ditolakSetelahJatahHabisLaluBolehLagiSetelahWaktunya() {
        for (int i = 0; i < 3; i++) {
            pembatas.coba("a", 3, JENDELA);
        }
        jam.addAndGet(Duration.ofMinutes(10).toMillis());
        assertThatThrownBy(() -> pembatas.coba("a", 3, JENDELA))
                .isInstanceOfSatisfying(TerlaluSeringException.class,
                        e -> assertThat(e.getTungguDetik()).isEqualTo(300))
                .hasMessageContaining("5 menit");
        assertThatCode(() -> pembatas.coba("b", 3, JENDELA)).doesNotThrowAnyException();

        // Mencoba terus saat terblokir tidak memperpanjang waktu tunggu.
        jam.addAndGet(Duration.ofMinutes(5).toMillis());
        assertThatCode(() -> pembatas.coba("a", 3, JENDELA)).doesNotThrowAnyException();
    }

    @Test
    void percobaanYangSahTidakMenghabiskanJatah() {
        for (int i = 0; i < 20; i++) {
            pembatas.coba("a", 3, JENDELA);
            pembatas.kembalikan("a");
        }
        pembatas.coba("a", 1, JENDELA);
        pembatas.lupakan("a");
        assertThatCode(() -> pembatas.coba("a", 1, JENDELA)).doesNotThrowAnyException();
    }

    @Test
    void permintaanSerentakTidakLolosMelebihiJatah() {
        AtomicInteger lolos = new AtomicInteger();
        IntStream.range(0, 2_000).parallel().forEach(i -> {
            try {
                pembatas.coba("a", 5, JENDELA);
                lolos.incrementAndGet();
            } catch (TerlaluSeringException e) {
                // memang diharapkan
            }
        });
        assertThat(lolos).hasValue(5);
    }
}
