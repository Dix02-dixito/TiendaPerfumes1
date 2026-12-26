package com.cibertec.app.service;

import static org.junit.jupiter.api.Assertions.*;
import com.cibertec.app.dto.*;
import com.cibertec.app.entity.*;
import com.cibertec.app.repository.*;
import com.cibertec.app.service.impl.*;
import com.cibertec.app.validation.ProductoValidador;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.util.*;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.data.domain.PageRequest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.annotation.*;

@DataJpaTest(properties={"spring.jpa.hibernate.ddl-auto=create-drop","spring.sql.init.mode=never"},showSql=false)
@Import({EscaparateService.class,ProductoServiceImpl.class,ProductoValidador.class,ImagenServiceImpl.class,
    FotosProductoService.class,CatalogoServiceImpl.class,PaginaCatalogoRepository.class,ColeccionService.class,ImagenBannerService.class,NovedadesService.class})
@Transactional(propagation=Propagation.NOT_SUPPORTED)
class GestionEscaparateTest {
    @Autowired ProductoService productos;
    @Autowired CatalogoService catalogo;
    @Autowired EscaparateService escaparate;
    @Autowired ColeccionService coleccion;
    @Autowired NovedadesService novedades;
    @Autowired ColeccionInicioRepository colecciones;
    @Autowired JdbcTemplate jdbc;
    Long primero, segundo, tercero, cuarto;

    @BeforeEach void datos() throws Exception {
        for(String t:List.of("novedad_inicio","banner_panel","coleccion_inicio","producto_imagen","presentacion","producto","marca","imagen","escaparate_configuracion"))
            jdbc.update("DELETE FROM "+t);
        jdbc.update("INSERT INTO escaparate_configuracion(id,version) VALUES(1,0)");
        colecciones.saveAndFlush(new ColeccionInicio());
        jdbc.update("INSERT INTO marca(id_marca,nombre_marca) VALUES(1,'Marca')");
        primero=crear("Zeta",30); segundo=crear("Alfa",20); tercero=crear("Gamma",10); cuarto=crear("Delta",40);
    }
    MockMultipartFile foto(int valor) throws Exception {
        var img=new BufferedImage(120,120,BufferedImage.TYPE_INT_RGB); img.setRGB(0,0,valor);
        var out=new ByteArrayOutputStream(); ImageIO.write(img,"png",out);
        return new MockMultipartFile("archivo","foto.png","image/png",out.toByteArray());
    }
    Long crear(String nombre,int precio) throws Exception {
        var p=catalogo.nuevo(); p.setNombre(nombre); p.getMarca().setId(1L);
        for(var v:p.getPresentaciones()) { v.setPrecio(BigDecimal.valueOf(precio)); v.setStock(8); }
        productos.guardar(p,foto(precio),List.of());
        return catalogo.listar(nombre,"","","","featured",false).get(0).getId();
    }

    @Test void elCatalogoPaginaLosResultadosFiltradosEnOrdenDePrecioConDescuento() {
        jdbc.update("UPDATE producto SET notas_producto='cedro', publico_producto='Unisex'");
        jdbc.update("UPDATE producto SET descuento_producto=75 WHERE id_producto=?", cuarto);
        jdbc.update("UPDATE producto SET activo_producto=false WHERE id_producto=?", segundo);
        var primera = catalogo.listarSeccion("", "Marca", "", "Amaderado", "price-up", "Mujer", PageRequest.of(0, 2));
        var segunda = catalogo.listarSeccion("", "Marca", "", "Amaderado", "price-up", "Mujer", PageRequest.of(1, 2));
        assertEquals(3, primera.getTotalElements());
        assertEquals(Set.of(tercero, cuarto), new HashSet<>(primera.map(Producto::getId).getContent()));
        assertEquals(List.of(primero), segunda.map(Producto::getId).getContent());
        assertFalse(segunda.hasNext());
        assertTrue(catalogo.listarSeccion("%", "", "", "", "featured", "Todo", PageRequest.of(0, 12)).isEmpty());
    }
    Producto producto(Long id) { return catalogo.listar("","","","","featured",false).stream().filter(p->p.getId().equals(id)).findFirst().orElseThrow(); }
    ProductoFotosFormulario fotos(Producto p) { return ProductoFotosFormulario.desde(p,catalogo.galeria(p.getId())); }
    void guardar(Producto p,ProductoFotosFormulario f) { productos.actualizar(p.getId(),p,null,List.of(),List.of(),f); }
    int imagenes() { return jdbc.queryForObject("SELECT COUNT(*) FROM imagen",Integer.class); }
    boolean existeImagen(Long id) { return jdbc.queryForObject("SELECT COUNT(*) FROM imagen WHERE id_imagen=?",Integer.class,id)==1; }

