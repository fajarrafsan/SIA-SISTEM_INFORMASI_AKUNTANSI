package com.projekan.akuntansi.services;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.SaldoAkun;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.AccountRepository;
import com.projekan.akuntansi.repository.JurnalUmumRepository;
import com.projekan.akuntansi.repository.SaldoAkunRow;

/**
 * Sumber tunggal perhitungan saldo akun.
 *
 * <p>
 * Buku besar, neraca saldo, laba rugi, dan neraca semuanya membaca saldo dari
 * sini. Sebelumnya masing-masing menghitung sendiri — sebagian di controller,
 * sebagian di JavaScript — sehingga aturan yang sama ditulis ulang beberapa kali
 * dengan hasil yang tidak selalu sama.
 *
 * <p>
 * Hanya jurnal berstatus {@link StatusJurnal#POSTED} yang dijumlahkan, sehingga
 * entri yang masih draft tidak pernah memengaruhi laporan.
 */
@Service
public class SaldoService {

    private final AccountRepository accountRepository;
    private final JurnalUmumRepository jurnalUmumRepository;

    public SaldoService(AccountRepository accountRepository, JurnalUmumRepository jurnalUmumRepository) {
        this.accountRepository = accountRepository;
        this.jurnalUmumRepository = jurnalUmumRepository;
    }

    /**
     * Saldo setiap akun sampai dengan tanggal tertentu, sejak awal pembukuan.
     * Inilah dasar saldo awal periode: akumulasi seluruh mutasi sebelum periode
     * berjalan dimulai.
     */
    @Transactional(readOnly = true)
    public Map<Long, SaldoAkun> saldoSampai(User user, LocalDate sampai, Collection<TipeJurnal> tipeJurnal) {
        List<SaldoAkunRow> baris = jurnalUmumRepository.ringkasSaldoSampai(
                user.getId(), StatusJurnal.POSTED, tipeJurnal, sampai,
                JenisSaldo.DEBIT, JenisSaldo.KREDIT);
        return rakit(user, baris);
    }

    /** Mutasi setiap akun dalam satu rentang tanggal saja. */
    @Transactional(readOnly = true)
    public Map<Long, SaldoAkun> saldoRentang(User user, LocalDate dari, LocalDate sampai,
            Collection<TipeJurnal> tipeJurnal) {
        List<SaldoAkunRow> baris = jurnalUmumRepository.ringkasSaldoRentang(
                user.getId(), StatusJurnal.POSTED, tipeJurnal, dari, sampai,
                JenisSaldo.DEBIT, JenisSaldo.KREDIT);
        return rakit(user, baris);
    }

    /** Saldo seluruh akun, terurut nomor akun, termasuk yang bersaldo nol. */
    @Transactional(readOnly = true)
    public List<SaldoAkun> daftarSaldoSampai(User user, LocalDate sampai, Collection<TipeJurnal> tipeJurnal) {
        return new ArrayList<>(saldoSampai(user, sampai, tipeJurnal).values());
    }

    /**
     * Menggabungkan hasil agregasi dengan seluruh akun milik pengguna, agar akun
     * yang belum punya mutasi tetap muncul dengan saldo nol dan urutan nomor akun
     * tetap terjaga.
     */
    private Map<Long, SaldoAkun> rakit(User user, List<SaldoAkunRow> baris) {
        Map<Long, SaldoAkunRow> perAkun = new HashMap<>();
        for (SaldoAkunRow row : baris) {
            perAkun.put(row.getAccountId(), row);
        }

        Map<Long, SaldoAkun> hasil = new LinkedHashMap<>();
        for (Account account : accountRepository.findByUserOrderByNoReffAsc(user)) {
            SaldoAkunRow row = perAkun.get(account.getId());
            hasil.put(account.getId(), row == null
                    ? SaldoAkun.kosong(account)
                    : new SaldoAkun(account, row.getTotalDebit(), row.getTotalKredit()));
        }
        return hasil;
    }
}
