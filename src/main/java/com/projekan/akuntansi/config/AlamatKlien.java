package com.projekan.akuntansi.config;

import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HexFormat;

import jakarta.servlet.http.HttpServletRequest;

/** Alamat jaringan pemanggil, dipakai sebagai kunci pembatas percobaan login. */
public final class AlamatKlien {

    private AlamatKlien() {
    }

    /**
     * Alamat IPv6 diringkas ke awalan /64, karena satu pelanggan internet
     * biasanya memegang seluruh rentang itu dan bisa berganti alamat semaunya.
     */
    public static String dari(HttpServletRequest request) {
        String alamat = request.getRemoteAddr();
        if (alamat == null) {
            return "tidak-diketahui";
        }
        if (alamat.indexOf(':') < 0) {
            return alamat;
        }
        try {
            InetAddress ip = InetAddress.getByName(alamat);
            return ip instanceof Inet6Address
                    ? HexFormat.of().formatHex(Arrays.copyOf(ip.getAddress(), 8)) + "/64"
                    : ip.getHostAddress();
        } catch (UnknownHostException e) {
            return alamat;
        }
    }
}
