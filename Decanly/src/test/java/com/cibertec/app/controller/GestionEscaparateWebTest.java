package com.cibertec.app.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.cibertec.app.config.SeguridadConfig;
import com.cibertec.app.dto.*;
import com.cibertec.app.entity.*;
import com.cibertec.app.repository.UsuarioRepository;
import com.cibertec.app.security.IntentosLogin;
import com.cibertec.app.service.*;
import com.cibertec.app.service.impl.UsuarioServiceImpl;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.junit.jupiter.api.*;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest({NovedadesController.class,EscaparateController.class,ColeccionController.class,PanelController.class,TiendaController.class})
@Import({SeguridadConfig.class,UsuarioServiceImpl.class,IntentosLogin.class})
class GestionEscaparateWebTest {
    @Autowired MockMvc mvc;
    @MockitoBean EscaparateService escaparate;
    @MockitoBean NovedadesService novedades;
    @MockitoBean ColeccionService coleccion;
    @MockitoBean CatalogoService catalogo;
    @MockitoBean ProductoService productos;
    @MockitoBean PromocionService promociones;
    @MockitoBean BannerService banners;
    @MockitoBean UsuarioRepository usuarios;
    Producto perfume;
    @BeforeEach void datos() {
        perfume=new Producto(); perfume.setId(1L); perfume.setNombre("Perfume <especial>"); perfume.setVersion(0);
        var marca=new Marca(); marca.setId(1L); marca.setNombre("Marca"); perfume.setMarca(marca);
        var imagen=new Imagen(); imagen.setId(100L); perfume.setImagen(imagen);
        for(int ml:new int[]{3,5,10}) {
            var v=new Presentacion(); v.setProducto(perfume); v.setMl(ml); v.setPrecio(new BigDecimal("25.35")); v.setStock(8); v.setImagenId((long)ml+100);
            perfume.getPresentaciones().add(v);
        }
        var foto=new ProductoImagen(); foto.setProductoId(1L); foto.setImagenId(101L); foto.setOrden(0);
        when(catalogo.buscar(1L)).thenReturn(perfume); when(catalogo.marcas()).thenReturn(List.of(marca));
        when(catalogo.galeria(1L)).thenReturn(List.of(foto));
        when(catalogo.listar(anyString(),anyString(),anyString(),anyString(),anyString(),anyBoolean())).thenReturn(List.of(perfume));
        var primera = PageRequest.of(0, 12);
        when(catalogo.listarSeccion("", "", "", "", "featured", "Todo", primera))
                .thenReturn(new PageImpl<>(List.of(perfume), primera, 1));
        when(catalogo.destacados()).thenReturn(List.of(perfume));
        when(escaparate.consultar()).thenReturn(new EscaparateService.Vista(0,List.of(perfume),Arrays.asList(1L,null,null,null)));
        when(novedades.consultar()).thenReturn(new NovedadesService.Edicion(0,Arrays.asList(1L,null,null,null),1,null,"Una nota fresca."));
        when(coleccion.consultar()).thenReturn(new ColeccionInicio());
        when(banners.opciones()).thenReturn(List.of(new BannerVista.ProductoOpcion(1L,perfume.getNombre(),true)));
    }
    @Test void soloAdminPuedeAccederYLosGuardadosExigenCsrf() throws Exception {
        for (String ruta : List.of("novedades","escaparate","coleccion","productos/1","packs/1")) {
            var path = "/api/admin/" + ruta;
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
            mvc.perform(get(path).with(user("seller").roles("VENDEDOR"))).andExpect(status().isForbidden());
            mvc.perform(post(path).with(user("admin").roles("ADMIN"))).andExpect(status().isForbidden());
        }
    }

