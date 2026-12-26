package com.cibertec.app.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.cibertec.app.config.SeguridadConfig;
import com.cibertec.app.entity.Imagen;
import com.cibertec.app.repository.ImagenRepository;
import com.cibertec.app.repository.UsuarioRepository;
import com.cibertec.app.security.IntentosLogin;
import com.cibertec.app.service.ImagenesOptimizadas;
import com.cibertec.app.service.impl.UsuarioServiceImpl;

@WebMvcTest(ImagenController.class)
@Import({ImagenesOptimizadas.class, SeguridadConfig.class, UsuarioServiceImpl.class, IntentosLogin.class})
class ImagenCacheWebTest {
    @Autowired MockMvc mvc;
    @MockitoBean ImagenRepository imagenes;
    @MockitoBean UsuarioRepository usuarios;

    private void metadatos(long id, String mime, String hash) {
        var datos = mock(ImagenRepository.Metadatos.class);
        when(datos.getTipoMime()).thenReturn(mime);
        when(datos.getSha256()).thenReturn(hash);
        when(imagenes.buscarMetadatos(id)).thenReturn(Optional.of(datos));
    }

    private String hash(byte[] bytes) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }

    private void catalogoOriginal(long id) throws Exception {
        metadatos(id, "image/svg+xml", "9b16adf713e64e2214968fc0bbaba107be03a50a8d7ad402eae72753bc000d7f");
    }

    @Test
    void sirveLaCopiaPorContenidoSinCargarElBlobNiCrearSesion() throws Exception {
        catalogoOriginal(123L); // No depende del ID que tenga el perfume en otra base.
        var respuesta = mvc.perform(get("/imagenes/123")).andExpect(status().isOk())
                .andExpect(content().contentType("image/svg+xml"))
                .andExpect(header().string("Cache-Control", "max-age=3600, public"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Content-Security-Policy", "default-src 'none'; sandbox"))
                .andReturn();
        byte[] contenido = respuesta.getResponse().getContentAsByteArray();
        assertTrue(new String(contenido, StandardCharsets.UTF_8).contains("data:image/webp;base64,"));
        assertEquals('"' + hash(contenido) + '"', respuesta.getResponse().getHeader("ETag"));
        assertNull(respuesta.getRequest().getSession(false));
        verify(imagenes, never()).findById(anyLong());
    }

    @Test
    void revalidaLaCopiaCon304SinVolverATransferirLaImagen() throws Exception {
        catalogoOriginal(1L);
        String etag = mvc.perform(get("/imagenes/1")).andReturn().getResponse().getHeader("ETag");
        mvc.perform(get("/imagenes/1").header("If-None-Match", etag))
                .andExpect(status().isNotModified()).andExpect(content().bytes(new byte[0]))
                .andExpect(header().string("ETag", etag))
                .andExpect(header().string("Cache-Control", "max-age=3600, public"));
        verify(imagenes, never()).findById(anyLong());
    }

    @Test
    void alCambiarLaFotoNoReutilizaLaVersionAnterior() throws Exception {
        catalogoOriginal(1L);
        String anterior = mvc.perform(get("/imagenes/1")).andReturn().getResponse().getHeader("ETag");
        byte[] nueva = "<svg xmlns=\"http://www.w3.org/2000/svg\"/>".getBytes(StandardCharsets.UTF_8);
        metadatos(1L, "image/svg+xml", hash(nueva));
        Imagen imagen = new Imagen(); imagen.setContenido(nueva);
        when(imagenes.findById(1L)).thenReturn(Optional.of(imagen));
        var respuesta = mvc.perform(get("/imagenes/1").header("If-None-Match", anterior))
                .andExpect(status().isOk()).andExpect(content().bytes(nueva)).andReturn();
        assertNotEquals(anterior, respuesta.getResponse().getHeader("ETag"));
        verify(imagenes).findById(1L);
    }

    @Test
    void fotosNuevasConservanSusBytesYSeRevalidanSinLeerElBlob() throws Exception {
        byte[] png = new byte[]{(byte) 137, 80, 78, 71, 13, 10, 26, 10};
        String etag = '"' + hash(png) + '"';
        metadatos(999L, "image/png", hash(png));
        Imagen imagen = new Imagen(); imagen.setContenido(png);
        when(imagenes.findById(999L)).thenReturn(Optional.of(imagen));
        mvc.perform(get("/imagenes/999")).andExpect(status().isOk())
                .andExpect(content().contentType("image/png")).andExpect(content().bytes(png));
        mvc.perform(get("/imagenes/999").header("If-None-Match", etag))
                .andExpect(status().isNotModified()).andExpect(content().bytes(new byte[0]));
        verify(imagenes, times(1)).findById(999L);
    }

    @Test
    void unaImagenInexistenteSigueRespondiendo404() throws Exception {
        mvc.perform(get("/imagenes/999")).andExpect(status().isNotFound());
        verify(imagenes, never()).findById(anyLong());
    }

    @Test
    void aliasDeApiYOriginalCompartenCache() throws Exception {
        catalogoOriginal(1L);
        var etag = mvc.perform(get("/api/imagenes/1")).andExpect(status().isOk())
                .andReturn().getResponse().getHeader("ETag");
        mvc.perform(get("/imagenes/1").header("If-None-Match", etag)).andExpect(status().isNotModified());
    }

    @Test
    void cachingDeArchivosNoDesprotegePedidosNiCsrf() throws Exception {
        mvc.perform(get("/api/admin/pedidos")).andExpect(status().isUnauthorized())
                .andExpect(header().string("Cache-Control", "no-cache, no-store, max-age=0, must-revalidate"));
        mvc.perform(post("/api/sesion")).andExpect(status().isForbidden());
    }
}