    @Test void novedadesIntercambianPosicionesRetiranLaPortadaAnteriorYOmitenRetirados() throws Exception {
        var seleccion = List.of(primero, segundo, tercero, cuarto);
        novedades.guardar(seleccion, 1, foto(909), false, null, novedades.consultar().version());
        var edicion = novedades.consultar();
        assertEquals(seleccion, edicion.seleccion());
        assertTrue(existeImagen(edicion.imagenId()));
        assertEquals(seleccion, novedades.publicadas().stream().map(n -> n.getProducto().getId()).toList());

        var nueva = Arrays.asList(segundo, primero, null, cuarto);
        novedades.guardar(nueva, 2, null, false, null, edicion.version());
        assertFalse(existeImagen(edicion.imagenId()));
        assertEquals(2, novedades.consultar().favorito());
        assertEquals(nueva, novedades.consultar().seleccion());
        assertThrows(OptimisticLockingFailureException.class, () -> novedades.guardar(seleccion, 1, null, false, null, edicion.version()));
        productos.cambiarEstado(segundo, producto(segundo).getVersion(), false);
        assertEquals(List.of(primero, cuarto), novedades.publicadas().stream().map(n -> n.getProducto().getId()).toList());

        novedades.guardar(Collections.nCopies(4, null), 0, null, false, null, novedades.consultar().version());
        assertEquals(List.of(primero, tercero, cuarto), novedades.publicadas().stream().map(n -> n.getProducto().getId()).toList());
    }

    @Test void novedadesInvalidasConservanVersionProductosYFoto() throws Exception {
        var elegidos = Arrays.asList(primero, segundo, null, null);
        novedades.guardar(elegidos, 1, foto(910), false, null, novedades.consultar().version());
        var antes = novedades.consultar();
        var archivo = new MockMultipartFile("portada", "incorrecta.png", "image/png", new byte[]{1});
        assertThrows(IllegalArgumentException.class, () -> novedades.guardar(elegidos, 1, archivo, false, null, antes.version()));
        assertThrows(IllegalArgumentException.class, () -> novedades.guardar(elegidos, 4, null, false, null, antes.version()));
        assertThrows(IllegalArgumentException.class, () -> novedades.guardar(Arrays.asList(primero, primero, null, null), 1, null, false, null, antes.version()));
        assertEquals(antes, novedades.consultar());
        assertTrue(existeImagen(antes.imagenId()));
    }

    @Test void seleccionAutomaticaPriorizaDestacadosCompletaEnOrdenYNoGuardaLosProductos() throws Exception {
        var quinto = crear("Épsilon", 50);
        escaparate.destacados(Arrays.asList(cuarto, segundo, null, null), escaparate.consultar().version());
        var vacia = Collections.<Long>nCopies(4, null);
        novedades.guardar(vacia, 2, foto(912), false, "  Selección de temporada  ", novedades.consultar().version());
        var filas = novedades.publicadas();
        assertEquals(List.of(cuarto, segundo, primero, tercero), filas.stream().map(n -> n.getProducto().getId()).toList());
        assertEquals("Selección de temporada", filas.get(0).getTextoPortada());
        assertEquals(novedades.consultar().imagenId(), filas.get(0).getImagenId());
        assertTrue(filas.get(1).isFavorito());
        assertEquals(vacia, novedades.consultar().seleccion());

        novedades.guardar(Arrays.asList(quinto, null, null, null), 0, null, false, "Otra portada", novedades.consultar().version());
        assertEquals(List.of(quinto), novedades.publicadas().stream().map(n -> n.getProducto().getId()).toList());
        assertNull(novedades.consultar().imagenId());
        assertEquals("Otra portada", novedades.consultar().textoPortada());
        var edicion = novedades.consultar();
        assertThrows(IllegalArgumentException.class, () -> novedades.guardar(vacia, 0, null, false, "x".repeat(181), edicion.version()));
        assertEquals(edicion, novedades.consultar());
        novedades.guardar(vacia, 0, null, false, " ", edicion.version());
        assertNull(novedades.publicadas().get(0).getTextoPortada());
        jdbc.update("UPDATE producto SET activo_producto = false");
        assertTrue(novedades.publicadas().isEmpty());
    }

