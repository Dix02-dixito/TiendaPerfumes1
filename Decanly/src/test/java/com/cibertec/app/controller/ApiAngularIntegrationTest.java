package com.cibertec.app.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:api_angular;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa", "spring.datasource.password=", "spring.jpa.hibernate.ddl-auto=create-drop",
        "decanly.angular.origins=http://localhost:4200", "decanly.bootstrap-admin.enabled=true",
        "ADMIN_EMAIL=admin@example.test", "ADMIN_PASSWORD=ClaveSoloParaPruebas2026"
})
@AutoConfigureMockMvc
@Sql(executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS, statements = {
        "INSERT INTO banner_configuracion(id,cantidad,publicado,version) VALUES (1,3,false,0)",
        "INSERT INTO banner_panel(id,orden,descripcion,etiqueta,titulo,texto_enlace) SELECT X,X,'','','','' FROM SYSTEM_RANGE(1,3)",
        "INSERT INTO marca(id_marca,nombre_marca) VALUES (1,'Marca')",
        "INSERT INTO imagen(id_imagen,tipo_mime_imagen,contenido_imagen) VALUES (1,'image/png',X'1234')",
        """
        INSERT INTO producto(id_producto,nombre_producto,activo_producto,version_producto,marca_id_producto,
            imagen_id_producto,descuento_producto,notas_producto,orden_inicio_producto,publico_producto,ocasion_producto)
        SELECT X, CONCAT('Perfume ',X), true, 0, 1, 1, 10, 'cedro', X, 'Unisex', 'Día' FROM SYSTEM_RANGE(1,3);
        """,
        """
        INSERT INTO presentacion(producto_id_presentacion,ml_presentacion,precio_presentacion,stock_presentacion)
        SELECT X,ml,10*ml,5 FROM SYSTEM_RANGE(1,3) CROSS JOIN (VALUES (3),(5),(10)) AS v(ml);
        """
})
class ApiAngularIntegrationTest {
    private static final String ORIGEN = "http://localhost:4200";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    private final MockHttpSession session = new MockHttpSession();
    private JsonNode csrf;

    private JsonNode json(ResultActions result) throws Exception {
        return mapper.readTree(result.andExpect(status().isOk()).andExpect(content().contentTypeCompatibleWith("application/json"))
                .andReturn().getResponse().getContentAsByteArray());
    }

    private ResultActions enviar(MockHttpServletRequestBuilder request, String body) throws Exception {
        if (csrf == null) csrf = json(mvc.perform(get("/api/csrf").session(session).header("Origin", ORIGEN)));
        if (!body.isEmpty()) request.contentType("application/json").content(body);
        return mvc.perform(request.session(session).header("Origin", ORIGEN)
                .header(csrf.get("headerName").asText(), csrf.get("token").asText()));
    }