    @Test void edicionDePerfumeIncluyeVersionYFotoPorTamano() throws Exception {
        mvc.perform(get("/api/admin/productos/1").with(user("a").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.datos.version").value(0))
                .andExpect(jsonPath("$.fotos.galeria[0].id").value(101))
                .andExpect(jsonPath("$.fotos.tamanos[1].origen").value("imagen-105"));
    }

    @Test void detalleDePerfumeConservaFotosPreciosYTexto() throws Exception {
        perfume.setDescuento(20);
        mvc.perform(get("/api/productos/1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.producto.nombre").value("Perfume <especial>"))
                .andExpect(jsonPath("$.producto.presentaciones[0].precioFinal").value(20.28))
                .andExpect(jsonPath("$.fotos.inicial.id").value(101))
                .andExpect(jsonPath("$.fotos.tamanos.5.id").value(105))
                .andExpect(jsonPath("$.sugerencias").isEmpty());
    }

    @Test void adminPuedeEditarYEnviarTextoDePortada() throws Exception {
        mvc.perform(get("/api/admin/novedades").with(user("a").roles("ADMIN")))
                .andExpect(jsonPath("$.edicion.textoPortada").value("Una nota fresca."));
        mvc.perform(multipart("/api/admin/novedades").param("textoPortada","Titular").param("primero","1")
                .param("favorito","1").param("version","2").with(csrf()).with(user("a").roles("ADMIN")))
                .andExpect(status().isNoContent());
        verify(novedades).guardar(Arrays.asList(1L,null,null,null),1,null,false,"Titular",2L);
    }

    @Test void inicioIncluyeFavoritoImagenYStock() throws Exception {
        when(banners.consultar()).thenReturn(new BannerVista(0,false,0,List.of()));
        var n = new NovedadInicio();
        n.setProducto(perfume); n.setImagenId(400L); n.setFavorito(true);
        when(novedades.publicadas()).thenReturn(List.of(n));
        mvc.perform(get("/api/inicio")).andExpect(status().isOk())
                .andExpect(jsonPath("$.novedades[0].imagenId").value(400))
                .andExpect(jsonPath("$.novedades[0].favorito").value(true))
                .andExpect(jsonPath("$.destacados[0].presentaciones[0].stock").value(8));
    }

    private void promocion() {
        var pack = new Pack();
        pack.setIdPack(7L); pack.setNombre("Promoción"); pack.setMlPredeterminado(10); pack.setDescuento(25);
        pack.getTamanos().addAll(List.of(3, 5, 10));
        var detalle = new PackDetalle();
        detalle.setProducto(perfume); detalle.setCantidad(1); detalle.setMl(10);
        pack.getDetalles().add(detalle);
        perfume.buscarPresentacion(3).setStock(0);
        perfume.buscarPresentacion(5).setPrecio(new BigDecimal("20"));
        perfume.buscarPresentacion(10).setPrecio(new BigDecimal("35"));
        when(catalogo.packs()).thenReturn(List.of(pack));
        when(catalogo.buscarPack(7L)).thenReturn(pack);
        when(catalogo.packs(PageRequest.of(0,12))).thenReturn(new PageImpl<>(List.of(pack)));
    }

    @Test void laPromocionEligeLaVarianteMasBarataConStock() throws Exception {
        promocion();
        mvc.perform(get("/api/packs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].desde.ml").value(5))
                .andExpect(jsonPath("$.items[0].desde.total").value(15));
    }

    @Test void detalleDePackDistinguePrecioSueltoYDescuento() throws Exception {
        promocion();
        mvc.perform(get("/api/packs/7")).andExpect(status().isOk())
                .andExpect(jsonPath("$.ml").value(10))
                .andExpect(jsonPath("$.pack.variantes[2].base").value(35))
                .andExpect(jsonPath("$.pack.variantes[2].total").value(26.25));
        mvc.perform(get("/api/packs/7?ml=2")).andExpect(status().isBadRequest());
    }

    @Test void paginaIncluyeMetadatosYExcluyeElContenidoBinario() throws Exception {
        mvc.perform(get("/api/productos")).andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.pagina").value(1))
                .andExpect(jsonPath("$.items[0].imagenId").value(100))
                .andExpect(jsonPath("$.items[0].imagen").doesNotExist());
        mvc.perform(get("/api/productos?pagina=0")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/productos?seccion=Otra")).andExpect(status().isBadRequest());
    }

    @Test void productosRetiradosSoloVisiblesParaAdmin() throws Exception {
        perfume.setActivo(false);
        mvc.perform(get("/api/productos/1")).andExpect(status().isNotFound());
        mvc.perform(get("/api/admin/productos/1").with(user("a").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.datos.activo").value(false));
    }

    @Test void guardarOrdenVinculaVersionYDevuelveConflicto() throws Exception {
        doThrow(new org.springframework.dao.OptimisticLockingFailureException("Conflicto"))
                .when(escaparate).guardarOrden(List.of(1L),List.of(1),2L);
        mvc.perform(put("/api/admin/escaparate").with(user("admin").roles("ADMIN")).with(csrf())
                .contentType("application/json").content("""
                {"productoIds":[1],"posiciones":[1],"version":2}
                """)).andExpect(status().isConflict()).andExpect(jsonPath("$.message").isString());
        verify(escaparate).guardarOrden(List.of(1L),List.of(1),2L);
    }

    @Test void fotosYPreciosSoloVinculanCamposPermitidos() throws Exception {
        mvc.perform(multipart("/api/admin/productos/1").param("nombre","Perfume").param("version","2")
                .param("marca.id","3").param("presentaciones[0].precio","20").param("activo","false")
                .param("editada","true").param("galeria[0].id","12").param("galeria[0].orden","2")
                .param("tamanos[1].origen","galeria-0").with(user("a").roles("ADMIN")).with(csrf()))
                .andExpect(status().isNoContent());
        verify(productos).actualizar(eq(1L), argThat(p -> p.isActivo() && p.getVersion()==2 && p.getMarca().getId()==3L
                && p.getPresentaciones().get(0).getPrecio().intValue()==20), isNull(), isNull(), isNull(),
                argThat(f -> f.isEditada() && f.getGaleria().get(0).getOrden()==2
                        && f.getTamanos().get(1).getOrigen().equals("galeria-0")));
    }

    @Test void galeriaRechazaIndicesFueraDelLimite() throws Exception {
        mvc.perform(multipart("/api/admin/productos/1").param("galeria[6].orden","1")
                .with(user("a").roles("ADMIN")).with(csrf())).andExpect(status().isBadRequest());
        verifyNoInteractions(productos);
    }

    @Test void destacadosConPosicionesVacias() throws Exception {
        mvc.perform(put("/api/admin/escaparate/destacados").with(user("a").roles("ADMIN")).with(csrf())
                .contentType("application/json").content("""
                {"productoIds":[1,null,null,null],"version":2}
                """)).andExpect(status().isNoContent());
        verify(escaparate).destacados(Arrays.asList(1L,null,null,null),2L);
    }
}
