package com.cibertec.app.service;

import static org.junit.jupiter.api.Assertions.*;
import com.cibertec.app.dto.*;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.List;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@DataJpaTest(properties = {"spring.jpa.hibernate.ddl-auto=create-drop", "spring.sql.init.mode=never"}, showSql = false)
@Import({BannerService.class, ImagenBannerService.class})
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class BannerServiceTest {
    @Autowired BannerService banners;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach void datos() {
        for (String table : List.of("banner_panel","banner_configuracion","presentacion","producto","imagen"))
            jdbc.update("DELETE FROM " + table);
        jdbc.update("INSERT INTO banner_configuracion(id,cantidad,publicado,version) VALUES(1,3,FALSE,0)");
        for (int id=1;id<=3;id++) {
            jdbc.update("INSERT INTO banner_panel(id,orden,descripcion,etiqueta,titulo,texto_enlace) VALUES(?,?,'','','','')",id,id);
            jdbc.update("INSERT INTO producto(id_producto,nombre_producto,activo_producto,version_producto) VALUES(?,?,TRUE,0)",id,"Perfume " + id);
            jdbc.update("INSERT INTO presentacion(producto_id_presentacion,ml_presentacion,precio_presentacion,stock_presentacion) VALUES(?,3,25.35,10)",id);
        }
    }

    MockMultipartFile foto(String nombre, int width, int height) throws Exception {
        var img=new BufferedImage(width,height,BufferedImage.TYPE_INT_RGB);
        var g=img.createGraphics();g.setColor(Color.GREEN);g.fillRect(0,0,width,height);g.dispose();
        var out=new ByteArrayOutputStream();ImageIO.write(img,"png",out);
        return new MockMultipartFile(nombre,"foto.png","image/png",out.toByteArray());
    }
    BannerFormulario completo(int cantidad) throws Exception {
        var f=BannerFormulario.desde(banners.consultar());f.setCantidad(cantidad);
        for (var p:f.getPaneles()) {
            p.setProductoId(p.getId().longValue());p.setDescripcion("Imagen " + p.getId());
            p.setImagen(foto("imagen",200,200));p.setTitulo("Título " + p.getId());
        }
        return f;
    }
    int imagenes() {return jdbc.queryForObject("SELECT COUNT(*) FROM imagen",Integer.class);}

    @Test void comienzaConElBannerOriginalYGuardaTresSinCambiarVentasNiExistencias() throws Exception {
        assertFalse(banners.consultar().publicado());
        banners.guardar(completo(3));
        var b=banners.consultar();assertTrue(b.publicado());assertEquals(3,b.visibles().size());
        assertTrue(b.visibles().stream().allMatch(p->p.imagenId()!=null && p.enlaceProducto()));
        assertEquals(3,imagenes());assertEquals(30,jdbc.queryForObject("SELECT SUM(stock_presentacion) FROM presentacion",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM pedido",Integer.class));
    }

    @Test void cambiarEntreUnoDosYTresConservaLasImagenesOcultasYElOrden() throws Exception {
        banners.guardar(completo(3));var original=banners.consultar();
        var f=BannerFormulario.desde(original);f.setCantidad(1);
        f.getPaneles().get(0).setOrden(3);f.getPaneles().get(2).setOrden(1);
        banners.guardar(f);assertEquals(3,banners.consultar().visibles().get(0).id());
        for(int n:List.of(2,3)) {
            f=BannerFormulario.desde(banners.consultar());f.setCantidad(n);banners.guardar(f);
            assertEquals(n,banners.consultar().visibles().size());
        }
        assertEquals(3,imagenes());
        for(var p:original.paneles()) assertEquals(p.imagenId(),banners.consultar().paneles().stream().filter(v->v.id().equals(p.id())).findFirst().orElseThrow().imagenId());
    }

    @Test void reemplazaImagenYLimpiaSoloArchivosSinReferenciasYPermiteQuitarMovil() throws Exception {
        var f=completo(1);f.getPaneles().get(0).setImagenMovil(foto("imagenMovil",150,200));banners.guardar(f);
        var original=banners.consultar();Long anterior=original.paneles().get(0).imagenId();
        // Una imagen reutilizada por otro producto nunca se elimina.
        jdbc.update("UPDATE producto SET imagen_id_producto=? WHERE id_producto=3",anterior);
        f=BannerFormulario.desde(original);f.getPaneles().get(0).setImagen(foto("imagen",200,150));
        f.getPaneles().get(0).setQuitarMovil(true);banners.guardar(f);
        var actual=banners.consultar().paneles().get(0);
        assertNotEquals(anterior,actual.imagenId());assertNull(actual.imagenMovilId());assertEquals(4,imagenes());
        f=BannerFormulario.desde(banners.consultar());f.getPaneles().get(0).setImagen(foto("imagen",220,180));banners.guardar(f);
        assertEquals(4,imagenes());
    }

    @Test void errorEnSegundaImagenRevierteTodaLaPublicacionYSusArchivos() throws Exception {
        var f=completo(3);
        f.getPaneles().get(1).setImagen(new MockMultipartFile("imagen","falso.png","image/png","<script>bad</script>".getBytes()));
        assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        assertEquals(0,imagenes());assertFalse(banners.consultar().publicado());assertEquals(0,banners.consultar().version());
    }

    @Test void validaImagenesActivasDescripcionPerfumeCantidadOrdenYVersion() throws Exception {
        var f=completo(1);f.setCantidad(4);assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        f.setCantidad(1);f.getPaneles().get(0).setOrden(2);assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        f.getPaneles().get(0).setOrden(1);f.getPaneles().get(0).setDescripcion(" ");assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        f.getPaneles().get(0).setDescripcion("Foto");f.getPaneles().get(0).setImagen(null);assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        f.getPaneles().get(0).setImagen(foto("imagen",120,120));f.getPaneles().get(0).setProductoId(999L);assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        f.getPaneles().get(0).setProductoId(1L);banners.guardar(f);
        assertThrows(OptimisticLockingFailureException.class,()->banners.guardar(f));
        assertEquals(3,imagenes());
    }

    @Test void productosRetiradosVanAlCatalogoYNoSePuedenPublicarComoDestinoNuevo() throws Exception {
        banners.guardar(completo(3));jdbc.update("UPDATE producto SET activo_producto=FALSE WHERE id_producto=2");
        assertFalse(banners.consultar().paneles().get(1).enlaceProducto());
        var f=BannerFormulario.desde(banners.consultar());assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        f.setCantidad(1);banners.guardar(f);assertEquals(3,imagenes());
    }

    @Test void limitaBytesYPixelesYRedimensionaManteniendoLaProporcion() throws Exception {
        var f=completo(1);var p=f.getPaneles().get(0);
        p.setImagen(new MockMultipartFile("imagen","grande.png","image/png",new byte[2*1024*1024+1]));
        assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        p.setImagen(foto("imagen",4000,3100));assertThrows(IllegalArgumentException.class,()->banners.guardar(f));
        p.setImagen(foto("imagen",3000,1500));banners.guardar(f);
        byte[] bytes=jdbc.queryForObject("SELECT contenido_imagen FROM imagen WHERE id_imagen=?",byte[].class,banners.consultar().paneles().get(0).imagenId());
        var img=ImageIO.read(new java.io.ByteArrayInputStream(bytes));assertEquals(2400,img.getWidth());assertEquals(1200,img.getHeight());
    }
}
