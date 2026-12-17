package com.projekan.akuntansi.api;

import java.time.DateTimeException;
import java.util.LinkedHashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import com.projekan.akuntansi.api.ApiDto.Galat;
import com.projekan.akuntansi.services.AkuntansiException;
import com.projekan.akuntansi.services.GagalMasukException;
import com.projekan.akuntansi.services.TerlaluSeringException;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Penerjemah galat REST API menjadi JSON {@link Galat}.
 *
 * <p>
 * Berprioritas tertinggi dan hanya berlaku untuk controller di paket
 * {@code api}, sehingga {@code GlobalExceptionHandler} milik halaman web —
 * yang merender halaman HTML — tidak pernah menangani permintaan API.
 */
@RestControllerAdvice(basePackageClasses = ApiExceptionHandler.class)
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    /** Pelanggaran aturan akuntansi: data valid secara format, tetapi ditolak pembukuan. */
    @ExceptionHandler(AkuntansiException.class)
    public ResponseEntity<Galat> aturanAkuntansi(AkuntansiException ex) {
        return galat(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage(), Map.of());
    }

    @ExceptionHandler(TerlaluSeringException.class)
    public ResponseEntity<Galat> terlaluSering(TerlaluSeringException ex) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getTungguDetik()))
                .body(new Galat(HttpStatus.TOO_MANY_REQUESTS.value(), ex.getMessage(), Map.of()));
    }

    @ExceptionHandler(GagalMasukException.class)
    public ResponseEntity<Galat> gagalMasuk(GagalMasukException ex) {
        HttpStatus status = ex.getAlasan() == GagalMasukException.Alasan.SALAH
                ? HttpStatus.UNAUTHORIZED
                : HttpStatus.FORBIDDEN;
        return galat(status, ex.getMessage(), Map.of());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Galat> tidakValid(MethodArgumentNotValidException ex) {
        Map<String, String> kolom = new LinkedHashMap<>();
        for (FieldError galat : ex.getBindingResult().getFieldErrors()) {
            kolom.putIfAbsent(galat.getField(), galat.getDefaultMessage());
        }
        String pesan = kolom.isEmpty() ? "Data yang dikirim tidak valid." : kolom.values().iterator().next();
        return galat(HttpStatus.BAD_REQUEST, pesan, kolom);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Galat> tidakTerbaca(HttpMessageNotReadableException ex) {
        return galat(HttpStatus.BAD_REQUEST,
                "Format data tidak dikenali. Periksa kembali isian tanggal, angka, dan pilihan.", Map.of());
    }

    @ExceptionHandler({ MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class,
            IllegalArgumentException.class, DateTimeException.class })
    public ResponseEntity<Galat> permintaanSalah(Exception ex) {
        return galat(HttpStatus.BAD_REQUEST, "Permintaan tidak valid: " + ex.getMessage(), Map.of());
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Galat> aksesDitolak(AccessDeniedException ex) {
        return galat(HttpStatus.FORBIDDEN, "Tindakan ini hanya boleh dilakukan oleh Manajer Keuangan.", Map.of());
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<Galat> belumMasuk(AuthenticationException ex) {
        return galat(HttpStatus.UNAUTHORIZED, "Sesi Anda berakhir atau belum masuk. Silakan masuk kembali.",
                Map.of());
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Galat> statusKhusus(ResponseStatusException ex) {
        return galat(ex.getStatusCode(), ex.getReason(), Map.of());
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<Galat> metodeSalah(HttpRequestMethodNotSupportedException ex) {
        return galat(HttpStatus.METHOD_NOT_ALLOWED, "Metode " + ex.getMethod() + " tidak didukung di alamat ini.",
                Map.of());
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Galat> tidakTerduga(Exception ex, HttpServletRequest request) {
        log.error("Galat tak terduga pada {} {}", request.getMethod(), request.getRequestURI(), ex);
        return galat(HttpStatus.INTERNAL_SERVER_ERROR,
                "Terjadi kesalahan pada server. Coba lagi beberapa saat lagi.", Map.of());
    }

    private ResponseEntity<Galat> galat(HttpStatusCode status, String pesan, Map<String, String> kolom) {
        return ResponseEntity.status(status).body(new Galat(status.value(), pesan, kolom));
    }
}
