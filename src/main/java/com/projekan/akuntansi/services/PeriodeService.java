package com.projekan.akuntansi.services;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.PeriodeAkuntansi;
import com.projekan.akuntansi.models.StatusPeriode;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.PeriodeAkuntansiRepository;

/**
 * Pengelola periode buku.
 *
 * <p>
 * Periode dibuat otomatis pada saat jurnal pertama sebuah bulan disimpan, lalu
 * ditutup secara sengaja oleh manajer. Setelah tertutup, tidak ada jurnal baru
 * yang boleh masuk ke dalamnya, sehingga laporan yang sudah terbit tidak dapat
 * berubah tanpa jejak.
 */
@Service
public class PeriodeService {

    private final PeriodeAkuntansiRepository periodeRepository;

    public PeriodeService(PeriodeAkuntansiRepository periodeRepository) {
        this.periodeRepository = periodeRepository;
    }

    @Transactional(readOnly = true)
    public Optional<PeriodeAkuntansi> cari(User user, int tahun, int bulan) {
        return periodeRepository.findByUserAndTahunAndBulan(user, tahun, bulan);
    }

    @Transactional(readOnly = true)
    public List<PeriodeAkuntansi> daftar(User user) {
        return periodeRepository.findByUserOrderByTahunDescBulanDesc(user);
    }

    @Transactional(readOnly = true)
    public StatusPeriode status(User user, int tahun, int bulan) {
        return cari(user, tahun, bulan).map(PeriodeAkuntansi::getStatus).orElse(StatusPeriode.TERBUKA);
    }

    @Transactional(readOnly = true)
    public boolean tertutup(User user, int tahun, int bulan) {
        return status(user, tahun, bulan) == StatusPeriode.TERTUTUP;
    }

    /** Mengambil periode untuk sebuah tanggal, membuatnya bila belum ada. */
    @Transactional
    public PeriodeAkuntansi periodeUntuk(User user, LocalDate tanggal) {
        return periodeRepository.findByUserAndTahunAndBulan(user, tanggal.getYear(), tanggal.getMonthValue())
                .orElseGet(() -> {
                    PeriodeAkuntansi periode = new PeriodeAkuntansi();
                    periode.setUser(user);
                    periode.setTahun(tanggal.getYear());
                    periode.setBulan(tanggal.getMonthValue());
                    periode.setStatus(StatusPeriode.TERBUKA);
                    return periodeRepository.save(periode);
                });
    }

    /**
     * Menolak perubahan pada periode yang sudah ditutup. Dipanggil sebelum setiap
     * penyimpanan, posting, dan pembalikan jurnal.
     */
    @Transactional
    public void pastikanTerbuka(User user, LocalDate tanggal) {
        PeriodeAkuntansi periode = periodeUntuk(user, tanggal);
        if (periode.isTertutup()) {
            throw new AkuntansiException("Periode " + periode.getLabel()
                    + " sudah ditutup, sehingga tidak menerima jurnal baru maupun perubahan. "
                    + "Buka kembali periode tersebut bila memang perlu diperbaiki.");
        }
    }

    @Transactional
    public PeriodeAkuntansi tandaiTertutup(User user, int tahun, int bulan) {
        PeriodeAkuntansi periode = periodeUntuk(user, LocalDate.of(tahun, bulan, 1));
        periode.setStatus(StatusPeriode.TERTUTUP);
        periode.setDitutupPada(java.time.LocalDateTime.now());
        periode.setDitutupOleh(user.getUsername());
        return periodeRepository.save(periode);
    }

    @Transactional
    public PeriodeAkuntansi tandaiTerbuka(User user, int tahun, int bulan) {
        PeriodeAkuntansi periode = periodeUntuk(user, LocalDate.of(tahun, bulan, 1));
        periode.setStatus(StatusPeriode.TERBUKA);
        periode.setDitutupPada(null);
        periode.setDitutupOleh(null);
        return periodeRepository.save(periode);
    }

    public static LocalDate awalBulan(int tahun, int bulan) {
        return LocalDate.of(tahun, bulan, 1);
    }

    public static LocalDate akhirBulan(int tahun, int bulan) {
        LocalDate awal = awalBulan(tahun, bulan);
        return awal.withDayOfMonth(awal.lengthOfMonth());
    }
}
