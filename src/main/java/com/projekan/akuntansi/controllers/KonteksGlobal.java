package com.projekan.akuntansi.controllers;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.StafService;
import com.projekan.akuntansi.services.UserService;

/**
 * Menyediakan data pengguna aktif untuk seluruh halaman.
 *
 * <p>
 * Sidebar dan bilah atas muncul di hampir semua halaman dan membutuhkan nama
 * serta peran pengguna. Menaruhnya di sini membuat setiap controller tidak
 * perlu lagi mengulang pembacaan konteks keamanan.
 */
@ControllerAdvice(basePackageClasses = KonteksGlobal.class)
public class KonteksGlobal {

    private final UserService userService;
    private final StafService stafService;

    public KonteksGlobal(UserService userService, StafService stafService) {
        this.userService = userService;
        this.stafService = stafService;
    }

    @ModelAttribute
    public void isiKonteks(Model model) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            return;
        }
        User user = userService.findByUsername(auth.getName());
        if (user == null) {
            return;
        }
        model.addAttribute("penggunaAktif", user);
        model.addAttribute("adalahManajer", user.isManajer());
        if (user.isManajer()) {
            model.addAttribute("jumlahStafMenunggu", stafService.jumlahMenunggu());
        }
    }
}