    @Test void elegirInicialReordenaSinDuplicarFotosNiCambiarPortadaTamanosOImportes() throws Exception {
        var p=producto(primero);var f=fotos(p);
        f.getGaleria().get(0).setArchivo(foto(801));f.getGaleria().get(1).setArchivo(foto(802));
        f.getTamanos().get(0).setOrigen("galeria-0");guardar(p,f);
        p=producto(primero);Long portada=p.getImagen().getId(),decant=p.buscarPresentacion(3).getImagenId();
        Long elegida=catalogo.galeria(primero).get(1).getImagenId();int cantidad=imagenes();
        String variantes=jdbc.queryForList("SELECT * FROM presentacion ORDER BY id_presentacion").toString();
        f=fotos(p);f.setFotoInicial("galeria-1");guardar(p,f);
        p=producto(primero);var vista=FotosProductoService.vista(p,catalogo.galeria(primero));
        assertEquals(elegida,vista.inicial().id());assertEquals(elegida,vista.fotos().get(0).id());
        assertEquals(decant,vista.tamanos().get(3).id());assertEquals(portada,p.getImagen().getId());
        assertEquals(cantidad,imagenes());assertEquals(variantes,jdbc.queryForList("SELECT * FROM presentacion ORDER BY id_presentacion").toString());
    }
    @Test void reemplazarInicialConservaArchivoCompartidoConPresentacionInclusoEnRetirado() throws Exception {
        var p=producto(primero);var f=fotos(p);f.setArchivoInicial(foto(803));
        f.getTamanos().get(0).setOrigen("galeria-0");guardar(p,f);
        Long compartida=catalogo.galeria(primero).get(0).getImagenId();
        productos.cambiarEstado(primero,producto(primero).getVersion(),false);
        p=producto(primero);f=fotos(p);f.setArchivoInicial(foto(804));guardar(p,f);
        p=producto(primero);assertFalse(p.isActivo());assertEquals(compartida,p.buscarPresentacion(3).getImagenId());
        assertNotEquals(compartida,catalogo.galeria(primero).get(0).getImagenId());assertTrue(existeImagen(compartida));
        productos.cambiarEstado(primero,p.getVersion(),true);
        assertEquals(compartida,producto(primero).buscarPresentacion(3).getImagenId());
    }
    @Test void reemplazarInicialSinUsoLimpiaArchivoYConservaLaPortada() throws Exception {
        var p=producto(primero);Long portada=p.getImagen().getId();var f=fotos(p);f.setArchivoInicial(foto(805));guardar(p,f);
        Long anterior=catalogo.galeria(primero).get(0).getImagenId();int cantidad=imagenes();
        p=producto(primero);f=fotos(p);f.setArchivoInicial(foto(806));guardar(p,f);
        assertFalse(existeImagen(anterior));assertEquals(cantidad,imagenes());
        assertEquals(portada,producto(primero).getImagen().getId());assertTrue(existeImagen(portada));
    }
    @Test void sinGaleriaLaInicialUsaPortadaAunqueElTamanoTengaOtraFoto() throws Exception {
        var p=producto(primero);var f=fotos(p);f.getTamanos().get(0).setArchivo(foto(807));guardar(p,f);
        p=producto(primero);var vista=FotosProductoService.vista(p,catalogo.galeria(primero));
        assertEquals(p.getImagen().getId(),vista.inicial().id());
        assertNotEquals(vista.inicial().id(),vista.tamanos().get(3).id());
        assertEquals(vista.inicial(),vista.tamanos().get(5));
    }
    @Test void inicialInvalidaOVaciaRevierteTodasLasFotosDelGuardado() throws Exception {
        for(String inicial:List.of("galeria-5","galeria-6","imagen-999")) {
            var p=producto(primero);var f=fotos(p);f.setFotoInicial(inicial);f.getGaleria().get(0).setArchivo(foto(808));
            assertThrows(IllegalArgumentException.class,()->guardar(p,f));
            assertTrue(catalogo.galeria(primero).isEmpty());assertEquals(4,imagenes());
        }
        var p=producto(primero);var f=fotos(p);f.getGaleria().get(1).setArchivo(foto(808));
        f.setArchivoInicial(new MockMultipartFile("archivoInicial","falso.png","image/png",new byte[]{1,2,3}));
        assertThrows(IllegalArgumentException.class,()->guardar(p,f));assertEquals(4,imagenes());
    }
    @Test void inicialNoPermiteDosReemplazosSobreElMismoEspacio() throws Exception {
        var p=producto(primero);var f=fotos(p);f.setArchivoInicial(foto(809));f.getGaleria().get(0).setArchivo(foto(810));
        assertThrows(IllegalArgumentException.class,()->guardar(p,f));assertEquals(4,imagenes());
        f.getGaleria().get(0).setArchivo(null);f.getGaleria().get(0).setQuitar(true);
        assertThrows(IllegalArgumentException.class,()->guardar(p,f));assertEquals(4,imagenes());
    }

