package com.cibertec.app.repository;

import com.cibertec.app.dto.BannerVista;
import com.cibertec.app.entity.BannerPanel;
import java.util.List;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface BannerPanelRepository extends JpaRepository<BannerPanel, Integer> {
    // Proyección: ni la portada ni el formulario cargan los bytes de las imágenes.
    @Query("""
        select new com.cibertec.app.dto.BannerVista$Panel(b.id, b.orden, b.imagen.id, b.imagenMovil.id,
            p.id, p.activo, p.nombre, b.descripcion, b.etiqueta, b.titulo, b.textoEnlace)
        from BannerPanel b left join b.producto p order by b.orden, b.id
        """)
    List<BannerVista.Panel> vistas();

    @Query("""
        select new com.cibertec.app.dto.BannerVista$ProductoOpcion(p.id, p.nombre, p.activo)
        from Producto p order by p.nombre, p.id
        """)
    List<BannerVista.ProductoOpcion> opciones();

    @Modifying
    @Query(value = """
        DELETE FROM imagen WHERE id_imagen = :id
        AND NOT EXISTS (SELECT 1 FROM banner_panel b WHERE b.imagen_id = :id OR b.imagen_movil_id = :id)
        AND NOT EXISTS (SELECT 1 FROM pack WHERE imagen_id_pack = :id)
        AND NOT EXISTS (SELECT 1 FROM producto p WHERE p.imagen_id_producto = :id)
        AND NOT EXISTS (SELECT 1 FROM producto_imagen g WHERE g.imagen_id_producto_imagen = :id)
        AND NOT EXISTS (SELECT 1 FROM presentacion v WHERE v.imagen_id_presentacion = :id)
        AND NOT EXISTS (SELECT 1 FROM novedad_inicio n WHERE n.imagen_id = :id)
        AND NOT EXISTS (SELECT 1 FROM coleccion_inicio c WHERE c.imagen_id = :id OR c.imagen_movil_id = :id)
        """, nativeQuery = true)
    int eliminarImagenSinUso(@Param("id") Long id);
}
