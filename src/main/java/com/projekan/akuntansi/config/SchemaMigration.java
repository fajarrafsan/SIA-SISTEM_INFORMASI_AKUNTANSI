package com.projekan.akuntansi.config;

import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;

import com.projekan.akuntansi.services.BaganAkunStandar;

/**
 * Migrasi data pembukuan lama ke bentuk yang baru.
 *
 * <p>
 * Dijalankan lewat JDBC langsung dari {@code main}, sebelum Spring dan Hibernate
 * hidup. Urutan itu disengaja: Hibernate dengan {@code ddl-auto=update} tidak
 * bisa menambahkan kolom NOT NULL pada tabel yang sudah berisi data, dan tidak
 * pernah mengubah tipe kolom yang sudah ada. Kedua hal itu harus beres lebih
 * dulu, barulah pemetaan entitas cocok dengan skemanya.
 *
 * <p>
 * Seluruh langkah bersifat idempoten, sehingga aman dijalankan berulang kali.
 * Pada pemasangan baru yang tabelnya belum ada, migrasi ini tidak melakukan
 * apa-apa dan membiarkan Hibernate membuat skemanya sendiri.
 */
public final class SchemaMigration {

    private SchemaMigration() {
    }

    public static void jalankan() {
        KonfigurasiDatabase konfigurasi = KonfigurasiDatabase.baca();
        if (konfigurasi == null || !konfigurasi.adalahPostgres()) {
            return;
        }

        try (Connection c = DriverManager.getConnection(
                konfigurasi.url(), konfigurasi.username(), konfigurasi.password())) {
            if (!adaTabel(c, "account")) {
                log("Belum ada tabel lama, migrasi dilewati.");
                return;
            }
            migrasiAccount(c);
            migrasiJurnal(c);
            migrasiJurnalUmum(c);
            migrasiUser(c);
            migrasiPembukuanBersama(c);
            migrasiPenjualan(c);
            log("Migrasi skema selesai.");
        } catch (SQLException e) {
            log("Tidak dapat menjalankan migrasi: " + e.getMessage());
        }
    }

    // ---------------------------------------------------------------- account

    private static void migrasiAccount(Connection c) throws SQLException {
        eksekusi(c, "ALTER TABLE account ADD COLUMN IF NOT EXISTS tipe_akun varchar(20)");
        eksekusi(c, "ALTER TABLE account ADD COLUMN IF NOT EXISTS saldo_normal varchar(10)");
        eksekusi(c, "ALTER TABLE account ADD COLUMN IF NOT EXISTS aktif boolean DEFAULT true");
        eksekusi(c, "UPDATE account SET aktif = true WHERE aktif IS NULL");

        int diisi = isiKlasifikasiAkun(c);
        if (diisi > 0) {
            log(diisi + " akun lama diisi tipe akun dan saldo normalnya berdasarkan namanya.");
        }
        eksekusi(c, "ALTER TABLE account ALTER COLUMN aktif SET NOT NULL");
    }

    /**
     * Mengisi tipe akun dan saldo normal untuk akun yang dibuat sebelum kedua
     * kolom itu ada, dengan menebak dari nama akunnya.
     *
     * <p>
     * Ini satu-satunya tempat klasifikasi akun ditebak dari teks, dan hanya
     * berjalan sekali. Setelah terisi, seluruh laporan membaca klasifikasi dari
     * kolom, tidak pernah lagi dari nama.
     */
    private static int isiKlasifikasiAkun(Connection c) throws SQLException {
        List<long[]> kosong = new ArrayList<>();
        List<String> nama = new ArrayList<>();

        try (PreparedStatement ps = c.prepareStatement(
                "SELECT id, nama_reff FROM account WHERE tipe_akun IS NULL OR saldo_normal IS NULL");
                ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                kosong.add(new long[] { rs.getLong("id") });
                nama.add(rs.getString("nama_reff"));
            }
        }
        if (kosong.isEmpty()) {
            return 0;
        }

