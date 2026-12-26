package com.cibertec.app.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.function.IntFunction;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.cibertec.app.dto.DashboardVentas;
import com.cibertec.app.dto.DashboardVentas.*;
import com.cibertec.app.dto.FiltroDashboard;
import com.cibertec.app.repository.DashboardRepository;

@Service
@Transactional(readOnly = true)
public class DashboardService {
    private static final int TAMANO_PAGINA = 10;
    private final DashboardRepository datos;
    public DashboardService(DashboardRepository datos) { this.datos = datos; }

    public DashboardVentas consultar(FiltroDashboard filtro) {
        var resumen = datos.resumen(filtro);
        var formatos = datos.presentaciones(filtro);
        List<VentaPresentacion> presentaciones = List.of(3, 5, 10).stream()
                .map(ml -> formatos.stream().filter(v -> v.ml() == ml).findFirst()
                        .orElse(new VentaPresentacion(ml, 0, BigDecimal.ZERO))).toList();
        long vendidos = datos.contarVendidos(filtro);
        long sinVentas = datos.contarSinVentas(filtro);
        return new DashboardVentas(filtro, resumen, formatos.stream().mapToLong(VentaPresentacion::unidades).sum(),
                datos.ventas(filtro, false, 5, 0), datos.ventas(filtro, true, 5, 0), presentaciones,
                pagina(filtro.paginaVentas(), vendidos,
                        n -> datos.ventas(filtro, filtro.orden().equals("menos"), TAMANO_PAGINA, (n - 1L) * TAMANO_PAGINA)),
                pagina(filtro.paginaSinVentas(), sinVentas,
                        n -> datos.sinVentas(filtro, TAMANO_PAGINA, (n - 1L) * TAMANO_PAGINA)));
    }

    private <T> Pagina<T> pagina(int solicitada, long total, IntFunction<List<T>> consultar) {
        int paginas = (int) Math.max(1, (total + TAMANO_PAGINA - 1) / TAMANO_PAGINA);
        int numero = Math.min(solicitada, paginas);
        return new Pagina<>(total == 0 ? List.of() : consultar.apply(numero), numero, total, paginas);
    }
}
