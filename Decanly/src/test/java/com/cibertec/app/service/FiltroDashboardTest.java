package com.cibertec.app.service;

import static org.junit.jupiter.api.Assertions.*;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import com.cibertec.app.dto.FiltroDashboard;

class FiltroDashboardTest {
    private static final LocalDate HOY = LocalDate.of(2026,11,7);
    @Test void semanaEmpiezaEnLunesYMesEnElPrimerDia() {
        assertEquals(LocalDate.of(2026,11,2),crear("semana","","").desde());
        assertEquals(LocalDate.of(2026,11,1),crear("mes","","").desde());
        assertEquals(HOY.plusDays(1).atStartOfDay(),crear("mes","","").finExclusivo());
    }
    @Test void fechasInvalidasInvertidasOFuturasNoSeConsultan() {
        for (String[] fechas : new String[][]{{"",""},{"2026-02-30","2026-11-01"},{"2026-11-07","2026-11-06"},
                {"2026-11-01","2026-11-08"},{"0999-01-01","2026-11-01"}}) {
            assertThrows(IllegalArgumentException.class,()->crear("fechas",fechas[0],fechas[1]));
        }
        assertThrows(IllegalArgumentException.class,()->crear("desconocido","",""));
        assertThrows(IllegalArgumentException.class,()->FiltroDashboard.crear("mes","","","365","mas",1,1,HOY));
        assertThrows(IllegalArgumentException.class,()->FiltroDashboard.crear("mes","","","30","DROP",1,1,HOY));
        assertThrows(IllegalArgumentException.class,()->FiltroDashboard.crear("mes","","","30","mas",0,1,HOY));
    }
    private FiltroDashboard crear(String periodo,String desde,String hasta) {
        return FiltroDashboard.crear(periodo,desde,hasta,"periodo","mas",1,1,HOY);
    }
}
