package com.projekan.akuntansi.controllers;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.dto.JurnalForm;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.UserService;

class JurnalControllerTest {

    private JurnalService jurnalService;
    private UserService userService;
    private JurnalController controller;

    @BeforeEach
    void setUp() {
        jurnalService = mock(JurnalService.class);
        userService = mock(UserService.class);
        controller = new JurnalController(
                jurnalService,
                mock(AccountService.class),
                userService,
                mock(PeriodeService.class),
                mock(KonteksPeriode.class));
    }

    @Test
    void stafTidakDapatMemaksaPostingLewatParameterForm() {
        User staf = pengguna(Role.STAF);
        User pemilikBuku = pengguna(Role.MANAJER);
        JurnalForm form = new JurnalForm();
        Jurnal tersimpan = jurnalTersimpan();
        BindingResult result = mock(BindingResult.class);
        when(result.hasErrors()).thenReturn(false);
        when(userService.penggunaSaatIni()).thenReturn(staf);
        when(userService.pemilikPembukuan(staf)).thenReturn(pemilikBuku);
        when(jurnalService.simpan(eq(pemilikBuku), eq(form), eq(false)))
                .thenReturn(tersimpan);

        controller.simpan(form, result, "posting", mock(Model.class),
                mock(RedirectAttributes.class));

        verify(jurnalService).simpan(pemilikBuku, form, false);
    }

    @Test
    void manajerTetapDapatMenyimpanDanLangsungPosting() {
        User manajer = pengguna(Role.MANAJER);
        JurnalForm form = new JurnalForm();
        Jurnal tersimpan = jurnalTersimpan();
        BindingResult result = mock(BindingResult.class);
        when(result.hasErrors()).thenReturn(false);
        when(userService.penggunaSaatIni()).thenReturn(manajer);
        when(userService.pemilikPembukuan(manajer)).thenReturn(manajer);
        when(jurnalService.simpan(eq(manajer), eq(form), eq(true)))
                .thenReturn(tersimpan);

        controller.simpan(form, result, "posting", mock(Model.class),
                mock(RedirectAttributes.class));

        verify(jurnalService).simpan(manajer, form, true);
    }

    private static User pengguna(Role role) {
        User user = new User();
        user.setRole(role);
        return user;
    }

    private static Jurnal jurnalTersimpan() {
        Jurnal jurnal = mock(Jurnal.class);
        when(jurnal.getNoBukti()).thenReturn("JU-2026-08-0001");
        when(jurnal.getTanggal()).thenReturn(LocalDate.of(2026, 8, 24));
        when(jurnal.getTotalDebit()).thenReturn(new BigDecimal("100000.00"));
        return jurnal;
    }
}
