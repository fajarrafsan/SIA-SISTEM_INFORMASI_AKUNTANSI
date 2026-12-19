/**
 * Server Buku Konter berjalan di laptop toko dan dibuka lewat Wi-Fi dengan
 * alamat http://IP-laptop:8010. Android memblokir alamat http:// biasa di APK
 * rilis, jadi tanpa izin ini HP tidak bisa masuk sama sekali.
 *
 * Bila kelak server sudah memakai https://, plugin ini boleh dilepas dari app.json.
 */
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function izinkanHttp(config) {
  return withAndroidManifest(config, (hasil) => {
    const aplikasi = hasil.modResults.manifest.application?.[0];
    if (aplikasi) aplikasi.$['android:usesCleartextTraffic'] = 'true';
    return hasil;
  });
};
