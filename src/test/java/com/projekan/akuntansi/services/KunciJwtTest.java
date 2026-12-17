package com.projekan.akuntansi.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class KunciJwtTest {

    @TempDir
    Path folder;

    @Test
    void kunciAcakDibuatSekaliLaluDipakaiTerus() throws Exception {
        Path berkas = folder.resolve("dalam/kunci");
        byte[] pertama = KunciJwt.muat("", berkas.toString());
        assertThat(pertama).hasSizeGreaterThanOrEqualTo(32);
        assertThat(Files.readAllBytes(berkas)).isEqualTo(pertama);
        assertThat(KunciJwt.muat(null, berkas.toString())).isEqualTo(pertama);
        assertThat(KunciJwt.muat("", folder.resolve("lain").toString())).isNotEqualTo(pertama);
    }

    @Test
    void pengaturanLebihDiutamakanDariBerkas() {
        String rahasia = "kunci-khusus-tes-yang-cukup-panjang-0001";
        Path berkas = folder.resolve("kunci");
        assertThat(KunciJwt.muat(rahasia, berkas.toString())).isEqualTo(rahasia.getBytes());
        assertThat(berkas).doesNotExist();
    }

    @Test
    void kunciPendekDitolak() {
        assertThatThrownBy(() -> KunciJwt.muat("pendek", folder.resolve("kunci").toString()))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("terlalu pendek");
    }

    /** Server tetap jalan walau foldernya tidak bisa ditulis, dengan kunci sementara yang tetap acak. */
    @Test
    void folderTidakBisaDitulisMemakaiKunciSementara() throws Exception {
        Path berkasBiasa = Files.writeString(folder.resolve("bukan-folder"), "x");
        String lokasi = berkasBiasa.resolve("kunci").toString();
        assertThat(KunciJwt.muat("", lokasi)).hasSizeGreaterThanOrEqualTo(32)
                .isNotEqualTo(KunciJwt.muat("", lokasi));
    }
}