    @Test void reemplazarPortadaRepetidamenteEliminaLasAnterioresSinCambiarPreciosNiStock() throws Exception {
        String antes=jdbc.queryForList("SELECT * FROM presentacion ORDER BY id_presentacion").toString();
        for(int n=0;n<3;n++) {
            var p=producto(primero);Long anterior=p.getImagen().getId();
            productos.actualizar(primero,p,foto(700+n),List.of(),List.of());
            assertFalse(existeImagen(anterior));assertEquals(4,imagenes());
            assertTrue(existeImagen(producto(primero).getImagen().getId()));
        }
        assertEquals(antes,jdbc.queryForList("SELECT * FROM presentacion ORDER BY id_presentacion").toString());
    }
    @Test void nuevaPortadaSeAsignaALosTamanosAntesDeLimpiarLaAnterior() throws Exception {
        var p=producto(primero);Long anterior=p.getImagen().getId();var f=fotos(p);
        f.getTamanos().forEach(t->t.setOrigen("portada"));
        productos.actualizar(primero,p,foto(700),List.of(),List.of(),f);
        var actual=producto(primero);
        assertFalse(existeImagen(anterior));assertEquals(4,imagenes());
        for(var v:actual.getPresentaciones()) assertEquals(actual.getImagen().getId(),v.getImagenId());
    }
    @Test void portadaAnteriorSeConservaMientrasGaleriaOPresentacionLaUtilicen() throws Exception {
        Long anterior=producto(primero).getImagen().getId();
        jdbc.update("INSERT INTO producto_imagen(producto_id_producto_imagen,imagen_id_producto_imagen,orden_producto_imagen) VALUES(?,?,0)",primero,anterior);
        jdbc.update("UPDATE presentacion SET imagen_id_presentacion=? WHERE producto_id_presentacion=? AND ml_presentacion=5",anterior,primero);
        var p=producto(primero);
        productos.actualizar(primero,p,foto(701),List.of(),List.of(),fotos(p));
        assertTrue(existeImagen(anterior));
        p=producto(primero);var f=fotos(p);f.getTamanos().get(1).setOrigen("automatica");guardar(p,f);
        assertTrue(existeImagen(anterior)); // Todavía se usa en la galería.
        p=producto(primero);f=fotos(p);f.getGaleria().get(0).setQuitar(true);guardar(p,f);
        assertFalse(existeImagen(anterior));assertEquals(4,imagenes());
    }
    @Test void portadaCompartidaConUnRetiradoSobreviveYSePuedeRestaurar() throws Exception {
        Long anterior=producto(primero).getImagen().getId();
        jdbc.update("UPDATE producto SET imagen_id_producto=? WHERE id_producto=?",anterior,segundo);
        productos.cambiarEstado(segundo,producto(segundo).getVersion(),false);
        var p=producto(primero);productos.actualizar(primero,p,foto(702),List.of(),List.of(),fotos(p));
        assertTrue(existeImagen(anterior));assertFalse(producto(segundo).isActivo());
        assertEquals(anterior,catalogo.portadas(List.of(segundo)).get(segundo));
        productos.cambiarEstado(segundo,producto(segundo).getVersion(),true);
        assertEquals(anterior,producto(segundo).getImagen().getId());assertTrue(existeImagen(anterior));
    }
    @Test void galeriaAnteriorTambienLimpiaArchivosYRespetaImagenesPorTamano() throws Exception {
        var p=producto(primero);productos.actualizar(primero,p,null,List.of(foto(703),foto(704)),List.of());
        var g=catalogo.galeria(primero);Long sinUso=g.get(0).getImagenId(), compartida=g.get(1).getImagenId();
        jdbc.update("UPDATE presentacion SET imagen_id_presentacion=? WHERE producto_id_presentacion=? AND ml_presentacion=3",compartida,primero);
        productos.actualizar(primero,producto(primero),null,List.of(),List.of(sinUso,compartida));
        assertFalse(existeImagen(sinUso));assertTrue(existeImagen(compartida));assertTrue(catalogo.galeria(primero).isEmpty());
        p=producto(primero);var f=fotos(p);f.getTamanos().get(0).setOrigen("automatica");guardar(p,f);
        assertFalse(existeImagen(compartida));assertEquals(4,imagenes());
    }
    @Test void fotoDePresentacionReemplazadaEnRetiradoConservaLasOtrasFotos() throws Exception {
        var p=producto(primero);var f=fotos(p);f.getTamanos().get(0).setArchivo(foto(705));guardar(p,f);
        productos.cambiarEstado(primero,producto(primero).getVersion(),false);
        p=producto(primero);Long anterior=p.buscarPresentacion(3).getImagenId(),portada=p.getImagen().getId();
        f=fotos(p);f.getTamanos().get(0).setArchivo(foto(706));guardar(p,f);
        assertFalse(existeImagen(anterior));assertTrue(existeImagen(portada));
        assertTrue(existeImagen(producto(primero).buscarPresentacion(3).getImagenId()));
        assertFalse(producto(primero).isActivo());
    }
    @Test void errorDespuesDeSubirPortadaNoPierdeFotosNiGuardaCambiosParciales() throws Exception {
        var p=producto(primero);Long anterior=p.getImagen().getId();var f=fotos(p);
        byte[] bytes=jdbc.queryForObject("SELECT contenido_imagen FROM imagen WHERE id_imagen=?",byte[].class,anterior);
        f.getTamanos().get(0).setOrigen("galeria-5");p.buscarPresentacion(3).setPrecio(BigDecimal.valueOf(99));
        var nueva=foto(707);
        assertThrows(IllegalArgumentException.class,()->productos.actualizar(primero,p,nueva,List.of(),List.of(),f));
        assertEquals(anterior,producto(primero).getImagen().getId());assertEquals(4,imagenes());
        assertArrayEquals(bytes,jdbc.queryForObject("SELECT contenido_imagen FROM imagen WHERE id_imagen=?",byte[].class,anterior));
        assertEquals(0,BigDecimal.valueOf(30).compareTo(producto(primero).buscarPresentacion(3).getPrecio()));
    }
    @Test void portadaUtilizadaPorBannerOColeccionNoSeElimina() throws Exception {
        Long banner=producto(primero).getImagen().getId(),movil=producto(segundo).getImagen().getId();
        jdbc.update("INSERT INTO banner_panel(id,orden,imagen_id,descripcion,etiqueta,titulo,texto_enlace) VALUES(1,3,?,'','','','')",banner);
        jdbc.update("UPDATE coleccion_inicio SET imagen_movil_id=? WHERE id=1",movil);
        for(Long id:List.of(primero,segundo)) {var p=producto(id);productos.actualizar(id,p,foto(708),List.of(),List.of(),fotos(p));}
        assertTrue(existeImagen(banner));assertTrue(existeImagen(movil));
    }

