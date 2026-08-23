package com.projekan.akuntansi;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import com.projekan.akuntansi.config.PostgresDatabaseCreator;
import com.projekan.akuntansi.config.SchemaMigration;

@SpringBootApplication
public class AkuntansiApplication {

	public static void main(String[] args) {
		// Urutannya penting: database harus ada, skema lama harus disesuaikan,
		// baru Hibernate boleh memetakan entitas ke tabelnya.
		PostgresDatabaseCreator.createDatabaseIfNotExists();
		SchemaMigration.jalankan();
		SpringApplication.run(AkuntansiApplication.class, args);
	}

}
