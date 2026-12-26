package com.cibertec.app.controller;

import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import com.cibertec.app.dto.DashboardVentas;
import com.cibertec.app.dto.FiltroDashboard;
import com.cibertec.app.service.DashboardService;
import com.cibertec.app.validation.PedidoValidador;

@RestController
@RequiredArgsConstructor
public class DashboardController {
    private final DashboardService dashboard;

    @GetMapping("/api/admin/dashboard")
    public DashboardVentas mostrar(@RequestParam(defaultValue = "mes") String periodo,
            @RequestParam(defaultValue = "") String desde, @RequestParam(defaultValue = "") String hasta,
            @RequestParam(defaultValue = "periodo") String inactividad, @RequestParam(defaultValue = "mas") String orden,
            @RequestParam(defaultValue = "1") int paginaVentas, @RequestParam(defaultValue = "1") int paginaSinVentas) {
        var filtro = FiltroDashboard.crear(periodo, desde, hasta, inactividad, orden, paginaVentas, paginaSinVentas,
                LocalDate.now(PedidoValidador.ZONA_VENTA));
        return dashboard.consultar(filtro);
    }
}