    @Test void swaggerPublicaLaApiConProteccionCsrf() throws Exception {
        mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
        mvc.perform(get("/swagger-ui/swagger-initializer.js")).andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("requestInterceptor: async")));
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/productos'].get").exists());
        mvc.perform(delete("/api/carrito")).andExpect(status().isForbidden());
    }

    @Test void corsConCredencialesSoloDesdeAngular() throws Exception {
        mvc.perform(options("/api/carrito/productos").header("Origin", ORIGEN)
                .header("Access-Control-Request-Method","POST")
                .header("Access-Control-Request-Headers","content-type,x-csrf-token"))
                .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin", ORIGEN))
                .andExpect(header().string("Access-Control-Allow-Credentials","true"));
        mvc.perform(get("/api/csrf").header("Origin","https://desconocido.example"))
                .andExpect(status().isForbidden()).andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
        mvc.perform(post("/api/carrito/productos").session(session))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.message").isString());
        enviar(post("/api/carrito/productos"), "{").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isString());
    }

    @Test void catalogoFiltradoInicioYDetalleSinEntidadesInternas() throws Exception {
        mvc.perform(get("/api/productos?q=perfume&marca=Marca&seccion=Mujer&estilo=Amaderado&orden=price-up"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(3))
                .andExpect(jsonPath("$.items[0].presentaciones[0].precioFinal").value(27));
        mvc.perform(get("/api/inicio")).andExpect(status().isOk()).andExpect(jsonPath("$.banner").isEmpty())
                .andExpect(jsonPath("$.destacados.length()").value(3));
        mvc.perform(get("/api/productos/1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.producto.marca.nombre").value("Marca"))
                .andExpect(jsonPath("$.fotos.inicial.id").value(1))
                .andExpect(jsonPath("$.producto.version").doesNotExist());
    }

    @Test void carritoPorSesionConPrecioDeServidorYEntregaSinReserva() throws Exception {
        var resumen = json(enviar(post("/api/carrito/productos"), """
                {"productoId":1,"ml":5,"precio":0.01}
                """));
        assertEquals(45, resumen.get("total").asInt());
        String id = resumen.at("/items/0/lineaId").asText();
        enviar(patch("/api/carrito/lineas/" + id), "{\"accion\":\"aumentar\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(90));
        enviar(post("/api/carrito/productos"), "{\"productoId\":1,\"ml\":5,\"cantidad\":10}")
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/carrito")).andExpect(jsonPath("$.carrito.cantidad").value(0));
        mvc.perform(get("/api/carrito").session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.carrito.cantidad").value(2))
                .andExpect(jsonPath("$.sugerencias[0].presentacion.precioFinal").isNumber());
        var entrega = """
                {"totalVisto":%d,"datos":{"modalidad":"LIMA","nombreCliente":"Cliente de prueba",
                "telefono":"999888777","direccion":"Av. Prueba 123","aceptaTerminos":true}}
                """;
        enviar(post("/api/carrito/entrega"), entrega.formatted(1)).andExpect(status().isBadRequest());
        int pedidos = jdbc.queryForObject("select count(*) from pedido", Integer.class);
        var url = json(enviar(post("/api/carrito/entrega"), entrega.formatted(90))).get("url").asText();
        assertTrue(url.startsWith("https://wa.me/"));
        assertTrue(java.net.URLDecoder.decode(url, java.nio.charset.StandardCharsets.UTF_8).contains("5 ml × 2"));
        assertEquals(pedidos, jdbc.queryForObject("select count(*) from pedido", Integer.class));
        assertEquals(5, stock(5));
        mvc.perform(get("/api/carrito/entrega").session(session)).andExpect(jsonPath("$.carrito.total").value(90));
        enviar(delete("/api/carrito"), "").andExpect(jsonPath("$.cantidad").value(0));
    }

    private int stock(int ml) {
        return jdbc.queryForObject("select stock_presentacion from presentacion where producto_id_presentacion=1 and ml_presentacion=?",
                Integer.class, ml);
    }

    @Test void packPersonalizadoRequiereTresPerfumesYConservaSeleccionSiFalla() throws Exception {
        String ruta = "/api/pack-personalizado";
        for (int id = 1; id <= 3; id++) {
            enviar(post(ruta), "{\"productoId\":" + id + ",\"ml\":3}")
                    .andExpect(status().isOk()).andExpect(jsonPath("$.perfumes").value(id));
            if (id == 2) enviar(post(ruta + "/carrito"), "").andExpect(status().isBadRequest());
        }
        enviar(post(ruta + "/carrito"), "").andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(3)).andExpect(jsonPath("$.items[0].packPersonalizado").value(true));
        mvc.perform(get(ruta).session(session)).andExpect(jsonPath("$.items").isEmpty());
    }

    @Test void parametrosInvalidosDevuelvenJson() throws Exception {
        mvc.perform(get("/api/productos?pagina=texto")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isString());
        mvc.perform(get("/api/packs/999")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").isString());
    }

    @Test void administradorCreaPromocionYClienteCompraUnaVariante() throws Exception {
        enviar(multipart("/api/admin/packs").param("nombre","Trío").param("descripcion","Tres perfumes")
                .param("productoIds","1","2","3").param("cantidades","1","1","1").param("ml","3","3","3")
                .param("descuento","20").param("tamanos","3","5").param("mlPredeterminado","3")
                .with(user("admin").roles("ADMIN")), "").andExpect(status().isNoContent());
        var id = json(mvc.perform(get("/api/packs"))).at("/items/0/id").asLong();
        mvc.perform(get("/api/packs/" + id + "?ml=5")).andExpect(status().isOk())
                .andExpect(jsonPath("$.pack.variantes[1].total").value(120));
        enviar(post("/api/carrito/promociones"), """
                {"packId":%d,"ml":5,"cantidad":2}
                """.formatted(id)).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(240))
                .andExpect(jsonPath("$.gratis").value(true));
    }

    @Test void puntoDeEntregaControlaVersionYVisibilidad() throws Exception {
        String ruta = "/api/admin/puntos-entrega";
        var punto = json(enviar(post(ruta).with(user("a").roles("ADMIN")), """
                {"nombre":"Plaza","referencia":"Puerta 1","orden":1,"activo":true}
                """));
        mvc.perform(get("/api/carrito/entrega")).andExpect(jsonPath("$.puntos[0].nombre").value("Plaza"))
                .andExpect(jsonPath("$.puntos[0].version").doesNotExist());
        String eliminar = ruta + "/" + punto.get("id").asLong() + "?version=";
        enviar(delete(eliminar + "999").with(user("a").roles("ADMIN")), "").andExpect(status().isConflict());
        enviar(delete(eliminar + punto.get("version").asLong()).with(user("a").roles("ADMIN")), "")
                .andExpect(status().isNoContent());
    }

    @Test void loginVentaIdempotenteStockYLogout() throws Exception {
        String ruta = "/api/admin/pedidos";
        mvc.perform(get(ruta).session(session)).andExpect(status().isUnauthorized());
        var anterior = session.getId();
        enviar(post("/api/sesion"), """
                {"email":"admin@example.test","password":"ClaveSoloParaPruebas2026"}
                """).andExpect(status().isOk()).andExpect(jsonPath("$.user.role").value("ADMIN"));
        assertNotEquals(anterior, session.getId());
        csrf = null;
        JsonNode nuevo = json(mvc.perform(get(ruta + "/nuevo").session(session)));
        var venta = """
                {"token":"%s","fechaPedido":"%s","nombreCliente":"Prueba","telefono":"999888777","descuento":5,
                "lineas":[{"productoId":1,"ml":10,"cantidad":2,"precioUnitario":100}]}
                """.formatted(nuevo.get("token").asText(), nuevo.get("fechaPedido").asText());
        var id = json(enviar(post(ruta), venta)).get("id");
        assertEquals(id, json(enviar(post(ruta), venta)).get("id"));
        assertEquals(3, stock(10));
        mvc.perform(get(ruta + "/" + id.asLong()).session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(195)).andExpect(jsonPath("$.tokenRegistro").doesNotExist());
        enviar(delete("/api/sesion"), "").andExpect(status().isNoContent());
        assertTrue(session.isInvalid());
    }
}