    @Test void ordenManualConservaPreciosStockYFiltros() {
        String antes=jdbc.queryForList("SELECT id_presentacion,precio_presentacion,stock_presentacion FROM presentacion ORDER BY id_presentacion").toString();
        escaparate.mover(cuarto,1,escaparate.consultar().version());
        assertEquals(cuarto,catalogo.listar("","","","","featured",true).get(0).getId());
        assertEquals(tercero,catalogo.listar("","","","","price-up",true).get(0).getId());
        assertEquals(cuarto,catalogo.listar("","","","","price-down",true).get(0).getId());
        assertEquals(segundo,catalogo.listar("","","","","name",true).get(0).getId());
        assertEquals(antes,jdbc.queryForList("SELECT id_presentacion,precio_presentacion,stock_presentacion FROM presentacion ORDER BY id_presentacion").toString());
    }
    @Test void destacadosIndependientesPermitenIntercambioYRechazanDuplicadosRetiradosYVersionAntigua() {
        escaparate.destacados(List.of(cuarto,segundo,primero,tercero),0L);
        long version=escaparate.consultar().version();
        escaparate.destacados(List.of(segundo,cuarto,tercero,primero),version);
        assertEquals(List.of(segundo,cuarto,tercero,primero),catalogo.destacados().stream().map(Producto::getId).toList());
        assertEquals(primero,catalogo.listar("","","","","featured",true).get(0).getId());
        assertThrows(OptimisticLockingFailureException.class,()->escaparate.mover(primero,3,version));
        long actual=escaparate.consultar().version();
        assertThrows(IllegalArgumentException.class,()->escaparate.destacados(List.of(primero,primero,tercero,cuarto),actual));
        var p=producto(segundo); productos.cambiarEstado(segundo,p.getVersion(),false);
        assertEquals(3,catalogo.destacados().size());
        assertThrows(IllegalArgumentException.class,()->escaparate.destacados(List.of(primero,segundo,tercero,cuarto),actual));
    }
    @Test void retiradosNoSeOrdenanYVuelvenAlRestaurarSinPerderFotosPreciosNiStock() {
        var anterior=producto(segundo);
        Long imagen=anterior.getImagen().getId();
        productos.cambiarEstado(segundo,anterior.getVersion(),false);
        var vista=escaparate.consultar();
        assertEquals(List.of(primero,tercero,cuarto),vista.productos().stream().map(Producto::getId).toList());
        assertThrows(IllegalArgumentException.class,()->escaparate.mover(segundo,1,vista.version()));
        assertThrows(IllegalArgumentException.class,()->escaparate.mover(primero,4,vista.version()));
        escaparate.mover(cuarto,1,vista.version());
        assertEquals(List.of(cuarto,primero,tercero),escaparate.consultar().productos().stream().map(Producto::getId).toList());
        productos.cambiarEstado(segundo,producto(segundo).getVersion(),true);
        assertEquals(List.of(cuarto,segundo,primero,tercero),escaparate.consultar().productos().stream().map(Producto::getId).toList());
        var restaurado=producto(segundo);
        assertEquals(imagen,restaurado.getImagen().getId());
        assertEquals(0,new BigDecimal("20").compareTo(restaurado.buscarPresentacion(5).getPrecio()));
        assertEquals(8,restaurado.buscarPresentacion(5).getStock());
    }
    @Test void guardarNumerosReordenaSoloActivosYConservaDestacadosYPresentaciones() {
        escaparate.destacados(Arrays.asList(primero,cuarto,null,null),0L);
        productos.cambiarEstado(segundo,producto(segundo).getVersion(),false);
        String antes=jdbc.queryForList("SELECT * FROM presentacion ORDER BY id_presentacion").toString();
        escaparate.guardarOrden(List.of(primero,tercero,cuarto),List.of(3,1,2),escaparate.consultar().version());
        assertEquals(List.of(tercero,cuarto,primero),catalogo.listar("","","","","featured",true).stream().map(Producto::getId).toList());
        assertEquals(List.of(primero,cuarto),catalogo.destacados().stream().map(Producto::getId).toList());
        assertEquals(antes,jdbc.queryForList("SELECT * FROM presentacion ORDER BY id_presentacion").toString());
        assertEquals(tercero,catalogo.listar("","","","","price-up",true).get(0).getId());
        assertEquals(cuarto,catalogo.listar("","","","","name",true).get(0).getId());
    }
    @Test void numerosInvalidosNoGuardanCambiosParciales() {
        var ids=List.of(primero,segundo,tercero,cuarto);
        for(var posiciones:List.of(List.of(1,1,3,4),List.of(0,2,3,4),List.of(1,2,3,5),List.of(1,2,3)))
            assertThrows(IllegalArgumentException.class,()->escaparate.guardarOrden(ids,posiciones,0L));
        assertThrows(IllegalArgumentException.class,()->escaparate.guardarOrden(List.of(primero,primero,tercero,cuarto),List.of(1,2,3,4),0L));
        assertEquals(ids,escaparate.consultar().productos().stream().map(Producto::getId).toList());
        assertEquals(0L,escaparate.consultar().version());
    }
    @Test void guardarRechazaListaConRetiradosOProductosNuevosYVersionAntigua() throws Exception {
        var ids=List.of(primero,segundo,tercero,cuarto);
        productos.cambiarEstado(segundo,producto(segundo).getVersion(),false);
        assertThrows(IllegalArgumentException.class,()->escaparate.guardarOrden(ids,List.of(1,2,3,4),0L));
        productos.cambiarEstado(segundo,producto(segundo).getVersion(),true);
        Long nuevo=crear("Nuevo",50);
        assertThrows(IllegalArgumentException.class,()->escaparate.guardarOrden(ids,List.of(1,2,3,4),0L));
        var completos=List.of(primero,segundo,tercero,cuarto,nuevo);
        escaparate.guardarOrden(completos,List.of(5,4,3,2,1),0L);
        assertThrows(OptimisticLockingFailureException.class,()->escaparate.guardarOrden(completos,List.of(1,2,3,4,5),0L));
        assertEquals(nuevo,escaparate.consultar().productos().get(0).getId());
    }
    @Test void galeriaIndependienteYFotoPorTamanoSinDuplicarArchivos() throws Exception {
        var p=producto(primero); Long portada=p.getImagen().getId(); var f=fotos(p);
        f.getGaleria().get(0).setArchivo(foto(100)); f.getGaleria().get(1).setArchivo(foto(200));
        f.getTamanos().get(0).setOrigen("galeria-0"); f.getTamanos().get(1).setOrigen("galeria-1");
        f.getTamanos().get(2).setOrigen("galeria-1"); guardar(p,f);
        p=producto(primero); var g=catalogo.galeria(primero);
        assertEquals(6,imagenes()); assertEquals(portada,p.getImagen().getId());
        assertEquals(g.get(0).getImagenId(),p.buscarPresentacion(3).getImagenId());
        assertEquals(p.buscarPresentacion(5).getImagenId(),p.buscarPresentacion(10).getImagenId());
        var vista=FotosProductoService.vista(p,g);
        assertEquals(2,vista.fotos().size()); assertTrue(vista.tamanos().get(5).descripcion().contains("5 ml"));
        assertFalse(vista.fotos().stream().anyMatch(v->v.id().equals(portada)));
    }
    @Test void reordenarYReemplazarActualizaLaAsignacionSinPerderLaPortada() throws Exception {
        var p=producto(primero); var f=fotos(p);
        f.getGaleria().get(0).setArchivo(foto(100)); f.getGaleria().get(1).setArchivo(foto(200)); f.getTamanos().get(1).setOrigen("galeria-0");
        guardar(p,f); p=producto(primero); f=fotos(p);
        Long anterior=p.buscarPresentacion(5).getImagenId(); Long segunda=catalogo.galeria(primero).get(1).getImagenId();
        f.getGaleria().get(0).setOrden(2); f.getGaleria().get(1).setOrden(1); f.getGaleria().get(0).setArchivo(foto(300));
        guardar(p,f); p=producto(primero);
        assertEquals(segunda,catalogo.galeria(primero).get(0).getImagenId());
        assertNotEquals(anterior,p.buscarPresentacion(5).getImagenId()); assertEquals(6,imagenes());
    }
    @Test void quitarUnaFotoAsignadaRequiereCambiarLaSeleccion() throws Exception {
        var p=producto(primero); var f=fotos(p); f.getGaleria().get(0).setArchivo(foto(100)); f.getTamanos().get(0).setOrigen("galeria-0"); guardar(p,f);
        var actual=producto(primero); var editar=fotos(actual); editar.getGaleria().get(0).setQuitar(true);
        assertThrows(IllegalArgumentException.class,()->guardar(actual,editar)); assertEquals(1,catalogo.galeria(primero).size());
        editar.getTamanos().get(0).setOrigen("automatica"); guardar(actual,editar);
        var actualizado=producto(primero); assertTrue(catalogo.galeria(primero).isEmpty()); assertNull(actualizado.buscarPresentacion(3).getImagenId());
        assertEquals(actualizado.getImagen().getId(),FotosProductoService.vista(actualizado,List.of()).tamanos().get(3).id());
    }
    @Test void archivoInvalidoReviertePrecioGaleriaYArchivosYNoAceptaFotosAjenas() throws Exception {
        var p=producto(primero); var f=fotos(p); f.getGaleria().get(0).setArchivo(foto(100));
        f.getTamanos().get(0).setArchivo(new MockMultipartFile("archivo","falsa.png","image/png","<script>".getBytes()));
        p.buscarPresentacion(3).setPrecio(BigDecimal.valueOf(99));
        assertThrows(IllegalArgumentException.class,()->guardar(p,f));
        assertEquals(4,imagenes()); assertEquals(0,catalogo.galeria(primero).size());
        assertEquals(0,BigDecimal.valueOf(30).compareTo(producto(primero).buscarPresentacion(3).getPrecio()));
        var actual=producto(primero); var editar=fotos(actual);
        editar.getTamanos().get(0).setOrigen("imagen-"+producto(segundo).getImagen().getId());
        assertThrows(IllegalArgumentException.class,()->guardar(actual,editar));
    }
    @Test void versionAntiguaDelProductoNoSobrescribeFotos() throws Exception {
        var viejo=producto(primero); var f=fotos(viejo); f.getTamanos().get(2).setArchivo(foto(300)); guardar(viejo,f);
        assertThrows(IllegalArgumentException.class,()->guardar(viejo,f));
        assertEquals(5,imagenes());
    }
    @Test void coleccionConservaImagenAlEditarTextosYValidaVersionYDestino() throws Exception {
        var f=ColeccionFormulario.desde(coleccion.consultar()); f.setImagen(foto(600)); f.setProductoId(primero); f.setTitulo("Nueva colección");
        coleccion.guardar(f); Long imagen=coleccion.consultar().getImagenId();
        var siguiente=ColeccionFormulario.desde(coleccion.consultar()); siguiente.setTituloMovil(""); coleccion.guardar(siguiente);
        assertEquals(imagen,coleccion.consultar().getImagenId()); assertEquals(primero,coleccion.destino(coleccion.consultar()));
        assertThrows(OptimisticLockingFailureException.class,()->coleccion.guardar(f));
        var p=producto(primero); productos.cambiarEstado(primero,p.getVersion(),false);
        assertNull(coleccion.destino(coleccion.consultar()));
        var invalida=ColeccionFormulario.desde(coleccion.consultar());
        assertThrows(IllegalArgumentException.class,()->coleccion.guardar(invalida));
    }
    @Test void coleccionInvalidaNoPublicaCambiosParciales() throws Exception {
        var f=ColeccionFormulario.desde(coleccion.consultar()); f.setTitulo("No publicar"); f.setImagenMovil(foto(600));
        assertThrows(IllegalArgumentException.class,()->coleccion.guardar(f));
        assertNull(coleccion.consultar().getImagenId()); assertEquals(4,imagenes());
        assertTrue(coleccion.consultar().getTitulo().startsWith("Descubre"));
    }
}
