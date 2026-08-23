package com.projekan.akuntansi.config;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * Membuat database bila belum ada, supaya aplikasi bisa langsung dijalankan di
 * mesin baru tanpa menyiapkan database secara manual lebih dulu.
 */
public final class PostgresDatabaseCreator {

	private static final String DUPLICATE_DATABASE_SQLSTATE = "42P04";

	private PostgresDatabaseCreator() {
	}

	public static void createDatabaseIfNotExists() {
		KonfigurasiDatabase konfigurasi = KonfigurasiDatabase.baca();
		if (konfigurasi == null || !konfigurasi.adalahPostgres()) {
			return;
		}

		String dbName = konfigurasi.namaDatabase();

		try (Connection connection = DriverManager.getConnection(
				konfigurasi.urlAdmin(), konfigurasi.username(), konfigurasi.password())) {
			if (!databaseExists(connection, dbName)) {
				createDatabase(connection, dbName);
				log("Database '" + dbName + "' tidak ditemukan, berhasil dibuat otomatis.");
			}
		} catch (SQLException e) {
			log("Tidak dapat terhubung ke PostgreSQL untuk cek database: " + e.getMessage());
		} catch (Exception e) {
			log("Gagal membuat database: " + e.getMessage());
		}
	}

	private static void createDatabase(Connection connection, String dbName) throws SQLException {
		try (Statement statement = connection.createStatement()) {
			statement.execute("CREATE DATABASE \"" + dbName + "\"");
		} catch (SQLException e) {
			if (!DUPLICATE_DATABASE_SQLSTATE.equals(e.getSQLState())) {
				throw e;
			}
		}
	}

	private static boolean databaseExists(Connection connection, String dbName) throws SQLException {
		try (PreparedStatement ps = connection.prepareStatement(
				"SELECT 1 FROM pg_database WHERE datname = ?")) {
			ps.setString(1, dbName);
			try (ResultSet rs = ps.executeQuery()) {
				return rs.next();
			}
		}
	}

	private static void log(String message) {
		System.out.println("[PostgresDatabaseCreator] " + message);
	}
}
