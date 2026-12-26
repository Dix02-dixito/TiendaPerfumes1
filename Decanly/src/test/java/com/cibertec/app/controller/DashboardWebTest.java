package com.cibertec.app.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import com.cibertec.app.config.SeguridadConfig;
import com.cibertec.app.dto.DashboardVentas;
import com.cibertec.app.dto.DashboardVentas.*;
import com.cibertec.app.dto.FiltroDashboard;
import com.cibertec.app.repository.UsuarioRepository;
import com.cibertec.app.security.IntentosLogin;
import com.cibertec.app.service.DashboardService;
import com.cibertec.app.service.impl.UsuarioServiceImpl;
import com.cibertec.app.validation.PedidoValidador;

@WebMvcTest(DashboardController.class)
@Import({SeguridadConfig.class,UsuarioServiceImpl.class,IntentosLogin.class})
class DashboardWebTest {
    @Autowired MockMvc mvc;
    @MockitoBean DashboardService datos;
    @MockitoBean UsuarioRepository usuarios;

    @BeforeEach void datos() {
        when(datos.consultar(any())).thenAnswer(inv -> {
            FiltroDashboard f=inv.getArgument(0); var cero=BigDecimal.ZERO;
            return new DashboardVentas(f,new Resumen(0,cero,cero,cero),0,List.of(),List.of(),
                    List.of(new VentaPresentacion(3,0,cero),new VentaPresentacion(5,0,cero),new VentaPresentacion(10,0,cero)),
                    new Pagina<>(List.of(),1,0,1),new Pagina<>(List.of(new SinVenta(1,"Perfume <script>alert(1)</script>",null,15)),1,11,2));
        });
    }
    @Test void anonimosYVendedoresNoPuedenVerCifras() throws Exception {
        mvc.perform(get("/api/admin/dashboard")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/dashboard").with(user("vendedor").roles("VENDEDOR"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/dashboard/otra-ruta")).andExpect(status().isUnauthorized());
        verifyNoInteractions(datos);
    }
    @Test void adminVePaginaPrivadaConCerosFiltrosYPaginacion() throws Exception {
        mvc.perform(get("/api/admin/dashboard").with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(content().contentTypeCompatibleWith("application/json"))
                .andExpect(header().string("Cache-Control","no-cache, no-store, max-age=0, must-revalidate"))
                .andExpect(jsonPath("$.filtro.periodo").value("mes"))
                .andExpect(jsonPath("$.resumen.pedidos").value(0))
                .andExpect(jsonPath("$.sinVentas.paginas").value(2))
                .andExpect(jsonPath("$.sinVentas.filas[0].nombre").value("Perfume <script>alert(1)</script>"));
    }
    @Test void fechasMalFormadasOFuturasYPaginasInvalidasResponden400SinConsultar() throws Exception {
        mvc.perform(get("/api/admin/dashboard").with(user("admin").roles("ADMIN")).param("periodo","fechas")
                .param("desde","2026-11-01").param("hasta","incorrecta")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/admin/dashboard").with(user("admin").roles("ADMIN")).param("paginaVentas","0"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/admin/dashboard").with(user("admin").roles("ADMIN")).param("periodo","fechas")
                .param("desde","2000-01-01").param("hasta",LocalDate.now(PedidoValidador.ZONA_VENTA).plusDays(1).toString()))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(datos);
    }
    @Test void dashboardEsSoloLecturaYCambiaLosFiltrosValidados() throws Exception {
        mvc.perform(get("/api/admin/dashboard").with(user("admin").roles("ADMIN"))
                .param("periodo","total").param("inactividad","60").param("orden","menos").param("paginaSinVentas","2"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.filtro.periodo").value("total"))
                .andExpect(jsonPath("$.filtro.inactividad").value("60"))
                .andExpect(jsonPath("$.filtro.paginaSinVentas").value(2));
        mvc.perform(post("/api/admin/dashboard").with(user("admin").roles("ADMIN")).with(csrf()))
                .andExpect(status().isMethodNotAllowed());
    }
}
