package com.cibertec.app.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.math.BigDecimal;
import java.util.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.cibertec.app.config.SeguridadConfig;
import com.cibertec.app.dto.PedidoFormulario;
import com.cibertec.app.entity.*;
import com.cibertec.app.repository.*;
import com.cibertec.app.security.IntentosLogin;
import com.cibertec.app.service.*;
import com.cibertec.app.service.impl.UsuarioServiceImpl;

@WebMvcTest(PedidoController.class)
@Import({SeguridadConfig.class, UsuarioServiceImpl.class, IntentosLogin.class, WhatsAppService.class})
class PedidoWebTest {
    @Autowired MockMvc mvc;
    @MockitoBean PedidoService pedidos;
    @MockitoBean PedidoRepository repositorio;
    @MockitoBean PuntoEntregaRepository puntos;
    @MockitoBean CatalogoService catalogo;
    @MockitoBean UsuarioRepository usuarios;

    @BeforeEach void preparar() { when(catalogo.listar(anyString(), anyString(), anyString(), anyString(), anyString(), anyBoolean())).thenReturn(List.of()); }

    @Test
    void soloAdminAccedeAlFormularioYAlRegistro() throws Exception {
        mvc.perform(get("/api/admin/pedidos/nuevo")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/pedidos").with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/pedidos/nuevo").with(user("vendedor").roles("VENDEDOR"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/pedidos").with(user("vendedor").roles("VENDEDOR")).with(csrf())).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/pedidos/nuevo").with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.token").isString());
        verifyNoInteractions(pedidos);
    }

    @Test
    void requiereCsrfYUnFormularioEmitidoPorElServidor() throws Exception {
        mvc.perform(post("/api/admin/pedidos").with(user("admin").roles("ADMIN"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/pedidos").with(user("admin").roles("ADMIN")).with(csrf())
                .contentType("application/json").content("{\"token\":\"vencido\"}")).andExpect(status().isBadRequest());
        verifyNoInteractions(pedidos);
    }

    @Test
    void unReenvioDevuelveElMismoIdSinDuplicarLaVenta() throws Exception {
        MockHttpSession sesion = new MockHttpSession();
        var respuesta = mvc.perform(get("/api/admin/pedidos/nuevo").session(sesion).with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk()).andReturn();
        var token = new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(respuesta.getResponse().getContentAsByteArray()).get("token").asText();
        when(pedidos.registrarManual(any())).thenReturn(42L);
        for (int i = 0; i < 2; i++) {
            mvc.perform(post("/api/admin/pedidos").session(sesion).with(user("admin").roles("ADMIN")).with(csrf())
                    .contentType("application/json").content("""
                    {"token":"%s","nombreCliente":"Prueba","puntoConfirmado":"Inventado","totalPedido":0}
                    """.formatted(token))).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(42));
            Pedido existente = new Pedido(); existente.setId(42L);
            when(repositorio.findByTokenRegistro(token)).thenReturn(Optional.of(existente));
        }
        verify(pedidos, times(1)).registrarManual(argThat(f -> f.getPuntoConfirmado() == null));
    }

    @Test void listadoYDetalleSonPrivadosYNoExponenTokens() throws Exception {
        Pedido pedido = new Pedido(); pedido.setId(7L); pedido.setTokenRegistro("privado");
        when(pedidos.buscar(7L)).thenReturn(pedido);
        when(repositorio.buscar(null,"")).thenReturn(List.of(pedido));
        for (String ruta : List.of("/api/admin/pedidos","/api/admin/pedidos/7")) {
            mvc.perform(get(ruta)).andExpect(status().isUnauthorized());
            mvc.perform(get(ruta).with(user("admin").roles("ADMIN"))).andExpect(status().isOk())
                    .andExpect(jsonPath("$..tokenRegistro").isEmpty());
        }
        mvc.perform(get("/api/admin/pedidos/99").with(user("admin").roles("ADMIN"))).andExpect(status().isNotFound());
    }

    @Test void puntoDeEntregaDebeSeguirActivo() throws Exception {
        var sesion = new MockHttpSession();
        sesion.setAttribute("formulariosPedido", Set.of("prueba"));
        mvc.perform(post("/api/admin/pedidos").session(sesion).with(user("a").roles("ADMIN")).with(csrf())
                .contentType("application/json").content("""
                {"token":"prueba","puntoId":22}
                """)).andExpect(status().isBadRequest());
        verifyNoInteractions(pedidos);
    }
}
