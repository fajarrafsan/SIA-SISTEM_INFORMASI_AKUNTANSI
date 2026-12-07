package com.projekan.akuntansi.dto;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.text.NumberFormat;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Ukuran batang grafik dalam persen, pada satu sumbu yang sama untuk semua periode. */
public record GrafikLabaRugi(List<Kolom> kolom, List<Skala> skala) {

    private static final Locale INDONESIA = Locale.forLanguageTag("id-ID");
    private static final DateTimeFormatter BULAN_SINGKAT = DateTimeFormatter.ofPattern("MMM", INDONESIA);
    private static final DateTimeFormatter BULAN_LENGKAP = DateTimeFormatter.ofPattern("MMMM uuuu", INDONESIA);
    private static final BigDecimal SERATUS = BigDecimal.valueOf(100);
    private static final BigDecimal SATU_KUADRILIUN = new BigDecimal("1000000000000000");

    public static GrafikLabaRugi dari(List<LabaRugi> laporan) {
        List<Nilai> nilai = laporan.stream().map(l -> new Nilai(YearMonth.of(l.getTahun(), l.getBulan()),
                l.getTotalPendapatan(), l.getTotalBeban())).toList();

        BigDecimal maksimum = BigDecimal.ZERO;
        BigDecimal minimum = BigDecimal.ZERO;
        for (Nilai bulan : nilai) {
            maksimum = maksimum.max(bulan.pendapatan()).max(bulan.beban());
            minimum = minimum.min(bulan.pendapatan()).min(bulan.beban());
        }
        if (maksimum.compareTo(minimum) == 0) {
            return new GrafikLabaRugi(List.of(), List.of());
        }

        BigDecimal langkah = langkahSkala(maksimum.subtract(minimum).divide(BigDecimal.valueOf(4)));
        BigDecimal atas = maksimum.divide(langkah, 0, RoundingMode.CEILING).multiply(langkah);
        BigDecimal bawah = minimum.divide(langkah, 0, RoundingMode.FLOOR).multiply(langkah);
        BigDecimal rentang = atas.subtract(bawah);

        NumberFormat format = NumberFormat.getCompactNumberInstance(INDONESIA, NumberFormat.Style.SHORT);
        format.setMaximumFractionDigits(2);
        NumberFormat ilmiah = new DecimalFormat("0.##E0", DecimalFormatSymbols.getInstance(INDONESIA));
        List<Skala> skala = new ArrayList<>();
        for (BigDecimal tanda = atas; tanda.compareTo(bawah) >= 0; tanda = tanda.subtract(langkah)) {
            NumberFormat formatTanda = tanda.abs().compareTo(SATU_KUADRILIUN) < 0 ? format : ilmiah;
            skala.add(new Skala(formatTanda.format(tanda), persen(atas.subtract(tanda), rentang), tanda.signum() == 0));
        }

        List<Kolom> kolom = nilai.stream().map(bulan -> new Kolom(bulan.periode(),
                bulan.periode().format(BULAN_SINGKAT), bulan.periode().format(BULAN_LENGKAP),
                batang(bulan.pendapatan(), atas, rentang), batang(bulan.beban(), atas, rentang))).toList();
        return new GrafikLabaRugi(kolom, List.copyOf(skala));
    }

    private static BigDecimal langkahSkala(BigDecimal target) {
        int eksponen = target.precision() - target.scale() - 1;
        BigDecimal satuan = BigDecimal.ONE.scaleByPowerOfTen(eksponen);
        for (int faktor : new int[] { 1, 2, 5, 10 }) {
            BigDecimal langkah = satuan.multiply(BigDecimal.valueOf(faktor));
            if (langkah.compareTo(target) >= 0) {
                return langkah.max(new BigDecimal("0.01"));
            }
        }
        throw new IllegalStateException("Skala grafik tidak dapat dihitung");
    }

    private static Batang batang(BigDecimal nominal, BigDecimal atas, BigDecimal rentang) {
        BigDecimal ujungAtas = nominal.max(BigDecimal.ZERO);
        return new Batang(nominal, persen(atas.subtract(ujungAtas), rentang), persen(nominal.abs(), rentang));
    }

    private static BigDecimal persen(BigDecimal nilai, BigDecimal rentang) {
        return nilai.multiply(SERATUS).divide(rentang, 4, RoundingMode.HALF_UP);
    }

    private record Nilai(YearMonth periode, BigDecimal pendapatan, BigDecimal beban) {
    }

    public record Kolom(YearMonth periode, String namaBulan, String label, Batang pendapatan, Batang beban) {
    }

    public record Batang(BigDecimal nominal, BigDecimal atas, BigDecimal tinggi) {
    }

    public record Skala(String label, BigDecimal posisi, boolean nol) {
    }
}
