@echo off
rem Menyalakan server Buku Konter untuk HP di Wi-Fi toko. Klik dua kali berkas ini.
title Buku Konter - server toko
cd /d "%~dp0"
echo.
echo  Server Buku Konter sedang dinyalakan, tunggu sekitar satu menit.
echo  Jangan tutup jendela ini selama toko buka.
echo.
echo  Alamat untuk diketik di HP:
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -match '^(Wi-Fi|WLAN|Ethernet)' -and $_.IPAddress -notlike '169.254*' } | ForEach-Object { '     ' + $_.IPAddress + '   (' + $_.InterfaceAlias + ')' }"
echo.
call "%~dp0mvnw.cmd" -q spring-boot:run
echo.
echo  Server berhenti. Tekan tombol apa saja untuk menutup jendela ini.
pause >nul
