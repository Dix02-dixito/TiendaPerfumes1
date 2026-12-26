package com.cibertec.app.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.cibertec.app.config.SeguridadConfig;
import com.cibertec.app.dto.BannerVista;
import com.cibertec.app.repository.UsuarioRepository;
import com.cibertec.app.security.IntentosLogin;
import com.cibertec.app.service.*;
import com.cibertec.app.service.impl.UsuarioServiceImpl;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest({BannerController.class,TiendaController.class})
@Import({SeguridadConfig.class,UsuarioServiceImpl.class,IntentosLogin.class})
class BannerWebTest {
    @Autowired MockMvc mvc;
    @MockitoBean BannerService banners;
    @MockitoBean CatalogoService catalogo;
    @MockitoBean NovedadesService novedades;
    @MockitoBean UsuarioRepository usuarios;

    BannerVista vista(int cantidad,boolean publicado) {
        return new BannerVista(cantidad,publicado,0,IntStream.rangeClosed(1,3).mapToObj(n->new BannerVista.Panel(n,n,
            (long)n,(long)n+3,(long)n,n!=2,"Perfume "+n,"Foto "+n,"Marca","<script>alert(1)</script>","Ver perfume")).toList());
    }
    @BeforeEach void datos() {
        when(banners.consultar()).thenReturn(vista(3,false));
        when(banners.opciones()).thenReturn(List.of(new BannerVista.ProductoOpcion(1L,"Perfume 1",true)));
        when(catalogo.listar(anyString(),anyString(),anyString(),anyString(),anyString(),anyBoolean())).thenReturn(List.of());
    }

    private static final String RUTA = "/api/admin/banner";

    @Test void accesoExclusivoAdminYGuardadoProtegidoConCsrf() throws Exception {
        mvc.perform(get(RUTA)).andExpect(status().isUnauthorized());
        mvc.perform(get(RUTA).with(user("seller").roles("VENDEDOR"))).andExpect(status().isForbidden());
        mvc.perform(multipart(RUTA).with(user("admin").roles("ADMIN"))).andExpect(status().isForbidden());
        verifyNoInteractions(banners);
    }

    @Test void edicionConservaVersionYPanelesSinCache() throws Exception {
        mvc.perform(get(RUTA).with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.banner.version").value(0))
                .andExpect(jsonPath("$.banner.paneles.length()").value(3))
                .andExpect(jsonPath("$.productos[0].id").value(1))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")));
    }

    @Test void publicaConArchivosYDevuelveErroresDeValidacion() throws Exception {
        mvc.perform(multipart(RUTA).file("paneles[0].imagen", new byte[]{1}).param("cantidad","1")
                .param("paneles[0].id","1").param("version","5").with(csrf()).with(user("a").roles("ADMIN")))
                .andExpect(status().isNoContent());
        verify(banners).guardar(argThat(f -> f.getVersion() == 5 && f.getPaneles().get(0).getImagen().getSize() == 1));
        doThrow(new IllegalArgumentException("Revisa la imagen")).when(banners).guardar(any());
        mvc.perform(multipart(RUTA).with(csrf()).with(user("a").roles("ADMIN")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Revisa la imagen"));
    }

    @Test void portadaNoMuestraBorradores() throws Exception {
        mvc.perform(get("/api/inicio")).andExpect(status().isOk()).andExpect(jsonPath("$.banner").isEmpty());
    }

    @Test void portadaIncluyeSoloPanelesVisiblesYTextoComoJson() throws Exception {
        for (int n=1; n<=3; n++) {
            when(banners.consultar()).thenReturn(vista(n,true));
            mvc.perform(get("/api/inicio")).andExpect(content().contentTypeCompatibleWith("application/json"))
                    .andExpect(jsonPath("$.banner.length()").value(n))
                    .andExpect(jsonPath("$.banner[0].imagenMovilId").value(4))
                    .andExpect(jsonPath("$.banner[0].titulo").value("<script>alert(1)</script>"));
        }
    }

    @Test void indicesFueraDelLimiteNoSeProcesan() throws Exception {
        mvc.perform(multipart(RUTA).param("paneles[3].id","4").with(csrf()).with(user("a").roles("ADMIN")))
                .andExpect(status().isBadRequest());
        verify(banners, never()).guardar(any());
    }
}