        try (PreparedStatement ps = c.prepareStatement(
                "UPDATE account SET tipe_akun = ?, saldo_normal = ? WHERE id = ?")) {
            for (int i = 0; i < kosong.size(); i++) {
                BaganAkunStandar.Definisi d = BaganAkunStandar.tebakDariNama(nama.get(i));
                ps.setString(1, d.tipe().name());
                ps.setString(2, d.saldoNormal().name());
                ps.setLong(3, kosong.get(i)[0]);
                ps.addBatch();
            }
            ps.executeBatch();
        }
        return kosong.size();
    }

    // ----------------------------------------------------------------- jurnal

    private static void migrasiJurnal(Connection c) throws SQLException {
        if (!adaTabel(c, "jurnal")) {
            return;
        }
        eksekusi(c, "ALTER TABLE jurnal ADD COLUMN IF NOT EXISTS no_bukti varchar(30)");
        eksekusi(c, "ALTER TABLE jurnal ADD COLUMN IF NOT EXISTS keterangan varchar(200)");
        eksekusi(c, "ALTER TABLE jurnal ADD COLUMN IF NOT EXISTS tipe varchar(20)");
        eksekusi(c, "ALTER TABLE jurnal ADD COLUMN IF NOT EXISTS status varchar(10)");
        eksekusi(c, "ALTER TABLE jurnal ADD COLUMN IF NOT EXISTS jurnal_asal_id bigint");
        eksekusi(c, "ALTER TABLE jurnal ADD COLUMN IF NOT EXISTS dibuat_pada timestamp");
        eksekusi(c, "ALTER TABLE jurnal ADD COLUMN IF NOT EXISTS diubah_pada timestamp");
        eksekusi(c, "ALTER TABLE jurnal ADD COLUMN IF NOT EXISTS dibuat_oleh varchar(60)");

        eksekusi(c, "UPDATE jurnal SET tipe = 'UMUM' WHERE tipe IS NULL");
        // Jurnal lama selalu ikut diperhitungkan di laporan, jadi setara POSTED.
        eksekusi(c, "UPDATE jurnal SET status = 'POSTED' WHERE status IS NULL");
        eksekusi(c, "UPDATE jurnal SET keterangan = 'Jurnal hasil migrasi data lama' "
                + "WHERE keterangan IS NULL OR keterangan = ''");

        int diberiNomor = isiNomorBukti(c);
        if (diberiNomor > 0) {
            log(diberiNomor + " jurnal lama diberi nomor bukti.");
        }

        eksekusi(c, "ALTER TABLE jurnal ALTER COLUMN tipe SET NOT NULL");
        eksekusi(c, "ALTER TABLE jurnal ALTER COLUMN status SET NOT NULL");
    }

    /** Memberi nomor bukti berurut per pengguna dan per bulan pada jurnal lama. */
    private static int isiNomorBukti(Connection c) throws SQLException {
        record Baris(long id, long userId, int tahun, int bulan) {
        }
        List<Baris> tanpaNomor = new ArrayList<>();

        try (PreparedStatement ps = c.prepareStatement(
                "SELECT id, COALESCE(user_id, 0) AS user_id, "
                        + "EXTRACT(YEAR FROM tanggal) AS th, EXTRACT(MONTH FROM tanggal) AS bl "
                        + "FROM jurnal WHERE no_bukti IS NULL "
                        + "ORDER BY user_id, EXTRACT(YEAR FROM tanggal), EXTRACT(MONTH FROM tanggal), id");
                ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                tanpaNomor.add(new Baris(rs.getLong("id"), rs.getLong("user_id"),
                        rs.getInt("th"), rs.getInt("bl")));
            }
        }
        if (tanpaNomor.isEmpty()) {
            return 0;
        }

        try (PreparedStatement ps = c.prepareStatement("UPDATE jurnal SET no_bukti = ? WHERE id = ?")) {
            String kelompokSebelumnya = null;
            int urutan = 0;
            for (Baris b : tanpaNomor) {
                String kelompok = b.userId() + "|" + b.tahun() + "|" + b.bulan();
                if (!kelompok.equals(kelompokSebelumnya)) {
                    kelompokSebelumnya = kelompok;
                    urutan = 0;
                }
                urutan++;
                ps.setString(1, String.format("JU-%04d-%02d-%04d", b.tahun(), b.bulan(), urutan));
                ps.setLong(2, b.id());
                ps.addBatch();
            }
            ps.executeBatch();
        }
        return tanpaNomor.size();
    }

    // ------------------------------------------------------------ jurnal_umum

    /**
     * Mengubah kolom nilai uang dari bilangan pecahan biner menjadi
     * {@code numeric(19,2)}, sekaligus mengganti namanya menjadi {@code nominal}.
     */
    private static void migrasiJurnalUmum(Connection c) throws SQLException {
        if (!adaTabel(c, "jurnal_umum")) {
            return;
        }
        boolean adaSaldo = adaKolom(c, "jurnal_umum", "saldo");
        boolean adaNominal = adaKolom(c, "jurnal_umum", "nominal");

        if (adaSaldo && !adaNominal) {
            eksekusi(c, "ALTER TABLE jurnal_umum RENAME COLUMN saldo TO nominal");
            log("Kolom jurnal_umum.saldo diganti nama menjadi nominal.");
            adaNominal = true;
        }
        if (!adaNominal) {
            return;
        }

        eksekusi(c, "ALTER TABLE jurnal_umum ALTER COLUMN nominal TYPE numeric(19,2) "
                + "USING ROUND(nominal::numeric, 2)");

        int nol = hitung(c, "SELECT COUNT(*) FROM jurnal_umum WHERE nominal IS NULL");
        if (nol > 0) {
            eksekusi(c, "UPDATE jurnal_umum SET nominal = 0 WHERE nominal IS NULL");
            log(nol + " baris jurnal lama bernilai kosong, diisi nol. "
                    + "Periksa kembali baris tersebut di halaman Jurnal Umum.");
        }
        eksekusi(c, "ALTER TABLE jurnal_umum ALTER COLUMN nominal SET NOT NULL");
    }

    // ------------------------------------------------------------------- user

    private static void migrasiUser(Connection c) throws SQLException {
        if (!adaTabel(c, "user")) {
            return;
        }
        eksekusi(c, "ALTER TABLE \"user\" ADD COLUMN IF NOT EXISTS role varchar(20)");
        eksekusi(c, "UPDATE \"user\" SET role = 'STAF' WHERE role IS NULL");
        // Pengguna pertama menjadi manajer agar selalu ada yang berwenang memposting.
        eksekusi(c, "UPDATE \"user\" SET role = 'MANAJER' "
                + "WHERE id = (SELECT MIN(id) FROM \"user\")");
        eksekusi(c, "ALTER TABLE \"user\" ALTER COLUMN role SET NOT NULL");

        // Pengguna lama terlanjur aktif sebelum ada verifikasi email, jadi
        // dianggap terverifikasi agar tidak terkunci di luar sistem.
        eksekusi(c, "ALTER TABLE \"user\" ADD COLUMN IF NOT EXISTS email_terverifikasi boolean");
        eksekusi(c, "UPDATE \"user\" SET email_terverifikasi = true WHERE email_terverifikasi IS NULL");
        eksekusi(c, "ALTER TABLE \"user\" ALTER COLUMN email_terverifikasi SET NOT NULL");

        // Pengguna yang sudah ada tetap bisa masuk; hanya pendaftar baru yang
        // harus disetujui manajer.
        eksekusi(c, "ALTER TABLE \"user\" ADD COLUMN IF NOT EXISTS status_akses varchar(20)");
        eksekusi(c, "UPDATE \"user\" SET status_akses = 'AKTIF' WHERE status_akses IS NULL OR role = 'MANAJER'");
        eksekusi(c, "ALTER TABLE \"user\" ALTER COLUMN status_akses SET NOT NULL");

        eksekusi(c, "ALTER TABLE \"user\" ADD COLUMN IF NOT EXISTS versi_sesi integer NOT NULL DEFAULT 0");
    }

    // ------------------------------------------------------ pembukuan bersama

    /**
     * Menyatukan data lama yang sebelumnya dibuat sebagai buku pribadi setiap
     * pengguna. Aplikasi ini adalah satu pemasangan untuk satu perusahaan:
     * manajer pertama menjadi pemilik teknis data, sedangkan nama staf tetap
     * tersimpan pada kolom audit {@code dibuat_oleh}.
     *
     * <p>
     * Migrasi ini idempoten. Akun dengan nomor yang sama dipetakan ke akun
     * perusahaan sebelum salinan staf dihapus; nomor jurnal dan faktur kemudian
     * disusun ulang agar batas uniknya tetap terpenuhi setelah kepemilikan
     * digabung.
     */
    private static void migrasiPembukuanBersama(Connection c) throws SQLException {
        if (!adaTabel(c, "user") || !adaTabel(c, "jurnal")) {
            return;
        }

        long pemilikId;
        try (Statement st = c.createStatement();
                ResultSet rs = st.executeQuery(
                        "SELECT id FROM \"user\" WHERE role = 'MANAJER' ORDER BY id LIMIT 1")) {
            if (!rs.next()) {
                return;
            }
            pemilikId = rs.getLong(1);
        }

        int dataTerpisah = hitung(c, "SELECT COUNT(*) FROM jurnal WHERE user_id IS DISTINCT FROM " + pemilikId)
                + hitung(c, "SELECT COUNT(*) FROM account WHERE user_id IS DISTINCT FROM " + pemilikId);
        if (dataTerpisah == 0) {
            return;
        }

        boolean autoCommitSemula = c.getAutoCommit();
        c.setAutoCommit(false);
        try {
            // Pertahankan siapa pencatat aslinya sebelum user_id menjadi pemilik buku.
            wajib(c, "UPDATE jurnal j SET dibuat_oleh = u.username FROM \"user\" u "
                    + "WHERE j.user_id = u.id AND (j.dibuat_oleh IS NULL OR j.dibuat_oleh = '')");
            if (adaTabel(c, "faktur_penjualan")) {
                wajib(c, "UPDATE faktur_penjualan f SET dibuat_oleh = u.username FROM \"user\" u "
                        + "WHERE f.user_id = u.id AND (f.dibuat_oleh IS NULL OR f.dibuat_oleh = '')");
            }

            // Baris jurnal staf memakai akun perusahaan dengan nomor yang sama.
            wajib(c, "UPDATE jurnal_umum ju SET account_id = tujuan.id "
                    + "FROM account asal JOIN account tujuan ON tujuan.user_id = " + pemilikId
                    + " AND tujuan.no_reff = asal.no_reff "
                    + "WHERE ju.account_id = asal.id AND asal.user_id IS DISTINCT FROM " + pemilikId);
            wajib(c, "DELETE FROM account asal USING account tujuan "
                    + "WHERE asal.user_id IS DISTINCT FROM " + pemilikId
                    + " AND tujuan.user_id = " + pemilikId + " AND tujuan.no_reff = asal.no_reff");
            wajib(c, "UPDATE account SET user_id = " + pemilikId
                    + " WHERE user_id IS DISTINCT FROM " + pemilikId);

            if (adaTabel(c, "pelanggan") && adaTabel(c, "faktur_penjualan")) {
                wajib(c, "UPDATE faktur_penjualan f SET pelanggan_id = tujuan.id "
                        + "FROM pelanggan asal JOIN pelanggan tujuan ON tujuan.user_id = " + pemilikId
                        + " AND tujuan.kode = asal.kode "
                        + "WHERE f.pelanggan_id = asal.id AND asal.user_id IS DISTINCT FROM " + pemilikId);
                wajib(c, "DELETE FROM pelanggan asal USING pelanggan tujuan "
                        + "WHERE asal.user_id IS DISTINCT FROM " + pemilikId
                        + " AND tujuan.user_id = " + pemilikId + " AND tujuan.kode = asal.kode");
                wajib(c, "UPDATE pelanggan SET user_id = " + pemilikId
                        + " WHERE user_id IS DISTINCT FROM " + pemilikId);
            }

            if (adaTabel(c, "produk") && adaTabel(c, "item_faktur")) {
                wajib(c, "UPDATE item_faktur i SET produk_id = tujuan.id "
                        + "FROM produk asal JOIN produk tujuan ON tujuan.user_id = " + pemilikId
                        + " AND tujuan.kode = asal.kode "
                        + "WHERE i.produk_id = asal.id AND asal.user_id IS DISTINCT FROM " + pemilikId);
                wajib(c, "DELETE FROM produk asal USING produk tujuan "
                        + "WHERE asal.user_id IS DISTINCT FROM " + pemilikId
                        + " AND tujuan.user_id = " + pemilikId + " AND tujuan.kode = asal.kode");
                wajib(c, "UPDATE produk SET user_id = " + pemilikId
                        + " WHERE user_id IS DISTINCT FROM " + pemilikId);
            }

            if (adaTabel(c, "periode_akuntansi")) {
                wajib(c, "UPDATE periode_akuntansi tujuan SET status = 'TERTUTUP', "
                        + "ditutup_oleh = COALESCE(tujuan.ditutup_oleh, asal.ditutup_oleh), "
                        + "ditutup_pada = COALESCE(tujuan.ditutup_pada, asal.ditutup_pada) "
                        + "FROM periode_akuntansi asal WHERE tujuan.user_id = " + pemilikId
                        + " AND asal.user_id IS DISTINCT FROM " + pemilikId
                        + " AND tujuan.tahun = asal.tahun AND tujuan.bulan = asal.bulan "
                        + "AND asal.status = 'TERTUTUP'");
                wajib(c, "DELETE FROM periode_akuntansi asal USING periode_akuntansi tujuan "
                        + "WHERE asal.user_id IS DISTINCT FROM " + pemilikId
                        + " AND tujuan.user_id = " + pemilikId
                        + " AND tujuan.tahun = asal.tahun AND tujuan.bulan = asal.bulan");
                wajib(c, "UPDATE periode_akuntansi SET user_id = " + pemilikId
                        + " WHERE user_id IS DISTINCT FROM " + pemilikId);
            }

            // Nama sementara mencegah benturan ketika dua buku sama-sama punya 0001.
            wajib(c, "UPDATE jurnal SET no_bukti = CONCAT('MIG-J-', id)");
            wajib(c, "UPDATE jurnal SET user_id = " + pemilikId);
            wajib(c, "WITH urut AS (SELECT id, "
                    + "CASE tipe WHEN 'PENYESUAIAN' THEN 'JP' WHEN 'PENUTUP' THEN 'JT' ELSE 'JU' END "
                    + "|| '-' || TO_CHAR(tanggal, 'YYYY-MM') || '-' || "
                    + "LPAD(ROW_NUMBER() OVER (PARTITION BY tipe, EXTRACT(YEAR FROM tanggal), "
                    + "EXTRACT(MONTH FROM tanggal) ORDER BY tanggal, id)::text, 4, '0') AS nomor "
                    + "FROM jurnal) UPDATE jurnal j SET no_bukti = urut.nomor FROM urut WHERE j.id = urut.id");

            if (adaTabel(c, "faktur_penjualan")) {
                wajib(c, "UPDATE faktur_penjualan SET nomor = CONCAT('MIG-F-', id)");
                wajib(c, "UPDATE faktur_penjualan SET user_id = " + pemilikId);
                wajib(c, "WITH urut AS (SELECT id, 'FJ-' || TO_CHAR(tanggal, 'YYYY-MM') || '-' || "
                        + "LPAD(ROW_NUMBER() OVER (PARTITION BY EXTRACT(YEAR FROM tanggal), "
                        + "EXTRACT(MONTH FROM tanggal) ORDER BY tanggal, id)::text, 4, '0') AS nomor "
                        + "FROM faktur_penjualan) UPDATE faktur_penjualan f SET nomor = urut.nomor "
                        + "FROM urut WHERE f.id = urut.id");
            }

            c.commit();
            log("Data pengguna lama disatukan ke pembukuan perusahaan milik manajer.");
        } catch (SQLException e) {
            c.rollback();
            throw e;
        } finally {
            c.setAutoCommit(autoCommitSemula);
        }
    }

    // -------------------------------------------------------------- penjualan

    /**
     * Kolom baru untuk penjualan pulsa: jenis produk (fisik atau elektrik),
     * kategori, status aktif, nomor tujuan, dan pembatalan faktur. Produk dan
     * faktur lama dianggap barang fisik yang aktif dan tidak dibatalkan.
     */
    private static void migrasiPenjualan(Connection c) throws SQLException {
        if (adaTabel(c, "produk")) {
            eksekusi(c, "ALTER TABLE produk ADD COLUMN IF NOT EXISTS jenis varchar(10) DEFAULT 'FISIK'");
            eksekusi(c, "UPDATE produk SET jenis = 'FISIK' WHERE jenis IS NULL");
            eksekusi(c, "ALTER TABLE produk ALTER COLUMN jenis SET NOT NULL");
            eksekusi(c, "ALTER TABLE produk ADD COLUMN IF NOT EXISTS kategori varchar(40)");
            eksekusi(c, "ALTER TABLE produk ADD COLUMN IF NOT EXISTS aktif boolean DEFAULT true");
            eksekusi(c, "UPDATE produk SET aktif = true WHERE aktif IS NULL");
            eksekusi(c, "ALTER TABLE produk ALTER COLUMN aktif SET NOT NULL");
        }
        if (adaTabel(c, "faktur_penjualan")) {
            eksekusi(c, "ALTER TABLE faktur_penjualan ADD COLUMN IF NOT EXISTS nomor_tujuan varchar(30)");
            eksekusi(c, "ALTER TABLE faktur_penjualan ADD COLUMN IF NOT EXISTS catatan varchar(200)");
            eksekusi(c, "ALTER TABLE faktur_penjualan ADD COLUMN IF NOT EXISTS dibatalkan boolean DEFAULT false");
            eksekusi(c, "UPDATE faktur_penjualan SET dibatalkan = false WHERE dibatalkan IS NULL");
            eksekusi(c, "ALTER TABLE faktur_penjualan ALTER COLUMN dibatalkan SET NOT NULL");
            eksekusi(c, "ALTER TABLE faktur_penjualan ADD COLUMN IF NOT EXISTS dibatalkan_pada timestamp");
            eksekusi(c, "ALTER TABLE faktur_penjualan ADD COLUMN IF NOT EXISTS dibatalkan_oleh varchar(60)");
            eksekusi(c, "ALTER TABLE faktur_penjualan ADD COLUMN IF NOT EXISTS alasan_batal varchar(150)");
            eksekusi(c, "ALTER TABLE faktur_penjualan ADD COLUMN IF NOT EXISTS jurnal_batal_id bigint");
        }
        if (adaTabel(c, "pembayaran_piutang")) {
            eksekusi(c, "ALTER TABLE pembayaran_piutang ADD COLUMN IF NOT EXISTS dibatalkan boolean DEFAULT false");
            eksekusi(c, "UPDATE pembayaran_piutang SET dibatalkan = false WHERE dibatalkan IS NULL");
            eksekusi(c, "ALTER TABLE pembayaran_piutang ALTER COLUMN dibatalkan SET NOT NULL");
            eksekusi(c, "ALTER TABLE pembayaran_piutang ADD COLUMN IF NOT EXISTS dibatalkan_pada timestamp");
            eksekusi(c, "ALTER TABLE pembayaran_piutang ADD COLUMN IF NOT EXISTS dibatalkan_oleh varchar(60)");
            eksekusi(c, "ALTER TABLE pembayaran_piutang ADD COLUMN IF NOT EXISTS alasan_batal varchar(150)");
            eksekusi(c, "ALTER TABLE pembayaran_piutang ADD COLUMN IF NOT EXISTS jurnal_batal_id bigint");
        }
    }

    // ---------------------------------------------------------------- bantuan

    private static void eksekusi(Connection c, String sql) {
        try (Statement st = c.createStatement()) {
            st.execute(sql);
        } catch (SQLException e) {
            log("Lewati: " + sql + " -> " + e.getMessage());
        }
    }

    /** Eksekusi wajib untuk migrasi transaksional; kegagalan harus rollback. */
    private static void wajib(Connection c, String sql) throws SQLException {
        try (Statement st = c.createStatement()) {
            st.executeUpdate(sql);
        }
    }

    private static boolean adaTabel(Connection c, String nama) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(
                "SELECT 1 FROM information_schema.tables "
                        + "WHERE table_schema = current_schema() AND table_name = ?")) {
            ps.setString(1, nama);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    private static boolean adaKolom(Connection c, String tabel, String kolom) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(
                "SELECT 1 FROM information_schema.columns "
                        + "WHERE table_schema = current_schema() AND table_name = ? AND column_name = ?")) {
            ps.setString(1, tabel);
            ps.setString(2, kolom);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    private static int hitung(Connection c, String sql) {
        try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            return rs.next() ? rs.getInt(1) : 0;
        } catch (SQLException e) {
            return 0;
        }
    }

    private static Properties bacaProperties() {
        Properties props = new Properties();
        try (InputStream input = SchemaMigration.class.getClassLoader()
                .getResourceAsStream("application.properties")) {
            if (input == null) {
                return null;
            }
            props.load(input);
            return props;
        } catch (Exception e) {
            log("Gagal membaca application.properties: " + e.getMessage());
            return null;
        }
    }

    private static void log(String message) {
        System.out.println("[SchemaMigration] " + message);
    }
}
